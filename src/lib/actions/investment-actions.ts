"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/auth";
import db from "@/lib/db";
import type { Investment, InvestmentEntry } from "@prisma/client";
import {
    CATEGORY_KEYS,
    ENTRY_KIND_KEYS,
    type EntryKind,
    type InvestmentCategory,
    type InvestmentData,
    type InvestmentEntryData,
    type Metal,
    type MetalRates,
    inrPerPureGram,
} from "@/lib/investments";

// Investments are the owners' own money: admin only, same rule as the other financial pages.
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

type Result<T = undefined> = { success: true; data: T } | { success: false; error: string };
const UNAUTHORIZED = { success: false as const, error: "Only admins can manage investments." };
const PATH = "/investments";

const iso = (d: Date | null) => (d ? d.toISOString() : null);

function entryToData(e: InvestmentEntry): InvestmentEntryData {
    return {
        id: e.id,
        kind: e.kind as EntryKind,
        date: e.date.toISOString(),
        amount: e.amount,
        title: e.title ?? "",
        quantity: e.quantity,
        unit: e.unit ?? "",
        note: e.note ?? "",
        periodYear: e.periodYear,
        periodMonth: e.periodMonth,
    };
}

function toData(inv: Investment & { entries: InvestmentEntry[] }): InvestmentData {
    return {
        id: inv.id,
        name: inv.name,
        category: (CATEGORY_KEYS as string[]).includes(inv.category) ? (inv.category as InvestmentCategory) : "OTHER",
        recurring: inv.recurring,
        instalment: inv.instalment,
        intervalMonths: inv.intervalMonths,
        dueDay: inv.dueDay,
        startDate: inv.startDate.toISOString(),
        endDate: iso(inv.endDate),
        targetAmount: inv.targetAmount,
        metal: inv.metal === "GOLD" || inv.metal === "SILVER" ? inv.metal : null,
        purity: inv.purity,
        weightGrams: inv.weightGrams,
        currentValue: inv.currentValue,
        valuedAt: iso(inv.valuedAt),
        interestRate: inv.interestRate,
        maturityDate: iso(inv.maturityDate),
        reference: inv.reference ?? "",
        notes: inv.notes ?? "",
        closed: inv.closed,
        createdAt: inv.createdAt.toISOString(),
        entries: inv.entries.map(entryToData).sort((a, b) => b.date.localeCompare(a.date)),
    };
}

async function loadOne(id: string) {
    const inv = await db.investment.findUnique({ where: { id }, include: { entries: true } });
    return inv ? toData(inv) : null;
}

export type InvestmentsLoad = { ok: true; investments: InvestmentData[] } | { ok: false; error: string };

export async function getInvestments(): Promise<InvestmentsLoad | null> {
    if (!(await isAdminUser())) return null;
    try {
        const rows = await db.investment.findMany({ include: { entries: true }, orderBy: { createdAt: "asc" } });
        return { ok: true, investments: rows.map(toData) };
    } catch (error) {
        console.error("Failed to load investments:", error);
        return { ok: false, error: "Investments need a database update. Run prisma/sql/2026-12-10-investments.sql on the database." };
    }
}

const money = z.number().finite().min(0).max(1e12);
const optionalDate = z.string().datetime().nullable();

const InvestmentSchema = z.object({
    id: z.string().optional(),
    name: z.string().trim().min(1, "Give it a name").max(200),
    category: z.enum(CATEGORY_KEYS as [InvestmentCategory, ...InvestmentCategory[]]),
    recurring: z.boolean(),
    instalment: money.nullable(),
    intervalMonths: z.number().int().refine(n => [1, 3, 6, 12].includes(n)),
    dueDay: z.number().int().min(1).max(31).nullable(),
    startDate: z.string().datetime(),
    endDate: optionalDate,
    targetAmount: money.nullable(),
    metal: z.enum(["GOLD", "SILVER"]).nullable().default(null),
    purity: z.number().finite().gt(0).max(1).nullable().default(null),
    weightGrams: z.number().finite().min(0).max(1e7).nullable().default(null),
    currentValue: money.nullable(),
    interestRate: z.number().finite().min(0).max(100).nullable(),
    maturityDate: optionalDate,
    reference: z.string().trim().max(200).default(""),
    notes: z.string().max(10000).default(""),
    closed: z.boolean().default(false),
}).refine(v => !v.recurring || (v.instalment ?? 0) > 0, { message: "Enter the instalment amount", path: ["instalment"] });

export type InvestmentInput = z.input<typeof InvestmentSchema>;

export async function saveInvestment(input: InvestmentInput): Promise<Result<InvestmentData>> {
    if (!(await isAdminUser())) return UNAUTHORIZED;
    const parsed = InvestmentSchema.safeParse(input);
    if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message || "Check the details." };
    const v = parsed.data;
    try {
        const existing = v.id ? await db.investment.findUnique({ where: { id: v.id }, select: { currentValue: true, valuedAt: true } }) : null;
        if (v.id && !existing) return { success: false, error: "That investment no longer exists." };
        const valueChanged = v.currentValue !== (existing?.currentValue ?? null);
        const data = {
            name: v.name,
            category: v.category,
            recurring: v.recurring,
            instalment: v.recurring ? v.instalment : null,
            intervalMonths: v.intervalMonths,
            dueDay: v.recurring ? v.dueDay : null,
            startDate: new Date(v.startDate),
            endDate: v.endDate ? new Date(v.endDate) : null,
            targetAmount: v.targetAmount,
            metal: v.metal as Metal | null,
            purity: v.metal ? v.purity : null,
            weightGrams: v.metal ? v.weightGrams : null,
            currentValue: v.currentValue,
            valuedAt: v.currentValue === null ? null : valueChanged ? new Date() : existing?.valuedAt ?? new Date(),
            interestRate: v.interestRate,
            maturityDate: v.maturityDate ? new Date(v.maturityDate) : null,
            reference: v.reference || null,
            notes: v.notes || null,
            closed: v.closed,
        };
        const saved = v.id
            ? await db.investment.update({ where: { id: v.id }, data, include: { entries: true } })
            : await db.investment.create({ data, include: { entries: true } });
        revalidatePath(PATH);
        return { success: true, data: toData(saved) };
    } catch (error) {
        console.error("Failed to save investment:", error);
        return { success: false, error: "Could not save the investment." };
    }
}

export async function deleteInvestment(id: string): Promise<Result> {
    if (!(await isAdminUser())) return UNAUTHORIZED;
    try {
        await db.investment.delete({ where: { id } });
        revalidatePath(PATH);
        return { success: true, data: undefined };
    } catch (error) {
        console.error("Failed to delete investment:", error);
        return { success: false, error: "Could not delete the investment." };
    }
}

/** Tick or untick a month on the checklist. Ticking records a payment of the instalment amount. */
export async function setInstalmentPaid(investmentId: string, year: number, month: number, paid: boolean): Promise<Result<InvestmentData>> {
    if (!(await isAdminUser())) return UNAUTHORIZED;
    if (!Number.isInteger(year) || !Number.isInteger(month) || month < 0 || month > 11) return { success: false, error: "Invalid month." };
    try {
        const inv = await db.investment.findUnique({ where: { id: investmentId } });
        if (!inv) return { success: false, error: "That investment no longer exists." };
        if (paid) {
            const now = new Date();
            const isThisMonth = now.getFullYear() === year && now.getMonth() === month;
            const lastDay = new Date(year, month + 1, 0).getDate();
            const date = isThisMonth ? now : new Date(year, month, Math.min(inv.dueDay ?? 1, lastDay));
            await db.investmentEntry.upsert({
                where: { investmentId_periodYear_periodMonth: { investmentId, periodYear: year, periodMonth: month } },
                create: { investmentId, kind: "PAYMENT", date, amount: inv.instalment ?? 0, periodYear: year, periodMonth: month },
                update: {},
            });
        } else {
            await db.investmentEntry.deleteMany({ where: { investmentId, periodYear: year, periodMonth: month, kind: "PAYMENT" } });
        }
        revalidatePath(PATH);
        const data = await loadOne(investmentId);
        return data ? { success: true, data } : { success: false, error: "That investment no longer exists." };
    } catch (error) {
        console.error("Failed to update instalment:", error);
        return { success: false, error: "Could not update the checklist." };
    }
}

const EntrySchema = z.object({
    id: z.string().optional(),
    investmentId: z.string().min(1),
    kind: z.enum(ENTRY_KIND_KEYS as [EntryKind, ...EntryKind[]]),
    date: z.string().datetime(),
    amount: money,
    title: z.string().trim().max(200).default(""),
    quantity: z.number().finite().min(0).nullable(),
    unit: z.string().trim().max(30).default(""),
    note: z.string().max(5000).default(""),
});

export type InvestmentEntryInput = z.input<typeof EntrySchema>;

/** Add or edit a custom line: bought, sold, interest received, or a payment outside the checklist. */
export async function saveInvestmentEntry(input: InvestmentEntryInput): Promise<Result<InvestmentData>> {
    if (!(await isAdminUser())) return UNAUTHORIZED;
    const parsed = EntrySchema.safeParse(input);
    if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message || "Check the details." };
    const v = parsed.data;
    try {
        const data = {
            kind: v.kind,
            date: new Date(v.date),
            amount: v.amount,
            title: v.title || null,
            quantity: v.quantity,
            unit: v.unit || null,
            note: v.note || null,
        };
        if (v.id) {
            const existing = await db.investmentEntry.findUnique({ where: { id: v.id } });
            if (!existing || existing.investmentId !== v.investmentId) return { success: false, error: "That entry no longer exists." };
            // A checklist payment changed to another kind stops counting as that month's instalment
            const keepPeriod = v.kind === "PAYMENT";
            await db.investmentEntry.update({
                where: { id: v.id },
                data: { ...data, ...(keepPeriod ? {} : { periodYear: null, periodMonth: null }) },
            });
        } else {
            await db.investmentEntry.create({ data: { ...data, investmentId: v.investmentId } });
        }
        revalidatePath(PATH);
        const inv = await loadOne(v.investmentId);
        return inv ? { success: true, data: inv } : { success: false, error: "That investment no longer exists." };
    } catch (error) {
        console.error("Failed to save investment entry:", error);
        return { success: false, error: "Could not save the entry." };
    }
}

export async function deleteInvestmentEntry(id: string): Promise<Result<InvestmentData>> {
    if (!(await isAdminUser())) return UNAUTHORIZED;
    try {
        const entry = await db.investmentEntry.delete({ where: { id } });
        revalidatePath(PATH);
        const inv = await loadOne(entry.investmentId);
        return inv ? { success: true, data: inv } : { success: false, error: "That investment no longer exists." };
    } catch (error) {
        console.error("Failed to delete investment entry:", error);
        return { success: false, error: "Could not delete the entry." };
    }
}

// ---- Live metal rates ----
// gold-api.com gives international spot in USD per troy ounce; exchangerate-api.com gives USD to INR.
// Both are free and need no key. Kept for 10 minutes so the page stays quick.
let ratesCache: { at: number; rates: MetalRates } | null = null;
const RATES_TTL_MS = 10 * 60 * 1000;

async function fetchJson(url: string) {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`${url} answered ${res.status}`);
    return res.json();
}

export async function getMetalRates(): Promise<MetalRates | null> {
    if (!(await isAdminUser())) return null;
    if (ratesCache && Date.now() - ratesCache.at < RATES_TTL_MS) return ratesCache.rates;
    try {
        const [gold, silver, fx] = await Promise.all([
            fetchJson("https://api.gold-api.com/price/XAU"),
            fetchJson("https://api.gold-api.com/price/XAG"),
            fetchJson("https://open.er-api.com/v6/latest/USD"),
        ]);
        const usdInr = Number(fx?.rates?.INR);
        const goldUsd = Number(gold?.price);
        const silverUsd = Number(silver?.price);
        if (![usdInr, goldUsd, silverUsd].every(n => Number.isFinite(n) && n > 0)) throw new Error("Unexpected price data");
        const rates: MetalRates = {
            gold: inrPerPureGram(goldUsd, usdInr),
            silver: inrPerPureGram(silverUsd, usdInr),
            usdInr,
            updatedAt: typeof gold?.updatedAt === "string" ? gold.updatedAt : new Date().toISOString(),
        };
        ratesCache = { at: Date.now(), rates };
        return rates;
    } catch (error) {
        console.error("Failed to load metal rates:", error);
        return ratesCache?.rates ?? null; // an older rate beats none
    }
}
