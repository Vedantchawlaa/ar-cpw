"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/auth";
import db from "@/lib/db";
import {
    DEFAULT_FUND_BUCKETS,
    computeAllocation,
    validateBuckets,
    type AllocationSummary,
    type BucketAllocation,
    type FundBucketConfig,
} from "@/lib/fund-allocation";
import { DEFAULT_BUCKET_PERIOD, bucketWindow, monthsInWindow, normalizeBucketPeriod, parseSinceDate } from "@/lib/transaction-period";
import { businessNow } from "@/lib/staff-attendance";

// Financial data: admin only, same rule as the monthly balance widget.
async function isAdminUser() {
    const session = await auth();
    if (!session?.user) return false;
    if ((session.user as { role?: string }).role === "admin") return true;
    if (session.user.email) {
        const dbUser = await db.user.findUnique({ where: { email: session.user.email }, select: { role: true } });
        return dbUser?.role === "admin";
    }
    return false;
}

async function loadBuckets(): Promise<FundBucketConfig[]> {
    let rows = await db.fundBucket.findMany({ orderBy: { position: "asc" } });
    if (rows.length === 0) {
        // First use: seed the default 55/12/8/8/11/5/1 split. Fixed ids so two
        // simultaneous first loads cannot seed it twice.
        await db.fundBucket.createMany({
            data: DEFAULT_FUND_BUCKETS.map((b, position) => ({ ...b, id: `default-${position}`, position })),
            skipDuplicates: true,
        });
        rows = await db.fundBucket.findMany({ orderBy: { position: "asc" } });
    }
    return rows.map((r) => ({ id: r.id, name: r.name, percent: r.percent, kind: r.kind as FundBucketConfig["kind"], categories: r.categories, period: normalizeBucketPeriod(r.period) }));
}

const dayStart = (key: string) => { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d, 0, 0, 0, 0); };
const dayEnd = (key: string) => { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d, 23, 59, 59, 999); };

export type FundAllocationResult =
    | { ok: true; summary: AllocationSummary; month: number; year: number }
    | { ok: false; error: string };

export async function getFundAllocation(month: number, year: number): Promise<FundAllocationResult | null> {
    if (!(await isAdminUser())) return null;
    try {
        const buckets = await loadBuckets();
        const today = businessNow().date;
        const totalsFor = async (from: string, to: string) =>
            (await db.transaction.groupBy({ by: ["type", "category"], where: { date: { gte: dayStart(from), lte: dayEnd(to) } }, _sum: { amount: true } }))
                .map((t) => ({ type: t.type, category: t.category, amount: t._sum.amount ?? 0 }));

        // Buckets sharing a period share one query; each period has its own income and spending
        const periods = [...new Set(buckets.map((b) => b.period ?? DEFAULT_BUCKET_PERIOD))];
        const month1 = bucketWindow(DEFAULT_BUCKET_PERIOD, year, month, today);
        const [monthTotals, thisMonthTransfers, ...groups] = await Promise.all([
            totalsFor(month1.from, month1.to),
            db.fundTransfer.findMany({ where: { month, year }, select: { bucketId: true, amount: true } }),
            ...periods.map(async (period) => {
                const w = bucketWindow(period, year, month, today);
                const inPeriod = buckets.filter((b) => (b.period ?? DEFAULT_BUCKET_PERIOD) === period);
                const months = monthsInWindow(w.from, w.to);
                const [totals, transfers] = await Promise.all([
                    w.from > w.to ? [] : period === DEFAULT_BUCKET_PERIOD ? null : totalsFor(w.from, w.to),
                    months.length === 0
                        ? []
                        : db.fundTransfer.findMany({ where: { bucketId: { in: inPeriod.map((b) => b.id!) }, OR: months }, select: { bucketId: true, amount: true } }),
                ]);
                const moved: Record<string, number> = {};
                for (const t of transfers) moved[t.bucketId] = (moved[t.bucketId] || 0) + t.amount;
                return { period, window: w, buckets: inPeriod, totals, moved };
            }),
        ]);

        // Month view of every bucket: the card's income and the "not linked to any bucket" warning
        const monthSummary = computeAllocation(buckets, monthTotals);
        const movedThisMonth = Object.fromEntries(thisMonthTransfers.map((t) => [t.bucketId, t.amount]));
        const rows = new Map<string, BucketAllocation>();
        for (const g of groups) {
            const s = computeAllocation(g.buckets, g.totals ?? monthTotals, g.moved);
            for (const r of s.buckets) {
                rows.set(r.id!, { ...r, period: g.period, from: g.window.from, to: g.window.to, income: s.income, movedThisMonth: movedThisMonth[r.id!] || 0 });
            }
        }
        const summary: AllocationSummary = { ...monthSummary, buckets: buckets.map((b) => rows.get(b.id!)!) };
        return { ok: true, month, year, summary };
    } catch (error) {
        console.error("Failed to load fund allocation:", error);
        return { ok: false, error: "Fund allocation needs a database update. Run prisma/sql/2026-11-13-fund-allocation.sql and prisma/sql/2026-11-30-fund-bucket-period.sql on the database." };
    }
}

export interface BucketTransactionRow {
    id: string;
    date: string; // ISO
    category: string;
    description: string | null;
    amount: number;
}

export type BucketDetailResult =
    | { ok: true; spent: BucketTransactionRow[]; moved: { month: number; year: number; amount: number; updatedAt: string }[]; from: string; to: string }
    | { ok: false; error: string };

/** The expenses counted against a bucket over its own period, plus the amounts marked as moved in it. */
export async function getBucketTransactions(bucketId: string, month: number, year: number): Promise<BucketDetailResult> {
    if (!(await isAdminUser())) return { ok: false, error: "Only admins can view this." };
    if (!Number.isInteger(month) || month < 0 || month > 11 || !Number.isInteger(year)) return { ok: false, error: "Invalid month." };
    try {
        const bucket = await db.fundBucket.findUnique({ where: { id: bucketId } });
        if (!bucket) return { ok: false, error: "Bucket not found." };
        const { from, to } = bucketWindow(bucket.period, year, month, businessNow().date);
        const months = monthsInWindow(from, to);
        const [spent, transfers] = await Promise.all([
            bucket.categories.length > 0 && from <= to
                ? db.transaction.findMany({
                    where: { type: "EXPENSE", category: { in: bucket.categories }, date: { gte: dayStart(from), lte: dayEnd(to) } },
                    orderBy: { date: "desc" },
                    select: { id: true, date: true, category: true, description: true, amount: true },
                })
                : [],
            months.length === 0
                ? []
                : db.fundTransfer.findMany({ where: { bucketId, OR: months }, orderBy: [{ year: "desc" }, { month: "desc" }] }),
        ]);
        return {
            ok: true,
            from,
            to,
            spent: spent.map((t) => ({ ...t, date: t.date.toISOString() })),
            moved: transfers.map((t) => ({ month: t.month, year: t.year, amount: t.amount, updatedAt: t.updatedAt.toISOString() })),
        };
    } catch (error) {
        console.error("Failed to load bucket transactions:", error);
        return { ok: false, error: "Could not load transactions." };
    }
}

const BucketSchema = z.object({
    id: z.string().optional(),
    name: z.string().trim().min(1).max(60),
    percent: z.coerce.number(),
    kind: z.enum(["SPEND", "SAVE"]),
    categories: z.array(z.string().trim().min(1).max(60)).max(50),
    // "1m" (selected month), "<n>d" up to ~10 years, "<n>m" up to 10 years, or "since:YYYY-MM-DD"
    period: z
        .string()
        .refine(
            (v) => /^(\d{1,4}d|\d{1,3}m)$/.test(v) || parseSinceDate(v) !== null,
            "Pick a valid period"
        )
        .optional()
        .default(DEFAULT_BUCKET_PERIOD),
});

export async function saveFundBuckets(input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
    if (!(await isAdminUser())) return { ok: false, error: "Only admins can change the fund split." };
    const parsed = z.array(BucketSchema).max(20).safeParse(input);
    if (!parsed.success) return { ok: false, error: "Some bucket details are invalid." };
    const buckets = parsed.data.map((b) => ({ ...b, categories: [...new Set(b.categories)] }));
    const problem = validateBuckets(buckets);
    if (problem) return { ok: false, error: problem };

    try {
        await db.$transaction(async (tx) => {
            const keepIds = buckets.map((b) => b.id).filter((id): id is string => !!id);
            // Removing a bucket also removes its transfer history (cascade)
            await tx.fundBucket.deleteMany({ where: { id: { notIn: keepIds } } });
            for (const [position, b] of buckets.entries()) {
                const data = { name: b.name, percent: b.percent, kind: b.kind, categories: b.categories, period: normalizeBucketPeriod(b.period), position };
                if (b.id) await tx.fundBucket.update({ where: { id: b.id }, data });
                else await tx.fundBucket.create({ data });
            }
        });
    } catch (error) {
        console.error("Failed to save fund buckets:", error);
        return { ok: false, error: "Could not save the fund split." };
    }
    revalidatePath("/transactions");
    return { ok: true };
}

/** Records how much was moved into a SAVE bucket's account for a month. amount null clears it. */
export async function setFundTransfer(bucketId: string, month: number, year: number, amount: number | null): Promise<{ ok: true } | { ok: false; error: string }> {
    if (!(await isAdminUser())) return { ok: false, error: "Only admins can record transfers." };
    if (!Number.isInteger(month) || month < 0 || month > 11 || !Number.isInteger(year)) return { ok: false, error: "Invalid month." };
    if (amount !== null && (!Number.isFinite(amount) || amount < 0)) return { ok: false, error: "Enter a valid amount." };

    try {
        const where = { bucketId_month_year: { bucketId, month, year } };
        if (amount === null || amount === 0) await db.fundTransfer.deleteMany({ where: { bucketId, month, year } });
        else await db.fundTransfer.upsert({ where, create: { bucketId, month, year, amount }, update: { amount } });
    } catch (error) {
        console.error("Failed to record fund transfer:", error);
        return { ok: false, error: "Could not save the transfer." };
    }
    revalidatePath("/transactions");
    return { ok: true };
}
