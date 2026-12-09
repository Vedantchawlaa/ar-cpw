"use server";

import bcrypt from "bcrypt";
import { revalidatePath } from "next/cache";
import db from "@/lib/db";
import {
    canUserApproveRequest,
    CRM_MODULES,
    matrixLevelToActionScopes,
    PERMISSION_ACTIONS,
    type CrmModuleKey,
    type MatrixLevel,
    type PermissionScope,
} from "@/lib/rbac";
import {
    getUserAccessContext,
    hasActiveAdminManager,
    seedRbacDefaults,
    writeAuditLog,
} from "@/lib/services/rbac-service";
import { getStaffSession } from "@/lib/staff-auth";

async function requireAccess() {
    const session = await getStaffSession();
    if (!session?.user?.id) return null;
    return getUserAccessContext(session.user.id);
}

function canViewGovernanceDashboard(access: NonNullable<Awaited<ReturnType<typeof requireAccess>>>) {
    return (
        access.isSuperAdmin ||
        access.roleCodes.includes("AD") ||
        access.roleCodes.includes("AU") ||
        Boolean(access.permissions["users.view"]) ||
        Boolean(access.permissions["audit.view"])
    );
}

export async function getRbacDashboardDataAction() {
    const access = await requireAccess();
    if (!access || !canViewGovernanceDashboard(access)) {
        return { success: false as const, error: "Unauthorized: Admin / governance access required." };
    }

    await seedRbacDefaults();

    const [roles, permissions, users, approvalRules, approvalRequests, auditLogs, workers] =
        await Promise.all([
            db.role.findMany({
                orderBy: [{ isSystem: "desc" }, { code: "asc" }],
                include: {
                    rolePermissions: {
                        include: { permission: true },
                    },
                    _count: { select: { userRoles: true } },
                },
            }),
            db.permission.findMany({
                orderBy: [{ module: "asc" }, { action: "asc" }],
            }),
            db.user.findMany({
                orderBy: [{ role: "asc" }, { createdAt: "desc" }],
                select: {
                    id: true,
                    name: true,
                    email: true,
                    phone: true,
                    role: true,
                    status: true,
                    lastLoginAt: true,
                    twoFactorEnabled: true,
                    managerId: true,
                    createdAt: true,
                    userRoles: {
                        include: {
                            role: { select: { id: true, code: true, name: true } },
                        },
                    },
                },
            }),
            db.approvalRule.findMany({ orderBy: { action: "asc" } }),
            db.approvalRequest.findMany({
                orderBy: { createdAt: "desc" },
                take: 100,
                include: {
                    requester: { select: { id: true, name: true, email: true } },
                    approver: { select: { id: true, name: true, email: true } },
                },
            }),
            db.auditLog.findMany({
                orderBy: { createdAt: "desc" },
                take: 150,
            }),
            db.worker.findMany({
                orderBy: [{ active: "desc" }, { type: "asc" }, { name: "asc" }],
            }),
        ]);

    return {
        success: true as const,
        currentUser: {
            userId: access.userId,
            roleCodes: access.roleCodes,
            isSuperAdmin: access.isSuperAdmin,
            permissions: access.permissions,
        },
        roles,
        permissions,
        users,
        approvalRules,
        approvalRequests,
        auditLogs,
        workers,
    };
}

export interface RolePermissionUpdateInput {
    roleId: string;
    moduleLevels?: Record<string, MatrixLevel>;
    specialGrants?: Record<string, PermissionScope>;
    actionOverrides?: Record<string, PermissionScope>;
}

export async function updateRolePermissionsAction(input: RolePermissionUpdateInput) {
    const access = await requireAccess();
    if (!access?.isSuperAdmin) {
        return { success: false as const, error: "Only Super Admin (SA) can update role permissions." };
    }

    const role = await db.role.findUnique({
        where: { id: input.roleId },
        include: { rolePermissions: { include: { permission: true } } },
    });
    if (!role) return { success: false as const, error: "Role not found." };

    const allPerms = await db.permission.findMany();
    const permByKey = new Map(allPerms.map((p) => [p.key, p]));

    const oldMap: Record<string, string> = {};
    for (const rp of role.rolePermissions) {
        oldMap[rp.permission.key] = rp.scope;
    }

    const nextMap: Record<string, PermissionScope> = { ...oldMap } as Record<string, PermissionScope>;

    if (input.moduleLevels) {
        for (const [modKey, level] of Object.entries(input.moduleLevels)) {
            const spec = CRM_MODULES.find((m) => m.key === modKey);
            if (!spec) continue;
            const expanded = matrixLevelToActionScopes(modKey as CrmModuleKey, level);
            for (const action of PERMISSION_ACTIONS) {
                nextMap[`${modKey}.${action}`] = expanded[action];
            }
        }
    }

    if (input.specialGrants) {
        for (const [key, scope] of Object.entries(input.specialGrants)) {
            nextMap[key] = scope;
        }
    }

    if (input.actionOverrides) {
        for (const [key, scope] of Object.entries(input.actionOverrides)) {
            nextMap[key] = scope;
        }
    }

    // Immutable security invariant: nobody can edit or delete audit logs
    nextMap["audit.edit"] = "NONE";
    nextMap["audit.delete"] = "NONE";

    await db.$transaction(async (tx) => {
        await tx.rolePermission.deleteMany({ where: { roleId: role.id } });
        const rows = Object.entries(nextMap)
            .map(([key, scope]) => {
                const perm = permByKey.get(key);
                if (!perm || !scope || scope === "NONE") return null;
                return { roleId: role.id, permissionId: perm.id, scope };
            })
            .filter(
                (r): r is { roleId: string; permissionId: string; scope: Exclude<PermissionScope, "NONE"> } =>
                    r !== null,
            );

        if (rows.length > 0) {
            await tx.rolePermission.createMany({ data: rows });
        }
    });

    await writeAuditLog({
        userId: access.userId,
        actorEmail: access.email,
        action: "ROLE_PERMISSIONS_UPDATED",
        module: "users",
        recordId: role.id,
        oldValue: { code: role.code, grants: oldMap },
        newValue: { code: role.code, grants: nextMap },
    });

    revalidatePath("/settings/permissions");
    revalidatePath("/settings/users");
    return { success: true as const };
}

export async function createOrCloneRoleAction(input: {
    mode: "create" | "clone";
    sourceRoleId?: string;
    code: string;
    name: string;
    responsibility: string;
}) {
    const access = await requireAccess();
    if (!access?.isSuperAdmin) {
        return { success: false as const, error: "Only Super Admin (SA) can create or clone roles." };
    }

    const code = input.code.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "");
    const name = input.name.trim();
    if (code.length < 2 || code.length > 16 || !name) {
        return { success: false as const, error: "Enter a 2–16 character role code and name." };
    }

    const existing = await db.role.findUnique({ where: { code } });
    if (existing) {
        return { success: false as const, error: `Role code "${code}" already exists.` };
    }

    const sourceGrants =
        input.mode === "clone" && input.sourceRoleId
            ? await db.rolePermission.findMany({ where: { roleId: input.sourceRoleId } })
            : [];

    const created = await db.$transaction(async (tx) => {
        const role = await tx.role.create({
            data: {
                code,
                name,
                responsibility: input.responsibility.trim() || null,
                isSystem: false,
                isActive: true,
            },
        });
        if (sourceGrants.length > 0) {
            await tx.rolePermission.createMany({
                data: sourceGrants.map((g) => ({
                    roleId: role.id,
                    permissionId: g.permissionId,
                    scope: g.scope,
                })),
            });
        }
        return role;
    });

    await writeAuditLog({
        userId: access.userId,
        actorEmail: access.email,
        action: input.mode === "clone" ? "ROLE_CLONED" : "ROLE_CREATED",
        module: "users",
        recordId: created.id,
        newValue: { code: created.code, name: created.name, sourceRoleId: input.sourceRoleId ?? null },
    });

    revalidatePath("/settings/permissions");
    return { success: true as const, roleId: created.id };
}

export async function toggleRoleActiveAction(input: { roleId: string; isActive: boolean }) {
    const access = await requireAccess();
    if (!access?.isSuperAdmin) {
        return { success: false as const, error: "Only Super Admin (SA) can enable or disable roles." };
    }

    const role = await db.role.findUnique({ where: { id: input.roleId } });
    if (!role) return { success: false as const, error: "Role not found." };
    if (role.code === "SA" && !input.isActive) {
        return { success: false as const, error: "Super Admin (SA) role cannot be disabled." };
    }

    await db.role.update({
        where: { id: role.id },
        data: { isActive: input.isActive },
    });

    await writeAuditLog({
        userId: access.userId,
        actorEmail: access.email,
        action: "ROLE_STATUS_CHANGED",
        module: "users",
        recordId: role.id,
        oldValue: { isActive: role.isActive },
        newValue: { isActive: input.isActive },
    });

    revalidatePath("/settings/permissions");
    return { success: true as const };
}

export interface UserRoleAssignmentPayload {
    roleId: string;
    startsAt?: string | null;
    endsAt?: string | null;
}

export async function inviteStaffUserAction(input: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    managerId?: string | null;
    twoFactorEnabled?: boolean;
    assignments: UserRoleAssignmentPayload[];
}) {
    const access = await requireAccess();
    if (!access?.isSuperAdmin) {
        return { success: false as const, error: "Only Super Admin (SA) can invite staff users." };
    }

    const email = input.email.trim().toLowerCase();
    const name = input.name.trim();
    if (!name || !email || input.password.length < 6) {
        return { success: false as const, error: "Name, valid email, and password (min 6 chars) are required." };
    }
    if (input.assignments.length === 0) {
        return { success: false as const, error: "Assign at least one CRM role." };
    }

    const existing = await db.user.findUnique({ where: { email } });
    if (existing) {
        return { success: false as const, error: "An account with this email already exists." };
    }

    const assignedRoles = await db.role.findMany({
        where: { id: { in: input.assignments.map((a) => a.roleId) } },
        select: { id: true, code: true },
    });
    const hasSa = assignedRoles.some((r) => r.code === "SA");
    const hasAc = assignedRoles.some((r) => r.code === "AC");
    const passwordHash = await bcrypt.hash(input.password, 10);

    const created = await db.$transaction(async (tx) => {
        const user = await tx.user.create({
            data: {
                name,
                email,
                phone: input.phone?.trim() || null,
                password: passwordHash,
                role: hasSa ? "admin" : "user",
                status: "INVITED",
                managerId: input.managerId || null,
                twoFactorEnabled: Boolean(input.twoFactorEnabled || hasSa || hasAc),
            },
        });

        await tx.userRole.createMany({
            data: input.assignments.map((a) => ({
                userId: user.id,
                roleId: a.roleId,
                startsAt: a.startsAt ? new Date(a.startsAt) : null,
                endsAt: a.endsAt ? new Date(a.endsAt) : null,
            })),
        });
        return user;
    });

    await writeAuditLog({
        userId: access.userId,
        actorEmail: access.email,
        action: "USER_INVITED",
        module: "users",
        recordId: created.id,
        newValue: { email: created.email, roleCodes: assignedRoles.map((r) => r.code) },
    });

    revalidatePath("/settings/permissions");
    revalidatePath("/settings/users");
    return { success: true as const, userId: created.id };
}

export async function updateUserGovernanceAction(input: {
    userId: string;
    status: "INVITED" | "ACTIVE" | "SUSPENDED" | "DEACTIVATED";
    managerId?: string | null;
    twoFactorEnabled?: boolean;
    assignments: UserRoleAssignmentPayload[];
    reassignToUserId?: string | null;
}) {
    const access = await requireAccess();
    if (!access?.isSuperAdmin) {
        return { success: false as const, error: "Only Super Admin (SA) can modify user roles or lifecycle status." };
    }

    const target = await db.user.findUnique({
        where: { id: input.userId },
        include: { userRoles: { include: { role: true } } },
    });
    if (!target) return { success: false as const, error: "User not found." };
    if (target.role === "customer") {
        return { success: false as const, error: "Customer accounts cannot be given staff CRM roles." };
    }

    const assignedRoles = await db.role.findMany({
        where: { id: { in: input.assignments.map((a) => a.roleId) } },
        select: { id: true, code: true },
    });
    const willBeSa =
        assignedRoles.some((r) => r.code === "SA") &&
        (input.status === "ACTIVE" || input.status === "INVITED");

    const wasSa = target.userRoles.some((ur) => ur.role.code === "SA");
    if (wasSa && !willBeSa) {
        const activeSaCount = await db.userRole.count({
            where: {
                role: { code: "SA" },
                user: { status: { in: ["ACTIVE", "INVITED"] }, id: { not: target.id } },
            },
        });
        if (activeSaCount < 1) {
            return {
                success: false as const,
                error: "Cannot remove or deactivate the last active Super Admin account (lockout protection).",
            };
        }
    }

    const hasAc = assignedRoles.some((r) => r.code === "AC");
    const force2Fa = willBeSa || hasAc;

    await db.$transaction(async (tx) => {
        await tx.user.update({
            where: { id: target.id },
            data: {
                status: input.status,
                role: assignedRoles.some((r) => r.code === "SA") ? "admin" : "user",
                managerId: input.managerId || null,
                twoFactorEnabled: force2Fa ? true : Boolean(input.twoFactorEnabled),
            },
        });

        await tx.userRole.deleteMany({ where: { userId: target.id } });
        if (input.assignments.length > 0) {
            await tx.userRole.createMany({
                data: input.assignments.map((a) => ({
                    userId: target.id,
                    roleId: a.roleId,
                    startsAt: a.startsAt ? new Date(a.startsAt) : null,
                    endsAt: a.endsAt ? new Date(a.endsAt) : null,
                })),
            });
        }

        // Offboarding workflow: reassign open leads, quotations, and pending follow-ups when deactivated
        if (input.status === "DEACTIVATED" && input.reassignToUserId && input.reassignToUserId !== target.id) {
            await tx.lead.updateMany({
                where: {
                    OR: [{ assignedToId: target.id }, { userId: target.id }],
                    status: { notIn: ["CONVERTED", "LOST"] },
                },
                data: {
                    assignedToId: input.reassignToUserId,
                    assignedAt: new Date(),
                },
            });
            await tx.leadFollowUp.updateMany({
                where: { assignedToId: target.id, completedAt: null },
                data: { assignedToId: input.reassignToUserId },
            });
            await tx.quotation.updateMany({
                where: { userId: target.id, status: { notIn: ["CLOSED", "CANCELLED"] } },
                data: { userId: input.reassignToUserId },
            });
        }
    });

    await writeAuditLog({
        userId: access.userId,
        actorEmail: access.email,
        action: "USER_GOVERNANCE_UPDATED",
        module: "users",
        recordId: target.id,
        oldValue: {
            status: target.status,
            roles: target.userRoles.map((ur) => ur.role.code),
        },
        newValue: {
            status: input.status,
            roles: assignedRoles.map((r) => r.code),
            reassignedTo: input.reassignToUserId ?? null,
        },
    });

    revalidatePath("/settings/permissions");
    revalidatePath("/settings/users");
    revalidatePath("/leads");
    return { success: true as const };
}

export async function updateApprovalRuleAction(input: {
    action: string;
    noApprovalLimit: number | null;
    nextLevelRoleCode: string | null;
    nextLevelLimit: number | null;
    finalApproverCode: string;
}) {
    const access = await requireAccess();
    if (!access?.isSuperAdmin) {
        return { success: false as const, error: "Only Super Admin (SA) can modify approval thresholds." };
    }

    const prev = await db.approvalRule.findUnique({ where: { action: input.action } });
    if (!prev) return { success: false as const, error: "Approval rule not found." };

    const updated = await db.approvalRule.update({
        where: { action: input.action },
        data: {
            noApprovalLimit: input.noApprovalLimit,
            nextLevelRoleCode: input.nextLevelRoleCode || null,
            nextLevelLimit: input.nextLevelLimit,
            finalApproverCode: input.finalApproverCode || "SA",
        },
    });

    await writeAuditLog({
        userId: access.userId,
        actorEmail: access.email,
        action: "APPROVAL_RULE_UPDATED",
        module: "settings",
        recordId: updated.id,
        oldValue: prev,
        newValue: updated,
    });

    revalidatePath("/settings/permissions");
    return { success: true as const };
}

export async function reviewApprovalRequestAction(input: {
    requestId: string;
    decision: "APPROVED" | "REJECTED";
    reviewerNote?: string;
}) {
    const access = await requireAccess();
    if (!access) return { success: false as const, error: "Unauthorized." };

    const req = await db.approvalRequest.findUnique({ where: { id: input.requestId } });
    if (!req) return { success: false as const, error: "Approval request not found." };
    if (req.status !== "PENDING") {
        return { success: false as const, error: `Request is already ${req.status.toLowerCase()}.` };
    }

    const hasAd = await hasActiveAdminManager();
    const check = canUserApproveRequest({
        approverId: access.userId,
        requesterId: req.requesterId,
        approverRoles: access.roleCodes,
        requiredApproverRoleCode: req.requiredRoleCode,
        hasActiveAdminManager: hasAd,
    });

    if (!check.allowed) {
        return { success: false as const, error: check.error || "Not authorized to approve this request." };
    }

    const updated = await db.approvalRequest.update({
        where: { id: req.id },
        data: {
            status: input.decision,
            approverId: access.userId,
            reviewerNote: input.reviewerNote?.trim() || null,
            reviewedAt: new Date(),
        },
    });

    await writeAuditLog({
        userId: access.userId,
        actorEmail: access.email,
        action: input.decision === "APPROVED" ? "APPROVAL_GRANTED" : "APPROVAL_REJECTED",
        module: req.module,
        recordId: req.recordId,
        oldValue: { status: req.status, requestId: req.id },
        newValue: { status: updated.status, reviewerNote: updated.reviewerNote },
    });

    revalidatePath("/settings/permissions");
    return { success: true as const };
}

export async function saveWorkerAction(input: {
    id?: string;
    name: string;
    type: "TAILOR" | "FITTER" | "HELPER";
    phone?: string;
    notes?: string;
    active?: boolean;
}) {
    const access = await requireAccess();
    const canManageWorkers =
        access &&
        (access.isSuperAdmin ||
            access.roleCodes.includes("AD") ||
            access.roleCodes.includes("OM") ||
            Boolean(access.permissions["stitching.edit"]));
    if (!access || !canManageWorkers) {
        return { success: false as const, error: "Not authorized to manage workshop workers." };
    }

    const name = input.name.trim();
    if (!name) return { success: false as const, error: "Worker name is required." };

    const worker = input.id
        ? await db.worker.update({
              where: { id: input.id },
              data: {
                  name,
                  type: input.type,
                  phone: input.phone?.trim() || null,
                  notes: input.notes?.trim() || null,
                  active: input.active ?? true,
              },
          })
        : await db.worker.create({
              data: {
                  name,
                  type: input.type,
                  phone: input.phone?.trim() || null,
                  notes: input.notes?.trim() || null,
                  active: input.active ?? true,
              },
          });

    await writeAuditLog({
        userId: access.userId,
        actorEmail: access.email,
        action: input.id ? "WORKER_UPDATED" : "WORKER_CREATED",
        module: "stitching",
        recordId: worker.id,
        newValue: { name: worker.name, type: worker.type, active: worker.active },
    });

    revalidatePath("/settings/permissions");
    return { success: true as const, worker };
}
