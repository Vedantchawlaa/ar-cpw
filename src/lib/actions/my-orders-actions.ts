"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import db from "@/lib/db";
import { auth } from "@/auth";
import {
    matchesEstimateOwner,
    normalizeEstimateId,
    normalizePhoneKey,
} from "@/lib/order-linking";
import { normalizeOrderProgress } from "@/lib/order-progress";

async function getAuthenticatedUser() {
    const session = await auth();
    if (!session?.user?.email) return null;

    const user = await db.user.findUnique({
        where: { email: session.user.email },
        select: { id: true, email: true, role: true },
    });
    if (user) return user;

    if (session.user.id) {
        return {
            id: session.user.id,
            email: session.user.email,
            role: (session.user as { role?: string }).role ?? "customer",
        };
    }

    return null;
}

export async function getMyOrders(userEmail: string) {
    try {
        const orders = await db.order.findMany({
            where: { customerEmail: userEmail },
            include: { items: true },
            orderBy: { createdAt: "desc" },
        });
        return orders;
    } catch (error) {
        console.error("Failed to fetch user orders:", error);
        return [];
    }
}

export async function getMyAccountOrders() {
    const user = await getAuthenticatedUser();
    if (!user) return null;

    try {
        const [webOrders, links] = await Promise.all([
            db.order.findMany({
                where: { customerEmail: user.email },
                include: { items: true },
                orderBy: { createdAt: "desc" },
            }),
            db.linkedEstimate.findMany({
                where: { userId: user.id },
                include: {
                    quotation: {
                        include: {
                            items: true,
                            lead: { select: { name: true, phone: true, city: true } },
                        },
                    },
                },
                orderBy: { createdAt: "desc" },
            }),
        ]);

        return {
            userRole: user.role,
            webOrders: webOrders.map(o => ({
                id: o.id,
                orderNumber: o.orderNumber,
                customerName: o.customerName,
                customerEmail: o.customerEmail,
                customerPhone: o.customerPhone,
                address: o.address,
                notes: o.notes,
                subtotal: o.subtotal,
                tax: o.tax,
                total: o.total,
                paymentMethod: o.paymentMethod,
                paymentId: o.paymentId,
                status: o.status,
                createdAt: o.createdAt.toISOString(),
                items: o.items.map(i => ({
                    id: i.id,
                    productName: i.productName,
                    productRate: i.productRate,
                    quantity: i.quantity,
                    subtotal: i.subtotal,
                })),
            })),
            linkedEstimates: links.map(l => ({
                linkId: l.id,
                linkedAt: l.createdAt.toISOString(),
                id: l.quotation.id,
                number: l.quotation.number,
                date: l.quotation.date.toISOString(),
                deadline: l.quotation.deadline ? l.quotation.deadline.toISOString() : null,
                status: l.quotation.status,
                orderProgress: normalizeOrderProgress(l.quotation.orderProgress),
                subtotal: l.quotation.subtotal,
                tax: l.quotation.tax,
                discount: l.quotation.discount,
                discountCode: l.quotation.discountCode,
                discountType: l.quotation.discountType,
                previousBalance: l.quotation.previousBalance,
                total: l.quotation.total,
                receivedAmount: l.quotation.receivedAmount,
                description: l.quotation.description,
                services: l.quotation.services,
                region: l.quotation.region,
                currency: l.quotation.currency,
                leadId: l.quotation.leadId,
                userId: l.quotation.userId,
                createdAt: l.quotation.createdAt.toISOString(),
                updatedAt: l.quotation.updatedAt.toISOString(),
                customerName: l.quotation.lead.name,
                customerPhone: l.quotation.lead.phone,
                city: l.quotation.lead.city,
                items: l.quotation.items.map(i => ({
                    id: i.id,
                    quotationId: i.quotationId,
                    description: i.description,
                    details: i.details,
                    quantity: i.quantity,
                    rate: i.rate,
                    discount: i.discount,
                    amount: i.amount,
                })),
            })),
        };
    } catch (error) {
        console.error("Failed to fetch account orders:", error);
        return { userRole: user.role, webOrders: [], linkedEstimates: [] };
    }
}

export type AccountOrdersData = NonNullable<Awaited<ReturnType<typeof getMyAccountOrders>>>;
export type WebOrderRecord = AccountOrdersData["webOrders"][number];
export type LinkedEstimateRecord = AccountOrdersData["linkedEstimates"][number];

const LinkEstimateSchema = z.object({
    estimateId: z.string().trim().min(1, "Estimate ID is required").max(80),
    name: z.string().trim().min(2, "Please enter your name").max(120),
    phone: z
        .string()
        .trim()
        .refine(val => normalizePhoneKey(val).length === 10, "Enter a valid 10-digit phone number"),
});

export type LinkEstimateInput = z.input<typeof LinkEstimateSchema>;

export async function linkEstimateToAccount(input: LinkEstimateInput) {
    const user = await getAuthenticatedUser();
    if (!user) {
        return { success: false as const, error: "Please sign in to link an order to your account." };
    }

    const parsed = LinkEstimateSchema.safeParse(input);
    if (!parsed.success) {
        return { success: false as const, error: parsed.error.issues[0]?.message ?? "Invalid input." };
    }

    const estimateNumber = normalizeEstimateId(parsed.data.estimateId);
    const { name, phone } = parsed.data;

    try {
        const quotation = await db.quotation.findFirst({
            where: {
                number: { equals: estimateNumber, mode: "insensitive" },
            },
            include: {
                lead: {
                    select: {
                        name: true,
                        phone: true,
                        altPhone: true,
                        whatsapp: true,
                    },
                },
            },
        });

        if (!quotation) {
            return { success: false as const, error: `No estimate found with ID "${estimateNumber}".` };
        }

        if (!matchesEstimateOwner(quotation.lead, name, phone)) {
            return {
                success: false as const,
                error: "Name or phone number does not match this Estimate ID.",
            };
        }

        const existing = await db.linkedEstimate.findUnique({
            where: {
                userId_quotationId: {
                    userId: user.id,
                    quotationId: quotation.id,
                },
            },
        });

        if (existing) {
            return {
                success: true as const,
                alreadyLinked: true,
                number: quotation.number,
            };
        }

        await db.linkedEstimate.create({
            data: {
                userId: user.id,
                quotationId: quotation.id,
                linkedName: name.trim(),
                linkedPhone: normalizePhoneKey(phone),
            },
        });

        revalidatePath("/my-orders");
        return {
            success: true as const,
            alreadyLinked: false,
            number: quotation.number,
        };
    } catch (error) {
        console.error("Failed to link estimate:", error);
        return { success: false as const, error: "Failed to link estimate. Please try again." };
    }
}

export async function unlinkEstimateFromAccount(linkId: string) {
    const user = await getAuthenticatedUser();
    if (!user) {
        return { success: false as const, error: "Unauthorized" };
    }

    try {
        await db.linkedEstimate.deleteMany({
            where: { id: linkId, userId: user.id },
        });
        revalidatePath("/my-orders");
        return { success: true as const };
    } catch (error) {
        console.error("Failed to unlink estimate:", error);
        return { success: false as const, error: "Failed to remove linked order." };
    }
}
