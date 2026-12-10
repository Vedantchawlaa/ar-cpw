// Investments portal: pure helpers shared by the server actions, the page and the tests.
// An investment is one holding (a SIP, an FD, a plot of land, the family jewellery...).
// Its entries record money going in or coming out: monthly payments ticked on the
// checklist, and custom lines such as "Bought gold chain" or "Sold plot".

export const INVESTMENT_CATEGORIES = {
    JEWELLERY: { label: "Jewellery & Gold", short: "Jewellery" },
    LAND: { label: "Land & Property", short: "Land" },
    SIP: { label: "SIP & Mutual Funds", short: "SIP" },
    FD: { label: "Fixed Deposits", short: "FD" },
    RD: { label: "Recurring Deposits", short: "RD" },
    STOCKS: { label: "Shares", short: "Shares" },
    INSURANCE: { label: "Insurance & LIC", short: "Insurance" },
    RETIREMENT: { label: "PPF, PF & NPS", short: "PPF/NPS" },
    CHIT: { label: "Chit Fund & Committee", short: "Chit" },
    OTHER: { label: "Other", short: "Other" },
} as const;

export type InvestmentCategory = keyof typeof INVESTMENT_CATEGORIES;
export const CATEGORY_KEYS = Object.keys(INVESTMENT_CATEGORIES) as InvestmentCategory[];

export const ENTRY_KINDS = {
    PAYMENT: { label: "Instalment paid", direction: "in" },
    BUY: { label: "Bought", direction: "in" },
    SELL: { label: "Sold", direction: "out" },
    INCOME: { label: "Interest / return received", direction: "out" },
} as const;

export type EntryKind = keyof typeof ENTRY_KINDS;
export const ENTRY_KIND_KEYS = Object.keys(ENTRY_KINDS) as EntryKind[];

// How often a recurring investment is paid, in months
export const INTERVALS: { months: number; label: string }[] = [
    { months: 1, label: "Every month" },
    { months: 3, label: "Every 3 months" },
    { months: 6, label: "Every 6 months" },
    { months: 12, label: "Every year" },
];

export interface InvestmentEntryData {
    id: string;
    kind: EntryKind;
    date: string; // ISO
    amount: number;
    title: string;
    quantity: number | null;
    unit: string;
    note: string;
    periodYear: number | null; // set on checklist payments: which month the instalment is for
    periodMonth: number | null; // 0-11
}

export interface InvestmentData {
    id: string;
    name: string;
    category: InvestmentCategory;
    recurring: boolean;
    instalment: number | null;
    intervalMonths: number;
    dueDay: number | null;
    startDate: string; // ISO; first instalment month for recurring investments
    endDate: string | null; // last instalment month, if it ends
    targetAmount: number | null; // goal or maturity amount
    metal: Metal | null; // jewellery: valued at live rates
    purity: number | null; // fine share, e.g. 0.916 for 22K
    weightGrams: number | null; // if null, grams come from Bought/Sold entries
    currentValue: number | null;
    valuedAt: string | null;
    interestRate: number | null;
    maturityDate: string | null;
    reference: string;
    notes: string;
    closed: boolean;
    createdAt: string;
    entries: InvestmentEntryData[];
}

const monthIndex = (year: number, month: number) => year * 12 + month;

/** Is an instalment due for this recurring investment in the given month (0-11)? */
export function isDueInMonth(
    inv: Pick<InvestmentData, "recurring" | "intervalMonths" | "startDate" | "endDate">,
    year: number,
    month: number,
): boolean {
    if (!inv.recurring) return false;
    const start = new Date(inv.startDate);
    const startIdx = monthIndex(start.getFullYear(), start.getMonth());
    const idx = monthIndex(year, month);
    if (idx < startIdx) return false;
    if (inv.endDate) {
        const end = new Date(inv.endDate);
        if (idx > monthIndex(end.getFullYear(), end.getMonth())) return false;
    }
    const every = Math.max(1, inv.intervalMonths || 1);
    return (idx - startIdx) % every === 0;
}

/** The checklist payment recorded for a month, if any */
export function paymentFor(inv: Pick<InvestmentData, "entries">, year: number, month: number) {
    return inv.entries.find(e => e.kind === "PAYMENT" && e.periodYear === year && e.periodMonth === month) ?? null;
}

export type DueStatus = "paid" | "due" | "overdue" | "upcoming";

/** Status of one month's instalment, judged against "today" */
export function dueStatus(
    inv: Pick<InvestmentData, "entries" | "dueDay">,
    year: number,
    month: number,
    today: Date = new Date(),
): DueStatus {
    if (paymentFor(inv, year, month)) return "paid";
    const idx = monthIndex(year, month);
    const nowIdx = monthIndex(today.getFullYear(), today.getMonth());
    if (idx < nowIdx) return "overdue";
    if (idx > nowIdx) return "upcoming";
    if (inv.dueDay && today.getDate() > inv.dueDay) return "overdue";
    return "due";
}

/** Months (0-11) an instalment falls due in the given year */
export function dueMonthsInYear(inv: Pick<InvestmentData, "recurring" | "intervalMonths" | "startDate" | "endDate">, year: number) {
    return Array.from({ length: 12 }, (_, m) => m).filter(m => isDueInMonth(inv, year, m));
}

/** Whole months from the first instalment month to the last, counting both (the tenure) */
export function tenureMonths(startIso: string, endIso: string | null): number | null {
    if (!endIso) return null;
    const s = new Date(startIso);
    const e = new Date(endIso);
    return monthIndex(e.getFullYear(), e.getMonth()) - monthIndex(s.getFullYear(), s.getMonth()) + 1;
}

/** Last instalment month for a tenure, as an ISO date on the 1st */
export function endFromTenure(startIso: string, months: number): string {
    const s = new Date(startIso);
    return new Date(s.getFullYear(), s.getMonth() + months - 1, 1).toISOString();
}

/** Instalments over the whole plan, and which number this month's is (1-based), if it is due */
export function instalmentProgress(
    inv: Pick<InvestmentData, "recurring" | "intervalMonths" | "startDate" | "endDate">,
    year: number,
    month: number,
) {
    const months = tenureMonths(inv.startDate, inv.endDate);
    const every = Math.max(1, inv.intervalMonths || 1);
    const total = months === null ? null : Math.ceil(months / every);
    if (!isDueInMonth(inv, year, month)) return { number: null, total };
    const s = new Date(inv.startDate);
    const number = (monthIndex(year, month) - monthIndex(s.getFullYear(), s.getMonth())) / every + 1;
    return { number, total };
}

// ---- Live metal prices (jewellery) ----

export type Metal = "GOLD" | "SILVER";
export const METALS: Record<Metal, { label: string; purities: { value: number; label: string }[] }> = {
    GOLD: {
        label: "Gold",
        purities: [
            { value: 0.999, label: "24K (999)" },
            { value: 0.916, label: "22K (916)" },
            { value: 0.75, label: "18K (750)" },
            { value: 0.585, label: "14K (585)" },
        ],
    },
    SILVER: {
        label: "Silver",
        purities: [
            { value: 0.999, label: "Fine (999)" },
            { value: 0.925, label: "Sterling (925)" },
            { value: 0.8, label: "800" },
        ],
    },
};

/** Rupees per gram of pure (100%) metal, Indian market: international spot x USD/INR, plus import duty and GST */
export interface MetalRates {
    gold: number;
    silver: number;
    usdInr: number;
    updatedAt: string; // ISO, when the spot price was last updated
}

// India's customs duty on gold and silver (6% since July 2024) and 3% GST. Update here if the budget changes them.
export const INDIA_IMPORT_DUTY = 0.06;
export const INDIA_GST = 0.03;
export const TROY_OUNCE_GRAMS = 31.1034768;

export function inrPerPureGram(usdPerOunce: number, usdInr: number) {
    return (usdPerOunce * usdInr / TROY_OUNCE_GRAMS) * (1 + INDIA_IMPORT_DUTY) * (1 + INDIA_GST);
}

const GRAM_UNIT = /^\s*(g|gm|gms|gram|grams|gr)\.?\s*$/i;

/** Grams held: the weight entered, or grams bought minus grams sold in the entries */
export function gramsHeld(inv: Pick<InvestmentData, "weightGrams" | "entries">): number | null {
    if (inv.weightGrams !== null && inv.weightGrams !== undefined) return inv.weightGrams;
    let grams = 0;
    let found = false;
    for (const e of inv.entries) {
        if (e.quantity === null || e.quantity === undefined || !GRAM_UNIT.test(e.unit ?? "")) continue;
        if (e.kind === "BUY") { grams += e.quantity; found = true; }
        else if (e.kind === "SELL") { grams -= e.quantity; found = true; }
    }
    return found ? Math.max(0, grams) : null;
}

/** What metal jewellery is worth at today's rate, or null if metal or weight is not known */
export function liveWorth(inv: Pick<InvestmentData, "metal" | "purity" | "weightGrams" | "entries" | "closed">, rates: MetalRates | null): number | null {
    if (!rates || !inv.metal || inv.closed) return null;
    const grams = gramsHeld(inv);
    if (grams === null) return null;
    const purity = inv.purity ?? METALS[inv.metal].purities[0].value;
    return grams * purity * (inv.metal === "GOLD" ? rates.gold : rates.silver);
}

export interface InvestmentSummary {
    invested: number; // instalments + purchases
    sold: number; // money back from sales
    income: number; // interest, dividends, rent
    netInvested: number; // invested - sold
    currentValue: number | null; // what it is worth now, if entered
    gain: number | null; // currentValue + sold + income - invested
}

export function summarise(inv: Pick<InvestmentData, "entries" | "currentValue">, live: number | null = null): InvestmentSummary {
    let invested = 0;
    let sold = 0;
    let income = 0;
    for (const e of inv.entries) {
        if (e.kind === "PAYMENT" || e.kind === "BUY") invested += e.amount;
        else if (e.kind === "SELL") sold += e.amount;
        else if (e.kind === "INCOME") income += e.amount;
    }
    const currentValue = live ?? inv.currentValue ?? null;
    return {
        invested,
        sold,
        income,
        netInvested: invested - sold,
        currentValue,
        gain: currentValue === null ? null : currentValue + sold + income - invested,
    };
}

/** Totals across several investments. Value falls back to net invested where no value is entered. */
export function summariseAll<T extends Pick<InvestmentData, "entries" | "currentValue">>(list: T[], liveFor: (inv: T) => number | null = () => null) {
    const total = { invested: 0, sold: 0, income: 0, netInvested: 0, value: 0 };
    for (const inv of list) {
        const s = summarise(inv, liveFor(inv));
        total.invested += s.invested;
        total.sold += s.sold;
        total.income += s.income;
        total.netInvested += s.netInvested;
        total.value += s.currentValue ?? Math.max(0, s.netInvested);
    }
    return total;
}

export function formatINR(n: number) {
    return "₹" + Math.round(n).toLocaleString("en-IN");
}
