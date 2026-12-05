"use client";

import { useEffect, useState, useTransition } from "react";
import { PieChart, Pencil, Check, Undo2, Plus, Trash2, AlertTriangle, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { formatCurrency, cn } from "@/lib/utils";
import { EXPENSE_CATEGORIES } from "@/lib/transaction-import";
import type { AllocationSummary, BucketAllocation, FundBucketConfig } from "@/lib/fund-allocation";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/Dialog";
import { getBucketTransactions, saveFundBuckets, setFundTransfer, type BucketDetailResult } from "@/lib/actions/fund-allocation-actions";
import { DEFAULT_BUCKET_PERIOD, bucketPeriodLabel, normalizeBucketPeriod, parseSinceDate, parseSpan, periodLabel } from "@/lib/transaction-period";

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const isMonthly = (b: { period?: string }) => normalizeBucketPeriod(b.period) === DEFAULT_BUCKET_PERIOD;
/** "2 Sep - 30 Nov 2026" for a bucket's own period. */
const bucketDates = (b: { from?: string; to?: string }) =>
    b.from && b.to && b.from <= b.to ? periodLabel({ kind: "window", from: b.from, to: b.to, span: null }) : "";

/** Ready-made periods in the editor; anything else is "Custom" or "From start date to today". */
const PERIOD_PRESETS = ["1m", "7d", "15d", "30d", "60d", "90d", "3m", "6m", "12m"];

function localTodayKey(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

interface Props {
    summary: AllocationSummary;
    month: number;
    year: number;
    monthLabel: string;
    today?: string;
}

const STATUS_BAR = { ok: "bg-emerald-500", near: "bg-amber-500", over: "bg-red-500" } as const;

export function FundAllocationCard({ summary, month, year, monthLabel, today }: Props) {
    const [editing, setEditing] = useState(false);
    const todayKey = today || localTodayKey();

    return (
        <Card className="shadow-sm">
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3">
                <div>
                    <CardTitle className="flex items-center gap-2 text-sm font-bold text-slate-500 uppercase tracking-wider">
                        <PieChart className="h-4 w-4" /> Fund Allocation
                    </CardTitle>
                    <p className="text-xs text-muted-foreground mt-1">
                        {monthLabel} income of <span className="font-semibold text-slate-900">₹{formatCurrency(summary.income)}</span> split across your buckets
                    </p>
                </div>
                {!editing && (
                    <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                        <Pencil className="mr-1 h-3 w-3" /> Edit split
                    </Button>
                )}
            </CardHeader>
            <CardContent>
                {editing ? (
                    <BucketEditor buckets={summary.buckets} todayKey={todayKey} onDone={() => setEditing(false)} />
                ) : (
                    <>
                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                            {summary.buckets.map((b) => (
                                <BucketTile key={b.id ?? b.name} bucket={b} month={month} year={year} />
                            ))}
                        </div>
                        {summary.unassignedTotal > 0 && (
                            <div className="mt-4 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                                <AlertTriangle className="h-4 w-4 shrink-0" />
                                <div>
                                    <span className="font-semibold">₹{formatCurrency(summary.unassignedTotal)} of expenses are not linked to any bucket: </span>
                                    {summary.unassigned.map((u) => `${u.category} (₹${formatCurrency(u.amount)})`).join(", ")}.{" "}
                                    <button className="underline font-semibold" onClick={() => setEditing(true)}>Link them</button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </CardContent>
        </Card>
    );
}

function BucketTile({ bucket: b, month, year }: { bucket: BucketAllocation; month: number; year: number }) {
    const [pending, startTransition] = useTransition();
    const [editingAmount, setEditingAmount] = useState(false);
    const [amount, setAmount] = useState("");
    const [error, setError] = useState<string | null>(null);

    const save = (value: number | null) => {
        if (!b.id) return;
        setError(null);
        startTransition(async () => {
            const res = await setFundTransfer(b.id!, month, year, value);
            // On success the action's revalidatePath already re-renders the page
            if (!res.ok) setError(res.error);
            else setEditingAmount(false);
        });
    };

    // Amount marked as moved in the month being viewed (the whole `moved` for monthly buckets)
    const markedHere = b.movedThisMonth ?? b.moved;
    const width = Math.min(100, Number.isFinite(b.usedRatio) ? b.usedRatio * 100 : 100);
    const usedLabel = b.kind === "SAVE" ? "Moved" : "Spent";
    const fullyMoved = b.toMove === 0 && b.moved > 0;
    const [detailOpen, setDetailOpen] = useState(false);

    const openDetail = (e: React.MouseEvent) => {
        // Double-clicks on the tile's own buttons and inputs keep their normal behaviour
        if ((e.target as HTMLElement).closest("button, input, form")) return;
        if (b.id) setDetailOpen(true);
    };

    return (
        <>
        {detailOpen && b.id && (
            <BucketDetailDialog bucket={b} bucketId={b.id} month={month} year={year} onClose={() => setDetailOpen(false)} />
        )}
        <div
            onDoubleClick={openDetail}
            title="Double-click to see the transactions in this bucket"
            className={cn("rounded-lg border p-3 space-y-2 cursor-pointer select-none hover:border-slate-300", b.status === "over" && "border-red-200 bg-red-50/40")}
        >
            <div className="flex items-start justify-between gap-2">
                <div>
                    <p className="text-sm font-semibold text-slate-900 leading-tight">{b.name}</p>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {b.percent}% · {b.kind === "SAVE" ? "Move to account" : "Spending"}
                    </p>
                </div>
                <p className="text-sm font-bold text-slate-900">₹{formatCurrency(b.allocated)}</p>
            </div>
            {!isMonthly(b) && (
                <p className="rounded bg-indigo-50 px-1.5 py-1 text-[11px] leading-tight text-indigo-700" title={`${b.percent}% of income from ${bucketDates(b)}`}>
                    <span className="font-semibold">{bucketPeriodLabel(b.period ?? DEFAULT_BUCKET_PERIOD)}</span> · {bucketDates(b)}
                    {b.income !== undefined && <span className="block text-indigo-500">{b.percent}% of ₹{formatCurrency(b.income)} income</span>}
                </p>
            )}

            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div className={cn("h-full rounded-full transition-all", STATUS_BAR[b.status])} style={{ width: `${width}%` }} />
            </div>

            <div className="flex justify-between text-xs">
                <span className="text-slate-500">{usedLabel} ₹{formatCurrency(b.used)}</span>
                <span className={cn("font-semibold", b.remaining < 0 ? "text-red-600" : "text-slate-700")}>
                    {b.remaining < 0 ? `Over by ₹${formatCurrency(-b.remaining)}` : `₹${formatCurrency(b.remaining)} left`}
                </span>
            </div>

            {b.kind === "SPEND" && (
                <div className="flex justify-between border-t pt-2 text-xs">
                    <span className="text-slate-500">Moved to account ₹{formatCurrency(b.moved)}</span>
                    <span className={cn("font-semibold", fullyMoved ? "text-emerald-600" : "text-slate-700")}>
                        {fullyMoved ? "✓ All moved" : b.toMove === 0 ? "Nothing left to move" : `₹${formatCurrency(b.toMove)} to move`}
                    </span>
                </div>
            )}

            {b.id && (
                <div className="pt-1">
                    {editingAmount ? (
                        <form
                            className="flex gap-1"
                            onSubmit={(e) => {
                                e.preventDefault();
                                const n = Number(amount);
                                if (!Number.isFinite(n) || n < 0) return setError("Enter a valid amount.");
                                save(n);
                            }}
                        >
                            <Input autoFocus type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} className="h-8 text-xs" placeholder="Amount moved" />
                            <Button type="submit" size="sm" className="h-8 px-2" disabled={pending}><Check className="h-3 w-3" /></Button>
                            <Button type="button" size="sm" variant="ghost" className="h-8 px-2" onClick={() => setEditingAmount(false)}><X className="h-3 w-3" /></Button>
                        </form>
                    ) : (
                        <div className="flex flex-wrap gap-1">
                            {/* Marks are saved per month: these buttons change only the selected month's amount */}
                            {b.toMove > 0 && (
                                <Button size="sm" className="h-7 text-xs" disabled={pending} onClick={() => save(markedHere + b.toMove)}>
                                    <Check className="mr-1 h-3 w-3" /> Mark ₹{formatCurrency(b.toMove)} moved
                                </Button>
                            )}
                            <Button size="sm" variant="outline" className="h-7 text-xs" disabled={pending} onClick={() => { setAmount(markedHere ? String(markedHere) : ""); setEditingAmount(true); }}>
                                {markedHere ? "Edit amount" : "Other amount"}
                            </Button>
                            {markedHere > 0 && (
                                <Button size="sm" variant="ghost" className="h-7 text-xs" disabled={pending} onClick={() => save(null)}>
                                    <Undo2 className="mr-1 h-3 w-3" /> Undo
                                </Button>
                            )}
                        </div>
                    )}
                    {!isMonthly(b) && markedHere > 0 && !editingAmount && (
                        <p className="mt-1 text-[11px] text-slate-500">₹{formatCurrency(markedHere)} of it marked in {MONTH_SHORT[month]} {year}</p>
                    )}
                </div>
            )}
            {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
        </>
    );
}

function BucketDetailDialog({ bucket: b, bucketId, month, year, onClose }: { bucket: BucketAllocation; bucketId: string; month: number; year: number; onClose: () => void }) {
    const [data, setData] = useState<BucketDetailResult | null>(null);

    useEffect(() => {
        let live = true;
        getBucketTransactions(bucketId, month, year).then((res) => { if (live) setData(res); });
        return () => { live = false; };
    }, [bucketId, month, year]);

    const monthName = isMonthly(b)
        ? new Date(year, month, 1).toLocaleString("en-IN", { month: "long", year: "numeric" })
        : `${bucketPeriodLabel(b.period ?? DEFAULT_BUCKET_PERIOD)} (${bucketDates(b)})`;
    const inPeriod = isMonthly(b) ? "this month" : "in this period";

    return (
        <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
            <DialogContent className="max-w-lg">
                <DialogHeader>
                    <DialogTitle>{b.name} · {monthName}</DialogTitle>
                    <DialogDescription>
                        {b.percent}% of {b.income !== undefined ? `₹${formatCurrency(b.income)} ` : ""}revenue = ₹{formatCurrency(b.allocated)}
                        {b.categories.length > 0 && <> · counts {b.categories.join(", ")}</>}
                    </DialogDescription>
                </DialogHeader>

                {!data ? (
                    <p className="py-6 text-center text-sm text-slate-500">Loading…</p>
                ) : !data.ok ? (
                    <p className="py-6 text-center text-sm text-red-600">{data.error}</p>
                ) : (
                    <div className="space-y-4">
                        {b.categories.length > 0 && (
                            <div>
                                <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    {b.kind === "SAVE" ? "Moved by transactions" : "Spent"} · {data.spent.length} transaction{data.spent.length === 1 ? "" : "s"} · ₹{formatCurrency(data.spent.reduce((s, t) => s + t.amount, 0))}
                                </p>
                                {data.spent.length === 0 ? (
                                    <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-500">No expenses in these categories {inPeriod}.</p>
                                ) : (
                                    <div className="max-h-80 divide-y overflow-y-auto rounded-md border">
                                        {data.spent.map((t) => (
                                            <div key={t.id} className="flex items-start justify-between gap-3 px-3 py-2 text-sm">
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium text-slate-900">{t.description || t.category}</p>
                                                    <p className="text-xs text-slate-500">
                                                        {new Date(t.date).toLocaleDateString("en-IN", isMonthly(b) ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" })} · {t.category}
                                                    </p>
                                                </div>
                                                <span className="shrink-0 font-semibold text-red-600">₹{formatCurrency(t.amount)}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                        <div>
                            <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">{b.kind === "SAVE" ? "Marked as moved" : "Moved to account"}</p>
                            {data.moved.length > 0 ? (
                                <div className="divide-y rounded-md border">
                                    {data.moved.map((m) => (
                                        <div key={`${m.year}-${m.month}`} className="flex justify-between px-3 py-2 text-sm">
                                            <span className="text-slate-500">
                                                {MONTH_SHORT[m.month]} {m.year} · marked on {new Date(m.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                                            </span>
                                            <span className="font-semibold text-emerald-600">₹{formatCurrency(m.amount)}</span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-500">Nothing marked as moved {inPeriod} yet.</p>
                            )}
                        </div>
                    </div>
                )}

                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>Close</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

type PeriodMode = "preset" | "custom" | "since";

function periodModeOf(period: string): PeriodMode {
    if (parseSinceDate(period) !== null) return "since";
    return PERIOD_PRESETS.includes(period) ? "preset" : "custom";
}

function BucketEditor({ buckets, todayKey, onDone }: { buckets: BucketAllocation[]; todayKey: string; onDone: () => void }) {
    const [pending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);
    const defaultStartDate = `${todayKey.slice(0, 8)}01`;
    const [bulkStartDate, setBulkStartDate] = useState<string>(() => {
        const firstSince = buckets.map((b) => parseSinceDate(normalizeBucketPeriod(b.period))).find((d): d is string => !!d);
        return firstSince ?? defaultStartDate;
    });
    const [rows, setRows] = useState<(FundBucketConfig & { percentText: string; period: string; periodMode: PeriodMode })[]>(
        buckets.map((b) => {
            const period = normalizeBucketPeriod(b.period);
            return { id: b.id, name: b.name, percent: b.percent, percentText: String(b.percent), kind: b.kind, categories: [...b.categories], period, periodMode: periodModeOf(period) };
        }),
    );

    const allCategories = [...new Set([...EXPENSE_CATEGORIES, ...rows.flatMap((r) => r.categories)])];
    const total = Math.round(rows.reduce((s, r) => s + (Number(r.percentText) || 0), 0) * 100) / 100;
    const update = (i: number, patch: Partial<(typeof rows)[number]>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
    const ownerOf = (category: string) => rows.findIndex((r) => r.categories.includes(category));

    const applyStartDateToAll = () => {
        if (!bulkStartDate || bulkStartDate > todayKey) {
            setError(`Pick a valid start date on or before today (${todayKey}).`);
            return;
        }
        setError(null);
        const targetPeriod = `since:${bulkStartDate}`;
        setRows((rs) => rs.map((r) => ({ ...r, period: targetPeriod, periodMode: "since" })));
    };

    const toggleCategory = (i: number, category: string) => {
        setRows((rs) =>
            rs.map((r, j) => {
                // A category belongs to one bucket: linking it here unlinks it elsewhere
                if (j === i) return { ...r, categories: r.categories.includes(category) ? r.categories.filter((c) => c !== category) : [...r.categories, category] };
                return { ...r, categories: r.categories.filter((c) => c !== category) };
            }),
        );
    };

    const submit = () => {
        setError(null);
        startTransition(async () => {
            const bad = rows.find((r) => !parseSpan(r.period) && !parseSinceDate(r.period));
            if (bad) return setError(`"${bad.name || "A bucket"}" needs a valid period or starting date.`);
            const future = rows.find((r) => {
                const since = parseSinceDate(r.period);
                return since !== null && since > todayKey;
            });
            if (future) return setError(`"${future.name || "A bucket"}" starting date cannot be after today.`);
            const res = await saveFundBuckets(rows.map((r) => ({ id: r.id, name: r.name, kind: r.kind, categories: r.categories, period: r.period, percent: Number(r.percentText) })));
            if (!res.ok) setError(res.error);
            else onDone();
        });
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-100 bg-indigo-50/50 px-3 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-700">Split starting date → Today:</span>
                    <input
                        type="date"
                        value={bulkStartDate}
                        max={todayKey}
                        onChange={(e) => setBulkStartDate(e.target.value)}
                        aria-label="Split starting date"
                        className="h-8 rounded-md border border-input bg-white px-2 text-xs text-slate-900"
                    />
                    <Button type="button" variant="outline" size="sm" className="h-8 text-xs bg-white" onClick={applyStartDateToAll}>
                        Apply to all buckets
                    </Button>
                </div>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 text-xs text-slate-600"
                    onClick={() => setRows((rs) => rs.map((r) => ({ ...r, period: DEFAULT_BUCKET_PERIOD, periodMode: "preset" })))}
                >
                    Reset all to this month
                </Button>
            </div>

            {rows.map((r, i) => (
                <div key={r.id ?? `new-${i}`} className="rounded-lg border p-3 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <Input value={r.name} onChange={(e) => update(i, { name: e.target.value })} className="h-9 flex-1 min-w-[160px]" placeholder="Bucket name" />
                        <div className="flex items-center gap-1">
                            <Input value={r.percentText} onChange={(e) => update(i, { percentText: e.target.value })} type="number" step="0.5" min="0" max="100" className="h-9 w-20" />
                            <span className="text-sm text-slate-500">%</span>
                        </div>
                        <select
                            value={r.kind}
                            onChange={(e) => update(i, { kind: e.target.value as FundBucketConfig["kind"] })}
                            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                        >
                            <option value="SPEND">Spending (track expenses)</option>
                            <option value="SAVE">Move to account (transfers / linked expenses)</option>
                        </select>
                        <PeriodPicker
                            period={r.period}
                            mode={r.periodMode}
                            todayKey={todayKey}
                            defaultStartDate={defaultStartDate}
                            onChange={(period, periodMode) => update(i, { period, periodMode })}
                        />
                        <Button variant="ghost" size="sm" className="h-9 px-2 text-red-600" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} title="Remove bucket">
                            <Trash2 className="h-4 w-4" />
                        </Button>
                    </div>
                    <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                {r.kind === "SAVE" ? "Expense categories that count as moved (optional)" : "Expense categories counted here"}
                            </p>
                            <div className="flex flex-wrap gap-1">
                                {allCategories.map((c) => {
                                    const on = r.categories.includes(c);
                                    const owner = ownerOf(c);
                                    const elsewhere = !on && owner !== -1;
                                    return (
                                        <button
                                            key={c}
                                            type="button"
                                            onClick={() => toggleCategory(i, c)}
                                            title={elsewhere ? `Currently in "${rows[owner].name}", click to move here` : undefined}
                                            className={cn(
                                                "rounded-full border px-2 py-0.5 text-xs transition-colors",
                                                on ? "border-blue-600 bg-blue-600 text-white" : elsewhere ? "border-slate-200 text-slate-300" : "border-slate-300 text-slate-600 hover:bg-slate-50",
                                            )}
                                        >
                                            {c}
                                        </button>
                                    );
                                })}
                            </div>
                            {r.kind === "SAVE" && (
                                <p className="mt-1 text-xs text-muted-foreground">Money counts as moved when you record an expense in these categories or mark it moved.</p>
                            )}
                    </div>
                </div>
            ))}

            <div className="flex flex-wrap items-center justify-between gap-3">
                <Button variant="outline" size="sm" onClick={() => setRows((rs) => [...rs, { name: "", percent: 0, percentText: "0", kind: "SPEND", categories: [], period: DEFAULT_BUCKET_PERIOD, periodMode: "preset" }])}>
                    <Plus className="mr-1 h-3 w-3" /> Add bucket
                </Button>
                <p className={cn("text-sm font-semibold", total === 100 ? "text-emerald-600" : "text-red-600")}>
                    Total: {total}% {total !== 100 && `(must be 100%)`}
                </p>
            </div>
            <p className="text-xs text-muted-foreground">
                <b>Period</b>: choose a rolling span (e.g. Salary over 30 days, SIP over 90 days) or pick <b>From start date to today</b> for a fixed split start date. It ends with the month you are viewing
                (or today, in the current month). The bucket&apos;s % is taken of the income in its own period, and its spending is counted over the same days.
                Removing a bucket also deletes its record of money moved.
            </p>

            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={onDone} disabled={pending}>Cancel</Button>
                <Button onClick={submit} disabled={pending || total !== 100}>{pending ? "Saving..." : "Save split"}</Button>
            </div>
        </div>
    );
}

/** Period for one bucket: a preset, a starting date up to today, or "Custom" N days/months. */
function PeriodPicker({
    period,
    mode,
    todayKey,
    defaultStartDate,
    onChange,
}: {
    period: string;
    mode: PeriodMode;
    todayKey: string;
    defaultStartDate: string;
    onChange: (period: string, mode: PeriodMode) => void;
}) {
    const sinceDate = parseSinceDate(period) ?? defaultStartDate;
    const span = parseSpan(period);
    const n = span ? span.n : 1;
    const unit = span?.unit === "d" ? "d" : "m";
    return (
        <div className="flex flex-wrap items-center gap-1" title="Period this bucket tracks">
            <select
                value={mode === "preset" ? period : mode}
                onChange={(e) => {
                    const v = e.target.value;
                    if (v === "custom") {
                        onChange(span ? period : DEFAULT_BUCKET_PERIOD, "custom");
                    } else if (v === "since") {
                        onChange(`since:${sinceDate}`, "since");
                    } else {
                        onChange(v, "preset");
                    }
                }}
                className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                aria-label="Period"
            >
                {PERIOD_PRESETS.map((p) => (
                    <option key={p} value={p}>{p === DEFAULT_BUCKET_PERIOD ? "Period: this month" : bucketPeriodLabel(p)}</option>
                ))}
                <option value="since">From start date to today…</option>
                <option value="custom">Custom…</option>
            </select>
            {mode === "since" && (
                <>
                    <input
                        type="date"
                        value={sinceDate}
                        max={todayKey}
                        onChange={(e) => {
                            if (e.target.value) onChange(`since:${e.target.value}`, "since");
                        }}
                        aria-label="Starting date"
                        className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                    />
                    <span className="text-xs font-medium text-slate-500 whitespace-nowrap">to Today</span>
                </>
            )}
            {mode === "custom" && (
                <>
                    <Input
                        type="number"
                        min={1}
                        max={unit === "d" ? 3650 : 120}
                        value={n}
                        onChange={(e) => {
                            const v = Math.max(1, Math.min(unit === "d" ? 3650 : 120, parseInt(e.target.value, 10) || 1));
                            onChange(`${v}${unit}`, "custom");
                        }}
                        className="h-9 w-20"
                        aria-label="How many"
                    />
                    <select value={unit} onChange={(e) => onChange(`${n}${e.target.value}`, "custom")} className="h-9 rounded-md border border-input bg-background px-2 text-sm" aria-label="Unit">
                        <option value="d">days</option>
                        <option value="m">months</option>
                    </select>
                </>
            )}
        </div>
    );
}
