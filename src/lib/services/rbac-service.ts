import { Prisma } from "@prisma/client";
import db from "@/lib/db";
import {
    buildAllPermissionDefinitions,
    DEFAULT_APPROVAL_RULES,
    getPresetRolePermissions,
    PRESET_ROLES,
    resolveEffectivePermissions,
    type EffectivePermissions,
    type PermissionScope,
    type RoleAssignmentInput,
} from "@/lib/rbac";

export interface UserAccessContext extends EffectivePermissions {
    userId: string;
    email: string;
    name: string;
    legacyRole: string;
    status: string;
    twoFactorEnabled: boolean;
    teamMemberIds: string[];
}

export interface AuditLogInput {
    userId?: string | null;
    actorEmail?: string | null;
    action: string;
    module: string;
    recordId?: string | null;
    oldValue?: unknown;
    newValue?: unknown;
    device?: string | null;
}

/** Writes an append-only immutable entry to AuditLog. Never throws to callers on transient failures. */
export async function writeAuditLog(input: AuditLogInput): Promise<void> {
    try {
        const serialize = (val: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull | undefined => {
            if (val === undefined) return undefined;
            if (val === null) return Prisma.JsonNull;
            return JSON.parse(JSON.stringify(val)) as Prisma.InputJsonValue;
        };

        await db.auditLog.create({
            data: {
                userId: input.userId ?? null,
                actorEmail: input.actorEmail ?? null,
                action: input.action,
                module: input.module,
                recordId: input.recordId ?? null,
                oldValue: serialize(input.oldValue),
                newValue: serialize(input.newValue),
                device: input.device ?? null,
            },
        });
    } catch (error) {
        console.error("Failed to write AuditLog:", error);
    }
}

/** Idempotently seeds all 12 preset roles, permissions, role matrix grants, approval rules, and initial SA/SE bindings. */
export async function seedRbacDefaults(): Promise<void> {
    const permissionDefs = buildAllPermissionDefinitions();

    for (const def of permissionDefs) {
        await db.permission.upsert({
            where: { key: def.key },
            create: {
                key: def.key,
                module: def.module,
                action: def.action,
                description: def.description,
            },
            update: {
                module: def.module,
                action: def.action,
                description: def.description,
            },
        });
    }

    const allPerms = await db.permission.findMany();
    const permIdByKey = new Map(allPerms.map((p) => [p.key, p.id]));

    for (const roleDef of PRESET_ROLES) {
        const role = await db.role.upsert({
            where: { code: roleDef.code },
            create: {
                code: roleDef.code,
                name: roleDef.name,
                responsibility: roleDef.responsibility,
                isSystem: roleDef.isSystem,
                isActive: true,
            },
            update: {
                isSystem: roleDef.isSystem,
            },
        });

        // Only populate grants if this role currently has zero grants (so Admin edits aren't overwritten)
        const existingGrantCount = await db.rolePermission.count({ where: { roleId: role.id } });
        if (existingGrantCount === 0) {
            const defaults = getPresetRolePermissions(roleDef.code);
            const createRows = Object.entries(defaults)
                .map(([key, scope]) => {
                    const permissionId = permIdByKey.get(key);
                    if (!permissionId || scope === "NONE") return null;
                    return { roleId: role.id, permissionId, scope };
                })
                .filter(
                    (row): row is { roleId: string; permissionId: string; scope: Exclude<PermissionScope, "NONE"> } =>
                        row !== null,
                );

            if (createRows.length > 0) {
                await db.rolePermission.createMany({
                    data: createRows,
                    skipDuplicates: true,
                });
            }
        }
    }

    for (const rule of DEFAULT_APPROVAL_RULES) {
        await db.approvalRule.upsert({
            where: { action: rule.action },
            create: {
                action: rule.action,
                label: rule.label,
                description: rule.description,
                unit: rule.unit,
                noApprovalRoleCode: rule.noApprovalRoleCode,
                noApprovalLimit: rule.noApprovalLimit,
                nextLevelRoleCode: rule.nextLevelRoleCode,
                nextLevelLimit: rule.nextLevelLimit,
                finalApproverCode: rule.finalApproverCode,
            },
            update: {},
        });
    }

    // Bind existing legacy admin/staff accounts that don't yet have any UserRole rows
    const [saRole, seRole] = await Promise.all([
        db.role.findUnique({ where: { code: "SA" } }),
        db.role.findUnique({ where: { code: "SE" } }),
    ]);

    if (saRole || seRole) {
        const staffWithoutRoles = await db.user.findMany({
            where: {
                role: { in: ["admin", "user"] },
                userRoles: { none: {} },
            },
            select: { id: true, role: true },
        });

        for (const u of staffWithoutRoles) {
            const targetRoleId = u.role === "admin" ? saRole?.id : seRole?.id;
            if (!targetRoleId) continue;
            await db.userRole.create({
                data: { userId: u.id, roleId: targetRoleId },
            }).catch(() => undefined);
        }
    }
}

let seededOncePromise: Promise<void> | null = null;
export async function ensureRbacBootstrapped(): Promise<void> {
    if (!seededOncePromise) {
        seededOncePromise = seedRbacDefaults().catch((err) => {
            seededOncePromise = null;
            console.error("RBAC bootstrap warning:", err);
        });
    }
    await seededOncePromise;
}

/** Loads a user's live effective access across all active multi-role assignments. */
export async function getUserAccessContext(userId: string): Promise<UserAccessContext | null> {
    await ensureRbacBootstrapped();

    const user = await db.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            email: true,
            name: true,
            role: true,
            status: true,
            twoFactorEnabled: true,
            team: { select: { id: true } },
            userRoles: {
                include: {
                    role: {
                        include: {
                            rolePermissions: {
                                include: { permission: true },
                            },
                        },
                    },
                },
            },
        },
    });

    if (!user) return null;

    if (user.role === "customer") {
        return {
            userId: user.id,
            email: user.email,
            name: user.name,
            legacyRole: user.role,
            status: user.status,
            twoFactorEnabled: user.twoFactorEnabled,
            teamMemberIds: [],
            roleCodes: [],
            isSuperAdmin: false,
            permissions: {},
        };
    }

    let assignments: RoleAssignmentInput[] = user.userRoles
        .filter((ur) => ur.role.isActive)
        .map((ur) => {
            const grants: Record<string, PermissionScope> = {};
            for (const rp of ur.role.rolePermissions) {
                grants[rp.permission.key] = rp.scope as PermissionScope;
            }
            return {
                roleCode: ur.role.code,
                startsAt: ur.startsAt,
                endsAt: ur.endsAt,
                grants,
            };
        });

    // Safe bootstrap fallback if legacy admin/staff somehow has 0 UserRole rows
    if (assignments.length === 0) {
        const fallbackCode = user.role === "admin" ? "SA" : "SE";
        assignments = [
            {
                roleCode: fallbackCode,
                grants: getPresetRolePermissions(fallbackCode),
            },
        ];
    }

    const effective = resolveEffectivePermissions(assignments, user.status);

    return {
        userId: user.id,
        email: user.email,
        name: user.name,
        legacyRole: user.role,
        status: user.status,
        twoFactorEnabled: user.twoFactorEnabled,
        teamMemberIds: user.team.map((t) => t.id),
        ...effective,
    };
}

/** Returns true when at least one active Admin / GM (AD) user is assigned. */
export async function hasActiveAdminManager(): Promise<boolean> {
    const now = new Date();
    const count = await db.userRole.count({
        where: {
            role: { code: "AD", isActive: true },
            user: { status: "ACTIVE" },
            AND: [
                { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
                { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
            ],
        },
    });
    return count > 0;
}
