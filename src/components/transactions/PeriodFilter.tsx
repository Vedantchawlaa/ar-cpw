'use client';

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { CalendarRange, Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";
import { businessNow } from "@/lib/staff-attendance";
import {
    calendarYear,
    financialYear,
    isDateKey,
    periodDays,
    periodLabel,
    readPeriod,
    shiftWindow,
    windowEndingToday,
    type SpanUnit,
    type Window,
} from "@/lib/transaction-period";

type Choice = { label: string; window: () => Window } | { label: string; month: true } | { label: string; all: true };

const GROUPS: { title: string; choices: (today: string) => Choice[] }[] = [
    {
        title: "Days",
        choices: (t) => [
            { label: "Today", window: () => windowEndingToday({ n: 1, unit: "d" }, t) },
            { label: "Last 7 days", window: () => windowEndingToday({ n: 7, unit: "d" }, t) },
            { label: "Last 15 days", window: () => windowEndingToday({ n: 15, unit: "d" }, t) },
            { label: "Last 30 days", window: () => windowEndingToday({ n: 30, unit: "d" }, t) },
        ],
    },
    {
        title: "Months",
        choices: (t) => [
            { label: "This month", month: true },
            { label: "Last 3 months", window: () => windowEndingToday({ n: 3, unit: "m" }, t) },
            { label: "Last 6 months", window: () => windowEndingToday({ n: 6, unit: "m" }, t) },
            { label: "Last 12 months", window: () => windowEndingToday({ n: 12, unit: "m" }, t) },
        ],
    },
    {
        title: "Year",
        choices: (t) => [
            { label: "Financial year (Apr-Mar)", window: () => financialYear(t) },
            { label: "Calendar year", window: () => calendarYear(t) },
            { label: "All time", all: true },
        ],
    },
];

const UNIT_LABEL: Record<SpanUnit, string> = { d: "days", w: "weeks", m: "months" };

/**
 * Pick how much to see at a time (a day up to a year, any "last N days/weeks/months",
 * or a date range), then step back and forward with the arrows by that same length.
 */
export function PeriodFilter() {
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const today = businessNow().date;
    const period = useMemo(() => readPeriod(Object.fromEntries(searchParams.entries()), today), [searchParams, today]);

    const [open, setOpen] = useState(false);
    const [customN, setCustomN] = useState("45");
    const [customUnit, setCustomUnit] = useState<SpanUnit>("d");
    const [from, setFrom] = useState(period.kind === "all" ? "" : period.from);
    const [to, setTo] = useState(period.kind === "all" ? "" : period.to);
    const [error, setError] = useState("");
    const boxRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const close = (e: MouseEvent) => { if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false); };
        const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
        document.addEventListener("mousedown", close);
        document.addEventListener("keydown", esc);
        return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
    }, [open]);

    const toggle = () => {
        // Start the date-range boxes on the period being viewed
        if (!open && period.kind !== "all") { setFrom(period.from); setTo(period.to); }
        setError("");
        setOpen(!open);
    };

    const go = (next: { month: number; year: number } | Window | "all") => {
        const params = new URLSearchParams(searchParams.toString());
        for (const k of ["range", "month", "year", "from", "to", "span"]) params.delete(k);
        if (next === "all") params.set("range", "all");
        else if ("month" in next) {
            params.set("range", "month");
            params.set("month", String(next.month));
            params.set("year", String(next.year));
        } else {
            params.set("range", "custom");
            params.set("from", next.from);
            params.set("to", next.to);
            if (next.span) params.set("span", next.span);
        }
        router.push(`${pathname}?${params.toString()}`);
        setOpen(false);
        setError("");
    };

    const step = (dir: -1 | 1) => {
        if (period.kind === "month") {
            const i = period.year * 12 + period.month + dir;
            go({ month: ((i % 12) + 12) % 12, year: Math.floor(i / 12) });
        } else if (period.kind === "window") {
            go(shiftWindow(period, dir));
        }
    };

    const isActive = (c: Choice) => {
        if ("all" in c) return period.kind === "all";
        if ("month" in c) return period.kind === "month" && period.from === `${today.slice(0, 7)}-01`;
        const w = c.window();
        return period.kind === "window" && period.from === w.from && period.to === w.to;
    };

    const applyCustom = () => {
        const n = parseInt(customN, 10);
        if (!(n >= 1 && n <= (customUnit === "m" ? 120 : customUnit === "w" ? 520 : 3650))) return setError(`Enter 1 to ${customUnit === "m" ? 120 : customUnit === "w" ? 520 : 3650} ${UNIT_LABEL[customUnit]}.`);
        go(windowEndingToday({ n, unit: customUnit }, today));
    };

    const applyRange = () => {
        if (!isDateKey(from) || !isDateKey(to)) return setError("Pick both dates.");
        const [a, b] = from <= to ? [from, to] : [to, from];
        go({ from: a, to: b, span: null });
    };

    const days = periodDays(period);
    const label = periodLabel(period, today);

    return (
        <div ref={boxRef} className="relative">
            <div className="flex items-center gap-2 rounded-lg border bg-white p-2 shadow-sm">
                <Button variant="outline" size="icon" onClick={() => step(-1)} disabled={period.kind === "all"} className="h-8 w-8" aria-label="Previous period">
                    <ChevronLeft className="h-4 w-4" />
                </Button>
                <button
                    type="button"
                    onClick={toggle}
                    className="flex min-w-[150px] flex-col items-center rounded-md px-2 py-0.5 hover:bg-slate-50"
                    aria-expanded={open}
                    aria-label="Choose period"
                >
                    <span className="flex items-center gap-1 text-sm font-bold text-slate-900">
                        {label}
                        <ChevronDown className={cn("h-3.5 w-3.5 text-slate-400 transition-transform", open && "rotate-180")} />
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-tighter text-slate-400">
                        {days === null ? "Everything" : `${days} day${days === 1 ? "" : "s"}`}
                    </span>
                </button>
                <Button variant="outline" size="icon" onClick={() => step(1)} disabled={period.kind === "all"} className="h-8 w-8" aria-label="Next period">
                    <ChevronRight className="h-4 w-4" />
                </Button>
            </div>

            {open && (
                <div className="absolute right-0 z-50 mt-2 w-[min(92vw,380px)] space-y-4 rounded-lg border bg-white p-4 shadow-xl">
                    {GROUPS.map((g) => (
                        <div key={g.title}>
                            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">{g.title}</p>
                            <div className="grid grid-cols-2 gap-1.5">
                                {g.choices(today).map((c) => {
                                    const active = isActive(c);
                                    return (
                                        <button
                                            key={c.label}
                                            type="button"
                                            onClick={() => go("all" in c ? "all" : "month" in c ? { month: Number(today.slice(5, 7)) - 1, year: Number(today.slice(0, 4)) } : c.window())}
                                            className={cn(
                                                "flex items-center justify-between rounded-md border px-2.5 py-1.5 text-left text-xs font-medium transition-colors",
                                                active ? "border-blue-500 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-700 hover:bg-slate-50",
                                            )}
                                        >
                                            {c.label}
                                            {active && <Check className="h-3.5 w-3.5" />}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    ))}

                    <div>
                        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">Custom length</p>
                        <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); applyCustom(); }}>
                            <span className="text-xs text-slate-600">Last</span>
                            <Input type="number" min={1} value={customN} onChange={(e) => { setCustomN(e.target.value); setError(""); }} className="h-8 w-20 text-sm" aria-label="How many" />
                            <select
                                value={customUnit}
                                onChange={(e) => { setCustomUnit(e.target.value as SpanUnit); setError(""); }}
                                className="h-8 rounded-md border border-input bg-background px-2 text-sm"
                                aria-label="Unit"
                            >
                                {(Object.keys(UNIT_LABEL) as SpanUnit[]).map((u) => <option key={u} value={u}>{UNIT_LABEL[u]}</option>)}
                            </select>
                            <Button type="submit" size="sm" className="ml-auto h-8">Show</Button>
                        </form>
                    </div>

                    <div>
                        <p className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            <CalendarRange className="h-3 w-3" /> Date range
                        </p>
                        <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); applyRange(); }}>
                            <Input type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setError(""); }} className="h-8 w-[140px] text-sm" aria-label="From" />
                            <span className="text-xs text-slate-400">to</span>
                            <Input type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setError(""); }} className="h-8 w-[140px] text-sm" aria-label="To" />
                            <Button type="submit" size="sm" className="ml-auto h-8">Show</Button>
                        </form>
                    </div>

                    {error && <p className="text-xs text-red-600">{error}</p>}
                    <p className="text-[11px] leading-snug text-slate-400">
                        The arrows move back or forward by the same length. Month lengths use whole calendar months.
                        Cash-in-hand and fund allocation show when viewing a single month.
                    </p>
                </div>
            )}
        </div>
    );
}
