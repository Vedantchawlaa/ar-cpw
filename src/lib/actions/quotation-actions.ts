'use server'

import { revalidatePath } from "next/cache";
import db from "@/lib/db";
import * as quotationService from "@/lib/services/quotation-service";
import { toActor } from "@/lib/services/types";
import { getStaffSession } from "@/lib/staff-auth";
import {
    normalizeOrderProgress,
    resolveNextOrderStatus,
    type OrderProgressData,
} from "@/lib/order-progress";

import { Prisma, Quotation, QuotationItem } from "@prisma/client";

export type QuotationWithRelations = Quotation & {
    items: QuotationItem[];
    lead: { name: string; city: string; phone: string };
    description?: string | null;
    services?: any;
};

export async function getQuotations() {
    try {
        const session = await getStaffSession();
        if (!session?.user) return { success: false, error: "Unauthorized" };

        const quotations = await quotationService.listQuotations(toActor(session.user));
        return { success: true, data: quotations };
    } catch (error) {
        console.error("Failed to fetch quotations:", error);
        return { success: false, error: "Failed to fetch quotations" };
    }
}
export async function updateOrderStatus(id: string, status: string, deadline?: Date | string | null) {
    try {
        const session = await getStaffSession();
        if (!session?.user) return { success: false, error: "Unauthorized" };

        await quotationService.updateOrderStatus(id, status, deadline, toActor(session.user));

        revalidatePath("/processing-orders");
        revalidatePath("/my-orders");
        return { success: true };
    } catch (error) {
        console.error("Failed to update order status:", error);
        const msg = error instanceof Error ? error.message : "Failed to update status";
        return { success: false, error: msg };
    }
}

export async function getActiveOrders() {
    try {
        const session = await getStaffSession();
        if (!session?.user) return { success: false, error: "Unauthorized" };

        const quotations = await quotationService.listActiveOrders(toActor(session.user));
        return { success: true, data: quotations };
    } catch (error) {
        console.error("Failed to fetch active orders:", error);
        return { success: false, error: "Failed to fetch active orders" };
    }
}

export async function createQuotation(data: quotationService.CreateQuotationInput) {
    try {
        const session = await getStaffSession();
        if (!session?.user) return { success: false, error: "Unauthorized" };
        console.log("User creating quotation:", session.user?.email);

        const result = await quotationService.createQuotation(toActor(session.user), data);
        if (!result.success) return result;

        revalidatePath("/quotations");
        revalidatePath("/products");
        return result;
    } catch (error) {
        console.error("Failed to create quotation:", error);
        return { success: false, error: error instanceof Error ? error.message : "Failed to create quotation" };
    }
}

export async function updateQuotation(id: string, data: quotationService.UpdateQuotationInput) {
    try {
        const session = await getStaffSession();
        if (!session?.user) return { success: false, error: "Unauthorized" };

        const result = await quotationService.updateQuotation(toActor(session.user), id, data);
        if (!result.success) return result;

        revalidatePath("/quotations");
        revalidatePath(`/quotations/${id}`);
        revalidatePath("/my-orders");
        return result;
    } catch (error: any) {
        console.error("❌ Failed to update quotation:", error);
        return { success: false, error: "Failed to update quotation: " + (error.message || "Unknown error") };
    }
}

export async function deleteQuotation(id: string) {
    try {
        const session = await getStaffSession();
        if (!session?.user) return { success: false, error: "Unauthorized" };

        const result = await quotationService.deleteQuotation(toActor(session.user), id);
        if (!result.success) return result;

        revalidatePath("/quotations");
        return { success: true };
    } catch (error) {
        console.error("Failed to delete quotation:", error);
        return { success: false, error: "Failed to delete quotation" };
    }
}

export async function getQuotation(id: string) {
    try {
        const session = await getStaffSession();
        if (!session?.user) return { success: false, error: "Unauthorized" };

        return await quotationService.getQuotation(toActor(session.user), id);
    } catch (error) {
        console.error("Failed to fetch quotation:", error);
        return { success: false, error: "Failed to fetch quotation" };
    }
}

export async function markAsSale(id: string) {
    try {
        const session = await getStaffSession();
        if (!session?.user) return { success: false, error: "Unauthorized" };

        const result = await quotationService.markAsSale(toActor(session.user), id);
        if (!result.success) return result;

        revalidatePath("/sales");
        revalidatePath("/quotations");
        revalidatePath("/dashboard");
        revalidatePath("/stock");
        revalidatePath("/my-orders");
        return { success: true };
    } catch (error) {
        console.error("Failed to mark as sale:", error);
        return { success: false, error: "Failed to mark as sale" };
    }
}

type QuotationOrderProgressRow = {
    id: string;
    status: string;
    orderProgress: unknown;
};

function isStalePrismaFieldError(err: unknown): boolean {
    if (!(err instanceof Error)) return false;
    return (
        err.name === "PrismaClientValidationError" ||
        err.message.includes("Unknown field") ||
        err.message.includes("Unknown argument")
    );
}

async function readQuotationProgressRow(id: string): Promise<QuotationOrderProgressRow | null> {
    try {
        return await db.quotation.findUnique({
            where: { id },
            select: { id: true, status: true, orderProgress: true },
        });
    } catch (err) {
        if (!isStalePrismaFieldError(err)) throw err;
        const rows = await db.$queryRaw<QuotationOrderProgressRow[]>`
            SELECT "id", "status", "orderProgress"
            FROM "public"."Quotation"
            WHERE "id" = ${id}
            LIMIT 1
        `;
        return rows[0] ?? null;
    }
}

async function writeQuotationProgressRow(
    id: string,
    payload: { orderProgress: OrderProgressData; status: string; deadline?: Date }
) {
    try {
        await db.quotation.update({
            where: { id },
            data: {
                orderProgress: payload.orderProgress as unknown as Prisma.InputJsonValue,
                status: payload.status,
                ...(payload.deadline ? { deadline: payload.deadline } : {}),
            },
        });
    } catch (err) {
        if (!isStalePrismaFieldError(err)) throw err;
        const jsonText = JSON.stringify(payload.orderProgress);
        if (payload.deadline) {
            await db.$executeRaw`
                UPDATE "public"."Quotation"
                SET "orderProgress" = ${jsonText}::jsonb,
                    "status" = ${payload.status},
                    "deadline" = ${payload.deadline},
                    "updatedAt" = NOW()
                WHERE "id" = ${id}
            `;
        } else {
            await db.$executeRaw`
                UPDATE "public"."Quotation"
                SET "orderProgress" = ${jsonText}::jsonb,
                    "status" = ${payload.status},
                    "updatedAt" = NOW()
                WHERE "id" = ${id}
            `;
        }
    }
}

export async function saveOrderProgress(
    id: string,
    input: Partial<OrderProgressData>,
    options?: { preserveStatus?: boolean }
) {
    try {
        const session = await getStaffSession();
        if (!session?.user) return { success: false as const, error: "Unauthorized" };

        const existing = await readQuotationProgressRow(id);
        if (!existing) return { success: false as const, error: "Order not found" };

        const normalized = normalizeOrderProgress({
            ...(existing.orderProgress && typeof existing.orderProgress === "object"
                ? (existing.orderProgress as Record<string, unknown>)
                : {}),
            ...input,
        });

        const nextStatus = options?.preserveStatus
            ? existing.status
            : resolveNextOrderStatus(existing.status, normalized);
        const fittingDateObj =
            normalized.fittingDate && /^\d{4}-\d{2}-\d{2}$/.test(normalized.fittingDate)
                ? new Date(`${normalized.fittingDate}T00:00:00.000Z`)
                : undefined;

        await writeQuotationProgressRow(id, {
            orderProgress: normalized,
            status: nextStatus,
            deadline: fittingDateObj && !isNaN(fittingDateObj.getTime()) ? fittingDateObj : undefined,
        });

        revalidatePath("/processing-orders");
        revalidatePath("/quotations");
        revalidatePath(`/quotations/${id}`);
        revalidatePath("/my-orders");
        return { success: true as const, status: nextStatus, orderProgress: normalized };
    } catch (error) {
        console.error("Failed to save order progress:", error);
        const detail = error instanceof Error ? error.message.split("\n")[0] : "";
        return {
            success: false as const,
            error: detail ? `Failed to save order progress: ${detail}` : "Failed to save order progress",
        };
    }
}

export async function markOrderFullyFinished(
    id: string,
    payload: { installationPhotos: string[]; notes?: string | null }
) {
    try {
        const session = await getStaffSession();
        if (!session?.user) return { success: false as const, error: "Unauthorized" };

        const existing = await readQuotationProgressRow(id);
        if (!existing) return { success: false as const, error: "Order not found" };

        const current = normalizeOrderProgress(existing.orderProgress);
        const updated = normalizeOrderProgress({
            ...current,
            installationPhotos: payload.installationPhotos,
            notes: payload.notes !== undefined ? payload.notes : current.notes,
            installedAt: new Date().toISOString(),
        });

        await writeQuotationProgressRow(id, {
            orderProgress: updated,
            status: "DELIVERED",
        });

        revalidatePath("/processing-orders");
        revalidatePath("/quotations");
        revalidatePath(`/quotations/${id}`);
        revalidatePath("/my-orders");
        return { success: true as const, status: "DELIVERED", orderProgress: updated };
    } catch (error) {
        console.error("Failed to mark order as fully finished:", error);
        const detail = error instanceof Error ? error.message.split("\n")[0] : "";
        return {
            success: false as const,
            error: detail
                ? `Failed to mark order as fully finished: ${detail}`
                : "Failed to mark order as fully finished",
        };
    }
}
