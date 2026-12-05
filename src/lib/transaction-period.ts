// Period filter for the Transactions pages. Pure: no DB or framework imports, so it is unit-tested
// and shared by the server pages (to build the date filter) and the filter control (to step windows).
//
// URL forms (all kept backwards compatible):
//   range=month&month=<0-11>&year=<yyyy>     one calendar month (default; enables the balance widgets)
//   range=custom&from=<date>&to=<date>[&span=<n><d|w|m>]
//                                            any window; `span` says how far the arrows step
//   range=all                                everything
//   range=24h|48h|7d|14d|1mo                 old rolling presets, still understood
// Dates are YYYY-MM-DD.

export type SpanUnit = "d" | "w" | "m";
export interface Span { n: number; unit: SpanUnit }
export interface Window { from: string; to: string; span: string | null }

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// ── date-key arithmetic (UTC based, so no time zone surprises) ──────────
const toDate = (key: string) => new Date(`${key}T00:00:00Z`);
const toKey = (d: Date) => d.toISOString().slice(0, 10);
export const isDateKey = (s: unknown): s is string => typeof s === "string" && DATE_RE.test(s) && toKey(toDate(s)) === s;
export function addDays(key: string, days: number) {
    const d = toDate(key);
    d.setUTCDate(d.getUTCDate() + days);
    return toKey(d);
}
const firstOfMonth = (key: string, monthDelta = 0) => {
    const d = toDate(key);
    return toKey(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + monthDelta, 1)));
};
const lastOfMonth = (key: string, monthDelta = 0) => {
    const d = toDate(key);
    return toKey(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + monthDelta + 1, 0)));
};
const daysBetween = (from: string, to: string) => Math.round((toDate(to).getTime() - toDate(from).getTime()) / 86400000);

export function parseSpan(value: string | null | undefined): Span | null {
    const m = value?.match(/^(\d{1,4})([dwm])$/);
    if (!m) return null;
    const n = Number(m[1]);
    return n >= 1 && n <= 3660 ? { n, unit: m[2] as SpanUnit } : null;
}
export const spanKey = (s: Span) => `${s.n}${s.unit}`;

/**
 * The window of `span` that ends with `today`. Day/week spans end on today;
 * month spans are whole calendar months ending with this month (3m in Nov = Sep 1 - Nov 30).
 */
export function windowEndingToday(span: Span, today: string): Window {
    if (span.unit === "m") return { from: firstOfMonth(today, -(span.n - 1)), to: lastOfMonth(today), span: spanKey(span) };
    const days = span.unit === "w" ? span.n * 7 : span.n;
    return { from: addDays(today, -(days - 1)), to: today, span: spanKey(span) };
}

/** Indian financial year (1 Apr - 31 Mar) containing `today`. */
export function financialYear(today: string): Window {
    const d = toDate(today);
    const startYear = d.getUTCMonth() >= 3 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
    return { from: `${startYear}-04-01`, to: `${startYear + 1}-03-31`, span: "12m" };
}

export function calendarYear(today: string): Window {
    const y = today.slice(0, 4);
    return { from: `${y}-01-01`, to: `${y}-12-31`, span: "12m" };
}

/** The previous (-1) or next (+1) window of the same length. */
export function shiftWindow(w: Window, dir: -1 | 1): Window {
    const span = parseSpan(w.span);
    if (span?.unit === "m" && w.from === firstOfMonth(w.from)) {
        const from = firstOfMonth(w.from, dir * span.n);
        return { from, to: lastOfMonth(from, span.n - 1), span: w.span };
    }
    // Day/week spans, or a hand-picked range: move by its own length
    const length = span && span.unit !== "m" ? (span.unit === "w" ? span.n * 7 : span.n) : daysBetween(w.from, w.to) + 1;
    return { from: addDays(w.from, dir * length), to: addDays(w.to, dir * length), span: w.span };
}

// ── reading the URL ─────────────────────────────────────────────────────
type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export type Period =
    | { kind: "month"; month: number; year: number; from: string; to: string }
    | { kind: "window"; from: string; to: string; span: string | null }
    | { kind: "all" };

/** What the URL asks for, with `today` (YYYY-MM-DD) filling the defaults. */
export function readPeriod(params: Params, today: string): Period {
    const range = one(params.range) || "month";
    if (range === "all") return { kind: "all" };

    const legacy: Record<string, Span> = { "24h": { n: 2, unit: "d" }, "48h": { n: 3, unit: "d" }, "7d": { n: 7, unit: "d" }, "14d": { n: 14, unit: "d" }, "1mo": { n: 30, unit: "d" } };
    if (legacy[range]) return { kind: "window", ...windowEndingToday(legacy[range], today) };

    if (range === "custom") {
        const from = one(params.from), to = one(params.to);
        if (isDateKey(from) || isDateKey(to)) {
            const f = isDateKey(from) ? from : (to as string);
            const t = isDateKey(to) ? to : today;
            const [a, b] = f <= t ? [f, t] : [t, f];
            return { kind: "window", from: a, to: b, span: parseSpan(one(params.span)) ? one(params.span)! : null };
        }
    }

    const m = Number(one(params.month)), y = Number(one(params.year));
    const month = Number.isInteger(m) && m >= 0 && m <= 11 && one(params.month) !== undefined ? m : Number(today.slice(5, 7)) - 1;
    const year = Number.isInteger(y) && y >= 1900 && y <= 3000 ? y : Number(today.slice(0, 4));
    const from = `${year}-${String(month + 1).padStart(2, "0")}-01`;
    return { kind: "month", month, year, from, to: lastOfMonth(from) };
}

/** Prisma `date` filter for the period (local start of `from` to local end of `to`, like the month view always did). */
export function periodDateFilter(p: Period): { gte?: Date; lte?: Date } {
    if (p.kind === "all") return {};
    const [fy, fm, fd] = p.from.split("-").map(Number);
    const [ty, tm, td] = p.to.split("-").map(Number);
    return { gte: new Date(fy, fm - 1, fd, 0, 0, 0, 0), lte: new Date(ty, tm - 1, td, 23, 59, 59, 999) };
}

/** "November 2026", "Sep - Nov 2026", "FY 2026-27", "1 Nov - 15 Nov 2026", "All Time". */
export function periodLabel(p: Period, today?: string): string {
    if (p.kind === "all") return "All Time";
    if (p.kind === "month") return `${MONTHS_LONG[p.month]} ${p.year}`;
    const { from, to } = p;
    const [fy, fm, fd] = from.split("-").map(Number);
    const [ty, tm, td] = to.split("-").map(Number);
    const wholeMonths = from === firstOfMonth(from) && to === lastOfMonth(to);
    if (wholeMonths) {
        if (fm === 4 && tm === 3 && ty === fy + 1) return `FY ${fy}-${String(ty).slice(2)}`;
        if (fm === 1 && tm === 12 && fy === ty) return String(fy);
        if (fy === ty && fm === tm) return `${MONTHS_LONG[fm - 1]} ${fy}`;
        return fy === ty ? `${MONTHS_SHORT[fm - 1]} - ${MONTHS_SHORT[tm - 1]} ${ty}` : `${MONTHS_SHORT[fm - 1]} ${fy} - ${MONTHS_SHORT[tm - 1]} ${ty}`;
    }
    if (from === to) return `${from === today ? "Today, " : ""}${fd} ${MONTHS_SHORT[fm - 1]} ${fy}`;
    const left = fy === ty ? `${fd} ${MONTHS_SHORT[fm - 1]}` : `${fd} ${MONTHS_SHORT[fm - 1]} ${fy}`;
    return `${left} - ${td} ${MONTHS_SHORT[tm - 1]} ${ty}`;
}

/** Number of days in the period (inclusive), or null for all time. */
export function periodDays(p: Period): number | null {
    return p.kind === "all" ? null : daysBetween(p.from, p.to) + 1;
}

// ── fund allocation: each bucket can look at its own period ─────────────
/** Bucket periods: "1m" = selected month, "<n>d" = last n days, "<n>m" = last n months, "since:YYYY-MM-DD" = from date to today. */
export const DEFAULT_BUCKET_PERIOD = "1m";

export function parseSinceDate(value: string | null | undefined): string | null {
    if (typeof value !== "string" || !value.startsWith("since:")) return null;
    const key = value.slice("since:".length);
    return isDateKey(key) ? key : null;
}

export function normalizeBucketPeriod(value: string | null | undefined): string {
    const since = parseSinceDate(value);
    if (since) return `since:${since}`;
    const span = parseSpan(value);
    return span && span.unit !== "w" ? spanKey(span) : DEFAULT_BUCKET_PERIOD;
}

/**
 * The dates a bucket covers when viewing `month` (0-11) of `year`. Month periods are whole
 * calendar months ending with the selected month. Day and "since:YYYY-MM-DD" periods end on the
 * selected month's last day, or today while that month is still running.
 */
export function bucketWindow(period: string, year: number, month: number, today: string): { from: string; to: string } {
    const normalized = normalizeBucketPeriod(period);
    const monthStart = `${year}-${String(month + 1).padStart(2, "0")}-01`;
    const monthEnd = lastOfMonth(monthStart);
    const since = parseSinceDate(normalized);
    if (since) {
        const to = today >= monthStart && today < monthEnd ? today : monthEnd;
        return { from: since, to };
    }
    const span = parseSpan(normalized)!;
    const anchor = span.unit === "m" ? monthEnd : today >= monthStart && today < monthEnd ? today : monthEnd;
    const w = windowEndingToday(span, anchor);
    return { from: w.from, to: w.to };
}

/** Every calendar month (month 0-11) the window touches, oldest first. */
export function monthsInWindow(from: string, to: string): { month: number; year: number }[] {
    const out: { month: number; year: number }[] = [];
    let y = Number(from.slice(0, 4)), m = Number(from.slice(5, 7)) - 1;
    const endY = Number(to.slice(0, 4)), endM = Number(to.slice(5, 7)) - 1;
    while (y < endY || (y === endY && m <= endM)) {
        out.push({ month: m, year: y });
        if (++m === 12) { m = 0; y++; }
    }
    return out;
}

/** "This month", "Last 90 days", "Last 3 months", "From 15 Nov 2026". */
export function bucketPeriodLabel(period: string): string {
    const key = normalizeBucketPeriod(period);
    if (key === DEFAULT_BUCKET_PERIOD) return "This month";
    const since = parseSinceDate(key);
    if (since) {
        const [y, m, d] = since.split("-").map(Number);
        return `From ${d} ${MONTHS_SHORT[m - 1]} ${y}`;
    }
    const span = parseSpan(key)!;
    return `Last ${span.n} ${span.unit === "d" ? (span.n === 1 ? "day" : "days") : span.n === 1 ? "month" : "months"}`;
}
