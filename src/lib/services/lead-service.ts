import { Prisma } from "@prisma/client";
import db from "@/lib/db";
import {
    canAccessScopedRecord,
    getPermissionScope,
    hasPermission,
    type PermissionScope,
} from "@/lib/rbac";
import { getUserAccessContext, writeAuditLog } from "./rbac-service";
import { Actor, isAdmin } from "./types";

async function resolveScope(actor: Actor, permissionKey: string): Promise<{
    scope: PermissionScope;
    teamMemberIds: string[];
    email?: string;
}> {
    const ctx = actor.id ? await getUserAccessContext(actor.id) : null;
    if (!ctx) {
        return {
            scope: isAdmin(actor) ? "ALL" : "OWN",
            teamMemberIds: [],
            email: actor.email ?? undefined,
        };
    }
    return {
        scope: getPermissionScope(ctx, permissionKey),
        teamMemberIds: ctx.teamMemberIds,
        email: ctx.email,
    };
}

function buildLeadWhere(scope: PermissionScope, actorId: string, teamMemberIds: string[]) {
    if (scope === "ALL") return {};
    if (scope === "NONE") return { id: "__none__" };
    if (scope === "TEAM") {
        const ids = [actorId, ...teamMemberIds];
        return { OR: [{ userId: { in: ids } }, { assignedToId: { in: ids } }] };
    }
    return { OR: [{ userId: actorId }, { assignedToId: actorId }] };
}

/** Staff see leads according to their RBAC scope (OWN, TEAM, or ALL). */
export const leadAccessWhere = (actor: Actor) =>
    isAdmin(actor) ? {} : { OR: [{ userId: actor.id }, { assignedToId: actor.id }] };
export const canAccessLead = (actor: Actor, lead: { userId: string | null; assignedToId?: string | null }) =>
    isAdmin(actor) || lead.userId === actor.id || lead.assignedToId === actor.id;

export interface LeadInput {
    name: string;
    city: string;
    phone: string;
    description: string | null;
    type: string;
    expectedOrderValue: number;
    quotationShared: boolean;
    lastContacted: Date;
    nextContactDate: Date | null;
}

export async function listLeads(actor: Actor) {
    const { scope, teamMemberIds } = await resolveScope(actor, "leads.view");
    if (scope === "NONE") return [];

    const where = buildLeadWhere(scope, actor.id, teamMemberIds);

    return db.lead.findMany({
        where: where as Prisma.LeadWhereInput,
        orderBy: { createdAt: "desc" },
    });
}

// `id` lets an offline client supply the row id it already generated.
export async function createLead(actor: Actor, input: LeadInput, id?: string) {
    const ctx = actor.id ? await getUserAccessContext(actor.id) : null;
    if (ctx && !hasPermission(ctx, "leads.create")) {
        throw new Error("Forbidden: missing permission to create leads");
    }

    const created = await db.$transaction(async (tx) => {
        const lead = await tx.lead.create({
            data: {
                ...(id ? { id } : {}),
                ...input,
                userId: actor.id,
                assignedToId: actor.id,
                assignedAt: new Date(),
                status: "ASSIGNED",
            },
        });
        await tx.leadStatusHistory.create({ data: { leadId: lead.id, fromStatus: null, toStatus: "ASSIGNED", changedById: actor.id } });
        await tx.leadActivity.create({ data: { leadId: lead.id, userId: actor.id, type: "CREATED", summary: "Lead created" } });
        return lead;
    });

    await writeAuditLog({
        userId: actor.id,
        actorEmail: ctx?.email ?? actor.email ?? null,
        action: "LEAD_CREATED",
        module: "leads",
        recordId: created.id,
        newValue: { name: created.name, phone: created.phone, city: created.city },
    });

    return created;
}

export async function updateLead(actor: Actor, id: string, input: LeadInput) {
    const { scope, teamMemberIds, email } = await resolveScope(actor, "leads.edit");
    if (scope === "NONE") {
        return { success: false, error: "Forbidden: missing permission to edit leads" };
    }

    const existing = await db.lead.findUnique({ where: { id } });
    if (!existing) return { success: false, error: "Lead not found" };

    if (!canAccessScopedRecord(scope, actor.id, [existing.userId, existing.assignedToId], teamMemberIds)) {
        return { success: false, error: "Unauthorized access to this lead" };
    }

    await db.lead.update({
        where: { id },
        data: input,
    });

    await writeAuditLog({
        userId: actor.id,
        actorEmail: email ?? null,
        action: "LEAD_UPDATED",
        module: "leads",
        recordId: id,
        oldValue: { name: existing.name, phone: existing.phone, expectedOrderValue: existing.expectedOrderValue },
        newValue: { name: input.name, phone: input.phone, expectedOrderValue: input.expectedOrderValue },
    });

    return { success: true };
}

export async function deleteLead(actor: Actor, id: string) {
    const { scope, teamMemberIds, email } = await resolveScope(actor, "leads.delete");
    if (scope === "NONE") {
        return { success: false, error: "Forbidden: only authorized roles can delete leads" };
    }

    const existing = await db.lead.findUnique({ where: { id } });
    if (!existing) return { success: false, error: "Lead not found" };

    if (!canAccessScopedRecord(scope, actor.id, [existing.userId, existing.assignedToId], teamMemberIds)) {
        return { success: false, error: "Unauthorized access to this lead" };
    }

    await db.lead.delete({
        where: { id },
    });

    await writeAuditLog({
        userId: actor.id,
        actorEmail: email ?? null,
        action: "LEAD_DELETED",
        module: "leads",
        recordId: id,
        oldValue: { name: existing.name, phone: existing.phone, city: existing.city },
    });

    return { success: true };
}

export async function getLeadById(actor: Actor, id: string) {
    const lead = await db.lead.findUnique({
        where: { id },
    });

    if (!lead) return null;

    const { scope, teamMemberIds } = await resolveScope(actor, "leads.view");
    if (!canAccessScopedRecord(scope, actor.id, [lead.userId, lead.assignedToId], teamMemberIds)) {
        return null;
    }

    return lead;
}
