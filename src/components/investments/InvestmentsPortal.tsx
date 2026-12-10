"use client";

import { Fragment, useEffect, useMemo, useState, useTransition } from "react";
import { formatDistanceToNow } from "date-fns";
import { addMonths, format } from "date-fns";
import {
    ArrowDownLeft, ArrowUpRight, Check, ChevronLeft, ChevronRight, Coins, Gem, Landmark, LandPlot,
    Layers, LineChart, Pencil, PiggyBank, Plus, Repeat, Shield, Trash2, Users, Wallet, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import {
    deleteInvestment, deleteInvestmentEntry, getMetalRates, saveInvestment, saveInvestmentEntry, setInstalmentPaid,
} from "@/lib/actions/investment-actions";
import {
    CATEGORY_KEYS, ENTRY_KINDS, ENTRY_KIND_KEYS, INTERVALS, INVESTMENT_CATEGORIES,
    dueMonthsInYear, dueStatus, endFromTenure, formatINR, instalmentProgress, isDueInMonth, liveWorth, gramsHeld, METALS, paymentFor, summarise, summariseAll, tenureMonths,
    type Metal, type MetalRates,
    type DueStatus, type EntryKind, type InvestmentCategory, type InvestmentData, type InvestmentEntryData,
} from "@/lib/investments";

const CATEGORY_STYLE: Record<InvestmentCategory, { icon: typeof Gem; chip: string }> = {
    JEWELLERY: { icon: Gem, chip: "bg-amber-50 text-amber-800 border-amber-200" },
    LAND: { icon: LandPlot, chip: "bg-lime-50 text-lime-800 border-lime-200" },
    SIP: { icon: LineChart, chip: "bg-sky-50 text-sky-800 border-sky-200" },
    FD: { icon: Landmark, chip: "bg-indigo-50 text-indigo-800 border-indigo-200" },
    RD: { icon: Repeat, chip: "bg-violet-50 text-violet-800 border-violet-200" },
    STOCKS: { icon: LineChart, chip: "bg-emerald-50 text-emerald-800 border-emerald-200" },
    INSURANCE: { icon: Shield, chip: "bg-rose-50 text-rose-800 border-rose-200" },
    RETIREMENT: { icon: PiggyBank, chip: "bg-teal-50 text-teal-800 border-teal-200" },
    CHIT: { icon: Users, chip: "bg-orange-50 text-orange-800 border-orange-200" },
    OTHER: { icon: Layers, chip: "bg-zinc-50 text-zinc-700 border-zinc-200" },
};

const STATUS_STYLE: Record<DueStatus, { label: string; cls: string }> = {
    paid: { label: "Paid", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    due: { label: "Due", cls: "bg-amber-50 text-amber-700 border-amber-200" },
    overdue: { label: "Overdue", cls: "bg-red-50 text-red-700 border-red-200" },
    upcoming: { label: "Upcoming", cls: "bg-zinc-50 text-zinc-600 border-zinc-200" },
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Form helpers: inputs hold local dates as text; the server gets ISO strings
const toDateInput = (iso: string | null) => (iso ? format(new Date(iso), "yyyy-MM-dd") : "");
const fromDateInput = (s: string) => (s ? new Date(`${s}T00:00:00`).toISOString() : null);
const toMonthInput = (iso: string | null) => (iso ? format(new Date(iso), "yyyy-MM") : "");
const fromMonthInput = (s: string) => (s ? new Date(`${s}-01T00:00:00`).toISOString() : null);
const num = (s: string) => {
    const t = s.replace(/[,₹\s]/g, "");
    if (!t) return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : NaN;
};
const ordinal = (n: number) => {
    const teen = n % 100 >= 11 && n % 100 <= 13;
    return `${n}${teen ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
};

function CategoryChip({ category }: { category: InvestmentCategory }) {
    const { icon: Icon, chip } = CATEGORY_STYLE[category];
    return (
        <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium", chip)}>
            <Icon className="h-3 w-3" />
            {INVESTMENT_CATEGORIES[category].short}
        </span>
    );
}

function Modal({ open, onClose, title, wide, children }: { open: boolean; onClose: () => void; title: React.ReactNode; wide?: boolean; children: React.ReactNode }) {
    if (!open) return null;
    return (
        <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto p-4 sm:items-center">
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
            <div className={cn("relative z-[101] my-8 w-full rounded-xl border bg-white shadow-xl", wide ? "max-w-3xl" : "max-w-lg")}>
                <div className="flex items-center justify-between gap-3 border-b px-5 py-4">
                    <div className="min-w-0 text-lg font-semibold tracking-tight">{title}</div>
                    <button type="button" onClick={onClose} className="rounded-md p-1 text-zinc-500 hover:bg-zinc-100" aria-label="Close">
                        <X className="h-5 w-5" />
                    </button>
                </div>
                <div className="px-5 py-4">{children}</div>
            </div>
        </div>
    );
}

function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
    return (
        <label className={cn("grid gap-1.5 text-sm", className)}>
            <span className="font-medium text-zinc-700">{label}</span>
            {children}
            {hint && <span className="text-xs text-zinc-500">{hint}</span>}
        </label>
    );
}

const selectCls = "h-10 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function Stat({ label, value, sub, icon: Icon, tone }: { label: string; value: string; sub?: string; icon: typeof Wallet; tone: string }) {
    return (
        <div className="rounded-xl border bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-zinc-500">
                <span className={cn("rounded-md p-1.5", tone)}><Icon className="h-3.5 w-3.5" /></span>
                {label}
            </div>
            <div className="mt-2 text-2xl font-semibold tabular-nums text-zinc-900">{value}</div>
            {sub && <div className="mt-0.5 text-xs text-zinc-500">{sub}</div>}
        </div>
    );
}

type Tab = "checklist" | "portfolio";

export function InvestmentsPortal({ initialInvestments }: { initialInvestments: InvestmentData[] }) {
    const [investments, setInvestments] = useState(initialInvestments);
    const [rates, setRates] = useState<MetalRates | null>(null);
    const [ratesOpen, setRatesOpen] = useState(false);
    const toggleRates = () => setRatesOpen(open => !open);
    const hasMetal = investments.some(i => i.metal);
    const showRates = hasMetal || investments.some(i => i.category === "JEWELLERY");

    // Live gold and silver rates, refreshed every 10 minutes while the page is open
    useEffect(() => {
        if (!showRates) return;
        let alive = true;
        const load = () => getMetalRates().then(r => { if (!alive) return; if (r) setRates(r); }).catch(() => {});
        load();
        const timer = window.setInterval(load, 10 * 60 * 1000);
        return () => { alive = false; window.clearInterval(timer); };
    }, [showRates]);
    const live = (inv: InvestmentData) => liveWorth(inv, rates);
    const [tab, setTab] = useState<Tab>(initialInvestments.some(i => i.recurring) ? "checklist" : "portfolio");
    const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
    const [category, setCategory] = useState<InvestmentCategory | "ALL">("ALL");
    const [showClosed, setShowClosed] = useState(false);
    const [editing, setEditing] = useState<InvestmentData | "new" | null>(null);
    const [openId, setOpenId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState<string | null>(null);

    const replace = (inv: InvestmentData) =>
        setInvestments(list => (list.some(i => i.id === inv.id) ? list.map(i => (i.id === inv.id ? inv : i)) : [...list, inv]));

    const active = investments.filter(i => !i.closed);
    const totals = useMemo(() => summariseAll(investments, inv => liveWorth(inv, rates)), [investments, rates]);
    const year = month.getFullYear();
    const m = month.getMonth();
    const recurring = active.filter(i => i.recurring).sort((a, b) => (a.dueDay ?? 99) - (b.dueDay ?? 99) || a.name.localeCompare(b.name));
    const dueThisMonth = recurring.filter(i => isDueInMonth(i, year, m));
    const paidThisMonth = dueThisMonth.filter(i => paymentFor(i, year, m));
    const pendingAmount = dueThisMonth.filter(i => !paymentFor(i, year, m)).reduce((t, i) => t + (i.instalment ?? 0), 0);

    const togglePaid = async (inv: InvestmentData, y: number, mo: number) => {
        const key = `${inv.id}:${y}:${mo}`;
        if (busy) return;
        const paid = !paymentFor(inv, y, mo);
        setBusy(key);
        setError(null);
        // Optimistic tick, put back if the server refuses
        const before = inv;
        const tentative: InvestmentEntryData = {
            id: `tmp-${key}`, kind: "PAYMENT", date: new Date(y, mo, inv.dueDay ?? 1).toISOString(), amount: inv.instalment ?? 0,
            title: "", quantity: null, unit: "", note: "", periodYear: y, periodMonth: mo,
        };
        replace({ ...inv, entries: paid ? [tentative, ...inv.entries] : inv.entries.filter(e => !(e.kind === "PAYMENT" && e.periodYear === y && e.periodMonth === mo)) });
        const res = await setInstalmentPaid(inv.id, y, mo, paid);
        if (res.success) replace(res.data);
        else { replace(before); setError(res.error); }
        setBusy(null);
    };

    const visible = investments
        .filter(i => showClosed || !i.closed)
        .filter(i => category === "ALL" || i.category === category);
    const grouped = CATEGORY_KEYS
        .map(c => ({ category: c, items: visible.filter(i => i.category === c).sort((a, b) => a.name.localeCompare(b.name)) }))
        .filter(g => g.items.length > 0);
    const opened = openId ? investments.find(i => i.id === openId) ?? null : null;

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-3">
                <div className="p-2 bg-emerald-100 text-emerald-700 rounded-lg">
                    <PiggyBank className="h-6 w-6" />
                </div>
                <div className="mr-auto">
                    <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Investments</h1>
                    <p className="text-zinc-500 text-sm">Jewellery, land, SIPs, FDs and more. Tick instalments each month and record what you buy and sell.</p>
                </div>
                {showRates && (
                    <Button variant="outline" onClick={toggleRates} aria-pressed={ratesOpen}>
                        <Coins className="mr-1.5 h-4 w-4 text-amber-600" />{ratesOpen ? "Hide live rates" : "Live rates"}
                    </Button>
                )}
                <Button onClick={() => setEditing("new")}><Plus className="mr-1.5 h-4 w-4" />Add investment</Button>
            </div>

            {error && (
                <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                    {error}
                    <button onClick={() => setError(null)} aria-label="Dismiss"><X className="h-4 w-4" /></button>
                </div>
            )}

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Stat label="Put in" value={formatINR(totals.netInvested)} sub={totals.sold > 0 ? `${formatINR(totals.invested)} in, ${formatINR(totals.sold)} sold` : `${active.length} active investment${active.length === 1 ? "" : "s"}`} icon={Wallet} tone="bg-sky-100 text-sky-700" />
                <Stat label="Worth now" value={formatINR(totals.value)} sub={hasMetal && rates ? "Jewellery at live rates" : "Uses current value where entered"} icon={Coins} tone="bg-amber-100 text-amber-700" />
                <Stat label="Returns received" value={formatINR(totals.income)} sub="Interest, dividends, rent" icon={ArrowDownLeft} tone="bg-emerald-100 text-emerald-700" />
                <Stat
                    label={`${format(new Date(), "MMMM")} instalments`}
                    value={(() => {
                        const now = new Date();
                        const due = recurring.filter(i => isDueInMonth(i, now.getFullYear(), now.getMonth()));
                        return `${due.filter(i => paymentFor(i, now.getFullYear(), now.getMonth())).length} of ${due.length} paid`;
                    })()}
                    sub={(() => {
                        const now = new Date();
                        const left = recurring.filter(i => isDueInMonth(i, now.getFullYear(), now.getMonth()) && !paymentFor(i, now.getFullYear(), now.getMonth()));
                        return left.length ? `${formatINR(left.reduce((t, i) => t + (i.instalment ?? 0), 0))} still to pay` : "All done for this month";
                    })()}
                    icon={Check}
                    tone="bg-violet-100 text-violet-700"
                />
            </div>

            {showRates && ratesOpen && <RatesStrip rates={rates} />}

            <div className="inline-flex rounded-lg bg-zinc-100 p-1 text-sm">
                {([["checklist", "Monthly checklist"], ["portfolio", "Portfolio"]] as [Tab, string][]).map(([key, label]) => (
                    <button key={key} onClick={() => setTab(key)} className={cn("rounded-md px-4 py-1.5 font-medium transition", tab === key ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-800")}>
                        {label}
                    </button>
                ))}
            </div>

            {tab === "checklist" && (
                <div className="space-y-6">
                    {recurring.length === 0 ? (
                        <div className="rounded-xl border border-dashed bg-white p-10 text-center text-sm text-zinc-500">
                            No recurring investments yet. Add a SIP, RD, insurance premium or chit fund and choose <b>Recurring</b> to see it here every month.
                        </div>
                    ) : (
                        <>
                            <div className="rounded-xl border bg-white shadow-sm">
                                <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
                                    <div className="flex items-center gap-1">
                                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setMonth(d => addMonths(d, -1))} aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></Button>
                                        <div className="w-36 text-center font-semibold">{format(month, "MMMM yyyy")}</div>
                                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setMonth(d => addMonths(d, 1))} aria-label="Next month"><ChevronRight className="h-4 w-4" /></Button>
                                    </div>
                                    <div className="ml-auto text-sm text-zinc-500">
                                        {paidThisMonth.length} of {dueThisMonth.length} paid
                                        {pendingAmount > 0 && <> · <span className="font-medium text-zinc-800">{formatINR(pendingAmount)}</span> left</>}
                                    </div>
                                </div>
                                {dueThisMonth.length === 0 ? (
                                    <div className="p-6 text-center text-sm text-zinc-500">Nothing falls due in {format(month, "MMMM")}.</div>
                                ) : (
                                    <ul className="divide-y">
                                        {dueThisMonth.map(inv => {
                                            const status = dueStatus(inv, year, m);
                                            const payment = paymentFor(inv, year, m);
                                            const isPaid = status === "paid";
                                            return (
                                                <li key={inv.id} className="flex items-center gap-3 px-4 py-3">
                                                    <button
                                                        type="button"
                                                        onClick={() => togglePaid(inv, year, m)}
                                                        disabled={!!busy}
                                                        className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition", isPaid ? "border-emerald-500 bg-emerald-500 text-white" : "border-zinc-300 hover:border-emerald-500")}
                                                        aria-label={isPaid ? `Mark ${inv.name} unpaid` : `Mark ${inv.name} paid`}
                                                    >
                                                        {isPaid && <Check className="h-4 w-4" strokeWidth={3} />}
                                                    </button>
                                                    <button type="button" onClick={() => setOpenId(inv.id)} className="min-w-0 flex-1 text-left">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className={cn("font-medium", isPaid && "text-zinc-500")}>{inv.name}</span>
                                                            <CategoryChip category={inv.category} />
                                                        </div>
                                                        <div className="text-xs text-zinc-500">
                                                            {(() => { const p = instalmentProgress(inv, year, m); return p.number && p.total ? `Instalment ${p.number} of ${p.total} · ` : ""; })()}
                                                            {inv.dueDay ? `Due on the ${ordinal(inv.dueDay)}` : "Due this month"}
                                                            {payment && ` · paid ${format(new Date(payment.date), "d MMM")}`}
                                                            {inv.reference && ` · ${inv.reference}`}
                                                        </div>
                                                    </button>
                                                    <div className="text-right">
                                                        <div className="font-semibold tabular-nums">{formatINR(payment?.amount ?? inv.instalment ?? 0)}</div>
                                                        <span className={cn("inline-block rounded-full border px-2 py-0.5 text-[11px] font-medium", STATUS_STYLE[status].cls)}>{STATUS_STYLE[status].label}</span>
                                                    </div>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </div>

                            <div className="rounded-xl border bg-white shadow-sm">
                                <div className="flex items-center justify-between border-b px-4 py-3">
                                    <div className="font-semibold">{year} at a glance</div>
                                    <div className="text-xs text-zinc-500">Click a box to tick or untick that month</div>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[760px] text-sm">
                                        <thead>
                                            <tr className="text-xs text-zinc-500">
                                                <th className="px-4 py-2 text-left font-medium">Investment</th>
                                                {MONTHS.map((label, i) => (
                                                    <th key={label} className={cn("px-1 py-2 text-center font-medium", i === m && "text-zinc-900")}>{label}</th>
                                                ))}
                                                <th className="px-4 py-2 text-right font-medium">Paid in {year}</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {recurring.map(inv => {
                                                const dueMonths = dueMonthsInYear(inv, year);
                                                const paidTotal = inv.entries.filter(e => e.kind === "PAYMENT" && e.periodYear === year).reduce((t, e) => t + e.amount, 0);
                                                return (
                                                    <tr key={inv.id}>
                                                        <td className="px-4 py-2">
                                                            <button type="button" onClick={() => setOpenId(inv.id)} className="text-left font-medium hover:underline">{inv.name}</button>
                                                            <div className="text-xs text-zinc-500">{formatINR(inv.instalment ?? 0)} · {INTERVALS.find(x => x.months === inv.intervalMonths)?.label.toLowerCase()}</div>
                                                        </td>
                                                        {MONTHS.map((label, mo) => {
                                                            if (!dueMonths.includes(mo)) return <td key={label} className="px-1 py-2 text-center text-zinc-300">·</td>;
                                                            const status = dueStatus(inv, year, mo);
                                                            return (
                                                                <td key={label} className="px-1 py-2 text-center">
                                                                    <button
                                                                        type="button"
                                                                        disabled={!!busy}
                                                                        onClick={() => togglePaid(inv, year, mo)}
                                                                        title={`${label} ${year}: ${STATUS_STYLE[status].label}`}
                                                                        aria-label={`${inv.name}, ${label} ${year}: ${STATUS_STYLE[status].label}`}
                                                                        className={cn(
                                                                            "inline-flex h-7 w-7 items-center justify-center rounded-md border-2 transition",
                                                                            status === "paid" && "border-emerald-500 bg-emerald-500 text-white",
                                                                            status === "overdue" && "border-red-300 bg-red-50 hover:border-red-500",
                                                                            status === "due" && "border-amber-400 bg-amber-50 hover:border-amber-500",
                                                                            status === "upcoming" && "border-zinc-200 hover:border-zinc-400",
                                                                        )}
                                                                    >
                                                                        {status === "paid" && <Check className="h-4 w-4" strokeWidth={3} />}
                                                                    </button>
                                                                </td>
                                                            );
                                                        })}
                                                        <td className="px-4 py-2 text-right font-medium tabular-nums">{formatINR(paidTotal)}</td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                                <div className="flex flex-wrap gap-3 border-t px-4 py-2.5 text-xs text-zinc-500">
                                    {(["paid", "due", "overdue", "upcoming"] as DueStatus[]).map(s => (
                                        <span key={s} className="inline-flex items-center gap-1.5"><span className={cn("h-3 w-3 rounded border", STATUS_STYLE[s].cls)} />{STATUS_STYLE[s].label}</span>
                                    ))}
                                    <span className="inline-flex items-center gap-1.5"><span className="text-zinc-300">·</span>Not due</span>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            )}

            {tab === "portfolio" && (
                <div className="space-y-5">
                    <div className="flex flex-wrap items-center gap-2">
                        <button onClick={() => setCategory("ALL")} className={cn("rounded-full border px-3 py-1 text-sm", category === "ALL" ? "border-zinc-900 bg-zinc-900 text-white" : "bg-white text-zinc-600 hover:bg-zinc-50")}>
                            All <span className="opacity-60">{investments.filter(i => showClosed || !i.closed).length}</span>
                        </button>
                        {CATEGORY_KEYS.map(c => {
                            const count = investments.filter(i => i.category === c && (showClosed || !i.closed)).length;
                            if (!count) return null;
                            return (
                                <button key={c} onClick={() => setCategory(c)} className={cn("rounded-full border px-3 py-1 text-sm", category === c ? "border-zinc-900 bg-zinc-900 text-white" : "bg-white text-zinc-600 hover:bg-zinc-50")}>
                                    {INVESTMENT_CATEGORIES[c].label} <span className="opacity-60">{count}</span>
                                </button>
                            );
                        })}
                        {investments.some(i => i.closed) && (
                            <label className="ml-auto inline-flex items-center gap-2 text-sm text-zinc-600">
                                <input type="checkbox" checked={showClosed} onChange={e => setShowClosed(e.target.checked)} />
                                Show closed
                            </label>
                        )}
                    </div>

                    {grouped.length === 0 ? (
                        <div className="rounded-xl border border-dashed bg-white p-10 text-center text-sm text-zinc-500">
                            Nothing here yet. Use <b>Add investment</b> for your jewellery, land, SIPs, FDs and the rest.
                        </div>
                    ) : grouped.map(g => {
                        const t = summariseAll(g.items, live);
                        const { icon: Icon } = CATEGORY_STYLE[g.category];
                        return (
                            <section key={g.category} className="space-y-2">
                                <div className="flex items-baseline justify-between gap-3">
                                    <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-800"><Icon className="h-4 w-4 text-zinc-500" />{INVESTMENT_CATEGORIES[g.category].label}</h2>
                                    <div className="text-sm text-zinc-500">Put in {formatINR(t.netInvested)} · worth {formatINR(t.value)}</div>
                                </div>
                                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                                    {g.items.map(inv => <InvestmentCard key={inv.id} inv={inv} live={live(inv)} onOpen={() => setOpenId(inv.id)} />)}
                                </div>
                            </section>
                        );
                    })}
                </div>
            )}

            <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Add investment" : "Edit investment"}>
                {editing !== null && (
                    <InvestmentForm
                        initial={editing === "new" ? null : editing}
                        defaultCategory={category === "ALL" ? undefined : category}
                        onCancel={() => setEditing(null)}
                        onSaved={inv => { replace(inv); setEditing(null); if (editing === "new") setOpenId(inv.id); }}
                    />
                )}
            </Modal>

            <Modal
                open={!!opened}
                onClose={() => setOpenId(null)}
                wide
                title={opened && (
                    <span className="flex flex-wrap items-center gap-2">
                        {opened.name} <CategoryChip category={opened.category} />
                        {opened.closed && <span className="rounded-full border bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600">Closed</span>}
                    </span>
                )}
            >
                {opened && (
                    <InvestmentDetail
                        inv={opened}
                        rates={rates}
                        onChange={replace}
                        onEdit={() => setEditing(opened)}
                        onDeleted={() => { setInvestments(list => list.filter(i => i.id !== opened.id)); setOpenId(null); }}
                    />
                )}
            </Modal>
        </div>
    );
}

function InvestmentCard({ inv, live, onOpen }: { inv: InvestmentData; live: number | null; onOpen: () => void }) {
    const s = summarise(inv, live);
    const last = inv.entries[0];
    return (
        <button type="button" onClick={onOpen} className={cn("rounded-xl border bg-white p-4 text-left shadow-sm transition hover:border-zinc-300 hover:shadow", inv.closed && "opacity-60")}>
            <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                    <div className="truncate font-semibold text-zinc-900">{inv.name}</div>
                    <div className="truncate text-xs text-zinc-500">
                        {inv.recurring ? `${formatINR(inv.instalment ?? 0)} ${INTERVALS.find(x => x.months === inv.intervalMonths)?.label.toLowerCase()}` : "One-time"}
                        {inv.reference && ` · ${inv.reference}`}
                    </div>
                </div>
                {inv.closed ? <span className="rounded-full border bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-600">Closed</span> : inv.recurring && <Repeat className="h-4 w-4 shrink-0 text-zinc-400" />}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                <div><div className="text-zinc-500">Put in</div><div className="font-semibold tabular-nums text-zinc-900">{formatINR(s.netInvested)}</div></div>
                <div><div className="flex items-center gap-1 text-zinc-500">Worth{live !== null && <span className="rounded bg-emerald-100 px-1 text-[9px] font-semibold uppercase text-emerald-700">Live</span>}</div><div className="font-semibold tabular-nums text-zinc-900">{s.currentValue === null ? "—" : formatINR(s.currentValue)}</div></div>
                <div>
                    <div className="text-zinc-500">Gain</div>
                    <div className={cn("font-semibold tabular-nums", s.gain === null ? "text-zinc-400" : s.gain >= 0 ? "text-emerald-700" : "text-red-600")}>
                        {s.gain === null ? "—" : `${s.gain >= 0 ? "+" : "−"}${formatINR(Math.abs(s.gain))}`}
                    </div>
                </div>
            </div>
            {inv.targetAmount ? <TargetBar inv={inv} /> : null}
            {last && (
                <div className="mt-3 truncate border-t pt-2 text-xs text-zinc-500">
                    Last: {last.title || ENTRY_KINDS[last.kind].label} · {formatINR(last.amount)} · {format(new Date(last.date), "d MMM yyyy")}
                </div>
            )}
        </button>
    );
}

/** Paid so far against the plan, and the final amount it should reach */
function TargetBar({ inv }: { inv: InvestmentData }) {
    const s = summarise(inv);
    const months = tenureMonths(inv.startDate, inv.endDate);
    const plannedIn = inv.recurring && months && inv.instalment ? Math.ceil(months / Math.max(1, inv.intervalMonths)) * inv.instalment : null;
    const goal = plannedIn ?? inv.targetAmount ?? 0;
    const pct = goal > 0 ? Math.min(100, (s.netInvested / goal) * 100) : 0;
    return (
        <div className="mt-3">
            <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} /></div>
            <div className="mt-1 flex justify-between text-[11px] text-zinc-500">
                <span>{plannedIn ? `${formatINR(s.netInvested)} of ${formatINR(plannedIn)} paid` : `${Math.round(pct)}% of goal`}</span>
                {inv.targetAmount && <span>Final {formatINR(inv.targetAmount)}</span>}
            </div>
        </div>
    );
}

function RatesStrip({ rates }: { rates: MetalRates | null }) {
    if (!rates) return <div className="rounded-lg border bg-white px-4 py-2.5 text-sm text-zinc-500">Loading live gold and silver rates…</div>;
    const items: [string, number, string][] = [
        ["Gold 24K", rates.gold * 0.999 * 10, "10 g"],
        ["Gold 22K", rates.gold * 0.916 * 10, "10 g"],
        ["Silver", rates.silver * 0.999 * 1000, "kg"],
    ];
    return (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-lg border border-amber-200 bg-gradient-to-r from-amber-50 to-white px-4 py-2.5 text-sm">
            {items.map(([label, v, per]) => (
                <span key={label} className="text-zinc-600">{label} <b className="tabular-nums text-zinc-900">{formatINR(v)}</b><span className="text-zinc-500">/{per}</span></span>
            ))}
            <span className="ml-auto text-xs text-zinc-500" title={`USD/INR ${rates.usdInr.toFixed(2)}. International spot plus 6% import duty and 3% GST. Jewellers' buy-back is lower; making charges not included.`}>
                Approx. Indian rate incl. duty &amp; GST · updated {formatDistanceToNow(new Date(rates.updatedAt), { addSuffix: true })}
            </span>
        </div>
    );
}

function InvestmentForm({ initial, defaultCategory, onCancel, onSaved }: {
    initial: InvestmentData | null;
    defaultCategory?: InvestmentCategory;
    onCancel: () => void;
    onSaved: (inv: InvestmentData) => void;
}) {
    const [name, setName] = useState(initial?.name ?? "");
    const [cat, setCat] = useState<InvestmentCategory>(initial?.category ?? defaultCategory ?? "SIP");
    const [recurring, setRecurring] = useState(initial?.recurring ?? ["SIP", "RD", "INSURANCE", "CHIT", "RETIREMENT"].includes(defaultCategory ?? "SIP"));
    const [instalment, setInstalment] = useState(initial?.instalment?.toString() ?? "");
    const [interval, setIntervalMonths] = useState(initial?.intervalMonths ?? 1);
    const [dueDay, setDueDay] = useState(initial?.dueDay?.toString() ?? "");
    const [start, setStart] = useState(initial ? toMonthInput(initial.startDate) : format(new Date(), "yyyy-MM"));
    const [tenure, setTenure] = useState(initial ? tenureMonths(initial.startDate, initial.endDate)?.toString() ?? "" : "");
    const [target, setTarget] = useState(initial?.targetAmount?.toString() ?? "");
    const [boughtOn, setBoughtOn] = useState(initial ? toDateInput(initial.startDate) : format(new Date(), "yyyy-MM-dd"));
    const [firstAmount, setFirstAmount] = useState("");
    const [firstQty, setFirstQty] = useState("");
    const [firstUnit, setFirstUnit] = useState("");
    const [value, setValue] = useState(initial?.currentValue?.toString() ?? "");
    const [metal, setMetal] = useState<Metal | "">(initial?.metal ?? "");
    const [purity, setPurity] = useState<number>(initial?.purity ?? 0.916);
    const [weight, setWeight] = useState(initial?.weightGrams?.toString() ?? "");
    const [rate, setRate] = useState(initial?.interestRate?.toString() ?? "");
    const [maturity, setMaturity] = useState(toDateInput(initial?.maturityDate ?? null));
    const [reference, setReference] = useState(initial?.reference ?? "");
    const [notes, setNotes] = useState(initial?.notes ?? "");
    const [closed, setClosed] = useState(initial?.closed ?? false);
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    const pickCategory = (c: InvestmentCategory) => {
        setCat(c);
        if (!initial) setRecurring(["SIP", "RD", "INSURANCE", "CHIT", "RETIREMENT"].includes(c));
    };
    const showRate = ["FD", "RD", "RETIREMENT", "CHIT", "OTHER"].includes(cat);
    const unitHint = cat === "JEWELLERY" ? "grams" : cat === "LAND" ? "sq ft" : cat === "STOCKS" || cat === "SIP" ? "units" : "";

    const submit = () => {
        setError(null);
        const numbers = { weight: num(weight), tenure: num(tenure), target: num(target), instalment: num(instalment), dueDay: num(dueDay), value: num(value), rate: num(rate), firstAmount: num(firstAmount), firstQty: num(firstQty) };
        if (Object.values(numbers).some(n => Number.isNaN(n))) return setError("Amounts must be numbers.");
        const startIso = recurring ? fromMonthInput(start) : fromDateInput(boughtOn);
        if (!startIso) return setError(recurring ? "Choose the first instalment month." : "Choose the date.");
        startTransition(async () => {
            const res = await saveInvestment({
                id: initial?.id,
                name,
                category: cat,
                recurring,
                instalment: numbers.instalment,
                intervalMonths: interval,
                dueDay: numbers.dueDay,
                startDate: startIso,
                endDate: recurring && numbers.tenure ? endFromTenure(startIso, Math.round(numbers.tenure)) : null,
                targetAmount: numbers.target,
                currentValue: numbers.value,
                metal: cat === "JEWELLERY" && metal ? metal : null,
                purity: cat === "JEWELLERY" && metal ? purity : null,
                weightGrams: cat === "JEWELLERY" && metal ? numbers.weight : null,
                interestRate: numbers.rate,
                maturityDate: fromDateInput(maturity),
                reference,
                notes,
                closed,
            });
            if (!res.success) return setError(res.error);
            let saved = res.data;
            // A new one-time investment can record what was paid straight away
            if (!initial && !recurring && numbers.firstAmount) {
                const first = await saveInvestmentEntry({
                    investmentId: saved.id, kind: "BUY", date: startIso, amount: numbers.firstAmount,
                    title: name, quantity: numbers.firstQty, unit: firstUnit || unitHint, note: "",
                });
                if (first.success) saved = first.data;
            }
            onSaved(saved);
        });
    };

    return (
        <form className="grid gap-4" onSubmit={e => { e.preventDefault(); submit(); }}>
            <Field label="Name">
                <Input value={name} onChange={e => setName(e.target.value)} placeholder={cat === "JEWELLERY" ? "e.g. Gold jewellery" : cat === "LAND" ? "e.g. Plot, Sector 12" : cat === "FD" ? "e.g. SBI FD" : "e.g. Axis Bluechip SIP"} autoFocus />
            </Field>
            <Field label="Type">
                <select className={selectCls} value={cat} onChange={e => pickCategory(e.target.value as InvestmentCategory)}>
                    {CATEGORY_KEYS.map(c => <option key={c} value={c}>{INVESTMENT_CATEGORIES[c].label}</option>)}
                </select>
            </Field>

            <div className="grid grid-cols-2 gap-1 rounded-lg bg-zinc-100 p-1 text-sm">
                {[[false, "One-time", "Bought once, e.g. jewels, land, FD"], [true, "Recurring", "Paid regularly, e.g. SIP, RD, LIC"]].map(([val, label, hint]) => (
                    <button key={String(val)} type="button" onClick={() => setRecurring(val as boolean)} className={cn("rounded-md px-3 py-2 text-left transition", recurring === val ? "bg-white shadow-sm" : "text-zinc-500 hover:text-zinc-800")}>
                        <div className="font-medium">{label as string}</div>
                        <div className="text-[11px] text-zinc-500">{hint as string}</div>
                    </button>
                ))}
            </div>

            {recurring ? (
                <div className="grid grid-cols-2 gap-3">
                    <Field label="Instalment (₹)"><Input inputMode="decimal" value={instalment} onChange={e => setInstalment(e.target.value)} placeholder="5000" /></Field>
                    <Field label="How often">
                        <select className={selectCls} value={interval} onChange={e => setIntervalMonths(Number(e.target.value))}>
                            {INTERVALS.map(i => <option key={i.months} value={i.months}>{i.label}</option>)}
                        </select>
                    </Field>
                    <Field label="Due day" hint="Day of the month, optional"><Input inputMode="numeric" value={dueDay} onChange={e => setDueDay(e.target.value)} placeholder="10" /></Field>
                    <Field label="First instalment"><Input type="month" value={start} onChange={e => setStart(e.target.value)} /></Field>
                    <Field label="Tenure (months)" hint={(() => { const t = num(tenure); const st = fromMonthInput(start); return t && st ? `Last instalment ${format(new Date(endFromTenure(st, Math.round(t))), "MMM yyyy")}` : "Leave empty if it runs on"; })()}>
                        <Input inputMode="numeric" value={tenure} onChange={e => setTenure(e.target.value)} placeholder="60" />
                    </Field>
                    <Field label="Final amount (₹)" hint={(() => { const t = num(tenure); const a = num(instalment); return t && a ? `You put in ${formatINR(Math.ceil(t / interval) * a)}` : "Goal or maturity amount"; })()}>
                        <Input inputMode="decimal" value={target} onChange={e => setTarget(e.target.value)} placeholder="1000000" />
                    </Field>
                </div>
            ) : (
                <div className="grid grid-cols-2 gap-3">
                    <Field label={cat === "FD" ? "Opened on" : "Bought on"}><Input type="date" value={boughtOn} onChange={e => setBoughtOn(e.target.value)} /></Field>
                    {!initial && <Field label="Amount paid (₹)" hint="Optional, adds a Bought entry"><Input inputMode="decimal" value={firstAmount} onChange={e => setFirstAmount(e.target.value)} placeholder="100000" /></Field>}
                    {!initial && unitHint && (
                        <>
                            <Field label="Quantity" hint="Optional"><Input inputMode="decimal" value={firstQty} onChange={e => setFirstQty(e.target.value)} placeholder={cat === "JEWELLERY" ? "20" : "1200"} /></Field>
                            <Field label="Unit"><Input value={firstUnit} onChange={e => setFirstUnit(e.target.value)} placeholder={unitHint} /></Field>
                        </>
                    )}
                </div>
            )}

            <div className="grid grid-cols-2 gap-3">
                {!recurring && <Field label="Final / maturity amount (₹)" hint="Optional"><Input inputMode="decimal" value={target} onChange={e => setTarget(e.target.value)} /></Field>}
                {cat === "JEWELLERY" && (
                    <div className="col-span-2 grid grid-cols-3 gap-3 rounded-lg border border-amber-200 bg-amber-50/50 p-3">
                        <Field label="Metal" hint="For live worth">
                            <select className={selectCls} value={metal} onChange={e => { const v = e.target.value as Metal | ""; setMetal(v); if (v) setPurity(METALS[v].purities[v === "GOLD" ? 1 : 0].value); }}>
                                <option value="">Not metal</option>
                                <option value="GOLD">Gold</option>
                                <option value="SILVER">Silver</option>
                            </select>
                        </Field>
                        {metal && (
                            <>
                                <Field label="Purity">
                                    <select className={selectCls} value={purity} onChange={e => setPurity(Number(e.target.value))}>
                                        {METALS[metal].purities.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                                    </select>
                                </Field>
                                <Field label="Weight (g)" hint="Empty: grams from entries"><Input inputMode="decimal" value={weight} onChange={e => setWeight(e.target.value)} placeholder="500" /></Field>
                            </>
                        )}
                    </div>
                )}
                <Field label="Worth now (₹)" hint={cat === "JEWELLERY" && metal ? "Used only when live rates are unavailable" : "Optional, update any time"}><Input inputMode="decimal" value={value} onChange={e => setValue(e.target.value)} /></Field>
                <Field label={cat === "LAND" ? "Plot / khasra no." : "Account / folio / policy no."}><Input value={reference} onChange={e => setReference(e.target.value)} /></Field>
                {showRate && <Field label="Interest rate (%)"><Input inputMode="decimal" value={rate} onChange={e => setRate(e.target.value)} placeholder="7.1" /></Field>}
                {showRate && <Field label="Matures on"><Input type="date" value={maturity} onChange={e => setMaturity(e.target.value)} /></Field>}
            </div>
            <Field label="Notes"><Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} placeholder="Nominee, where the papers are kept…" /></Field>
            {initial && (
                <label className="inline-flex items-center gap-2 text-sm text-zinc-700">
                    <input type="checkbox" checked={closed} onChange={e => setClosed(e.target.checked)} />
                    Closed (fully sold, matured or stopped). It stays in the history but leaves the checklist.
                </label>
            )}
            {error && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
            <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
                <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save"}</Button>
            </div>
        </form>
    );
}

function InvestmentDetail({ inv, rates, onChange, onEdit, onDeleted }: {
    inv: InvestmentData;
    rates: MetalRates | null;
    onChange: (inv: InvestmentData) => void;
    onEdit: () => void;
    onDeleted: () => void;
}) {
    const liveValue = liveWorth(inv, rates);
    const s = summarise(inv, liveValue);
    const grams = gramsHeld(inv);
    const [entryForm, setEntryForm] = useState<InvestmentEntryData | EntryKind | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    const remove = () => {
        if (!confirm(`Delete "${inv.name}" and all its entries? To keep the history, edit it and mark it Closed instead.`)) return;
        startTransition(async () => {
            const res = await deleteInvestment(inv.id);
            if (res.success) onDeleted(); else setError(res.error);
        });
    };
    const removeEntry = (e: InvestmentEntryData) => {
        if (!confirm("Delete this entry?")) return;
        startTransition(async () => {
            const res = await deleteInvestmentEntry(e.id);
            if (res.success) onChange(res.data); else setError(res.error);
        });
    };

    const facts: [string, string][] = [];
    if (inv.recurring) facts.push(["Instalment", `${formatINR(inv.instalment ?? 0)} ${INTERVALS.find(x => x.months === inv.intervalMonths)?.label.toLowerCase()}${inv.dueDay ? `, due on the ${ordinal(inv.dueDay)}` : ""}`]);
    facts.push([inv.recurring ? "Started" : inv.category === "FD" ? "Opened" : "Bought", format(new Date(inv.startDate), inv.recurring ? "MMM yyyy" : "d MMM yyyy")]);
    if (inv.endDate) facts.push(["Last instalment", `${format(new Date(inv.endDate), "MMM yyyy")} (${tenureMonths(inv.startDate, inv.endDate)} months)`]);
    if (inv.targetAmount) facts.push(["Final amount", formatINR(inv.targetAmount)]);
    if (inv.interestRate !== null) facts.push(["Interest", `${inv.interestRate}%`]);
    if (inv.maturityDate) facts.push(["Matures", format(new Date(inv.maturityDate), "d MMM yyyy")]);
    if (inv.reference) facts.push(["Reference", inv.reference]);
    if (inv.valuedAt && inv.currentValue !== null) facts.push(["Value updated", format(new Date(inv.valuedAt), "d MMM yyyy")]);

    return (
        <div className="grid gap-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                    ["Put in", formatINR(s.invested), ""],
                    ["Sold / withdrawn", formatINR(s.sold), ""],
                    ["Returns received", formatINR(s.income), ""],
                    ["Gain", s.gain === null ? "Add worth now" : `${s.gain >= 0 ? "+" : "−"}${formatINR(Math.abs(s.gain))}`, s.gain === null ? "text-zinc-400 text-base" : s.gain >= 0 ? "text-emerald-700" : "text-red-600"],
                ].map(([label, val, cls]) => (
                    <div key={label} className="rounded-lg border bg-zinc-50/60 p-3">
                        <div className="text-xs text-zinc-500">{label}</div>
                        <div className={cn("text-lg font-semibold tabular-nums", cls)}>{val}</div>
                    </div>
                ))}
            </div>

            <div className="flex flex-wrap items-start justify-between gap-3">
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                    {s.currentValue !== null && <><dt className="text-zinc-500">Worth now</dt><dd className="font-medium">{formatINR(s.currentValue)}{liveValue !== null && rates && inv.metal && grams !== null && <span className="ml-1.5 text-xs font-normal text-zinc-500">live: {grams} g × {Math.round((inv.purity ?? 1) * 1000)} × {formatINR(inv.metal === "GOLD" ? rates.gold : rates.silver)}/g fine</span>}</dd></>}
                    {inv.metal && grams === null && <><dt className="text-zinc-500">Live worth</dt><dd className="text-amber-700">Add the weight (Edit), or grams on a Bought entry</dd></>}
                    {facts.map(([k, v]) => <Fragment key={k}><dt className="text-zinc-500">{k}</dt><dd>{v}</dd></Fragment>)}
                </dl>
                <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={onEdit}><Pencil className="mr-1.5 h-3.5 w-3.5" />Edit</Button>
                    <Button variant="outline" size="sm" onClick={remove} disabled={pending} className="text-red-600 hover:text-red-700"><Trash2 className="mr-1.5 h-3.5 w-3.5" />Delete</Button>
                </div>
            </div>
            {(inv.targetAmount || inv.endDate) && inv.recurring ? <TargetBar inv={inv} /> : null}
            {inv.notes && <p className="whitespace-pre-wrap rounded-lg bg-zinc-50 px-3 py-2 text-sm text-zinc-700">{inv.notes}</p>}

            <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold">Entries</h3>
                    <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => setEntryForm("BUY")}><ArrowUpRight className="mr-1 h-3.5 w-3.5" />Bought</Button>
                        <Button size="sm" variant="outline" onClick={() => setEntryForm("SELL")}><ArrowDownLeft className="mr-1 h-3.5 w-3.5" />Sold</Button>
                        <Button size="sm" variant="outline" onClick={() => setEntryForm("INCOME")}><Coins className="mr-1 h-3.5 w-3.5" />Return received</Button>
                        {inv.recurring && <Button size="sm" variant="outline" onClick={() => setEntryForm("PAYMENT")}><Plus className="mr-1 h-3.5 w-3.5" />Extra payment</Button>}
                    </div>
                </div>

                {entryForm && (
                    <EntryForm
                        investment={inv}
                        initial={typeof entryForm === "string" ? null : entryForm}
                        kind={typeof entryForm === "string" ? entryForm : entryForm.kind}
                        onCancel={() => setEntryForm(null)}
                        onSaved={next => { onChange(next); setEntryForm(null); }}
                    />
                )}
                {error && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

                {inv.entries.length === 0 ? (
                    <div className="rounded-lg border border-dashed p-6 text-center text-sm text-zinc-500">
                        No entries yet. {inv.recurring ? "Tick months on the checklist, or" : ""} add what you bought, sold or received.
                    </div>
                ) : (
                    <ul className="divide-y rounded-lg border">
                        {inv.entries.map(e => {
                            const out = ENTRY_KINDS[e.kind].direction === "out";
                            return (
                                <li key={e.id} className="group flex items-center gap-3 px-3 py-2.5 text-sm">
                                    <span className={cn("rounded-md p-1.5", out ? "bg-emerald-50 text-emerald-700" : "bg-sky-50 text-sky-700")}>
                                        {out ? <ArrowDownLeft className="h-3.5 w-3.5" /> : <ArrowUpRight className="h-3.5 w-3.5" />}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="truncate font-medium">
                                            {e.title || (e.kind === "PAYMENT" && e.periodMonth !== null && e.periodYear !== null ? `Instalment for ${MONTHS[e.periodMonth]} ${e.periodYear}` : ENTRY_KINDS[e.kind].label)}
                                        </div>
                                        <div className="truncate text-xs text-zinc-500">
                                            {ENTRY_KINDS[e.kind].label} · {format(new Date(e.date), "d MMM yyyy")}
                                            {e.quantity !== null && ` · ${e.quantity} ${e.unit}`}
                                            {e.note && ` · ${e.note}`}
                                        </div>
                                    </div>
                                    <div className={cn("font-semibold tabular-nums", out && "text-emerald-700")}>{out ? "+" : ""}{formatINR(e.amount)}</div>
                                    <div className="flex gap-1 opacity-60 group-hover:opacity-100">
                                        <button type="button" onClick={() => setEntryForm(e)} className="rounded p-1 hover:bg-zinc-100" aria-label="Edit entry"><Pencil className="h-3.5 w-3.5" /></button>
                                        <button type="button" onClick={() => removeEntry(e)} disabled={pending} className="rounded p-1 text-red-600 hover:bg-red-50" aria-label="Delete entry"><Trash2 className="h-3.5 w-3.5" /></button>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </div>
    );
}

function EntryForm({ investment, initial, kind: initialKind, onCancel, onSaved }: {
    investment: InvestmentData;
    initial: InvestmentEntryData | null;
    kind: EntryKind;
    onCancel: () => void;
    onSaved: (inv: InvestmentData) => void;
}) {
    const unitHint = investment.category === "JEWELLERY" ? "grams" : investment.category === "LAND" ? "sq ft" : ["STOCKS", "SIP"].includes(investment.category) ? "units" : "";
    const [kind, setKind] = useState<EntryKind>(initialKind);
    const [title, setTitle] = useState(initial?.title ?? "");
    const [date, setDate] = useState(initial ? toDateInput(initial.date) : format(new Date(), "yyyy-MM-dd"));
    const [amount, setAmount] = useState(initial?.amount?.toString() ?? (initialKind === "PAYMENT" ? investment.instalment?.toString() ?? "" : ""));
    const [qty, setQty] = useState(initial?.quantity?.toString() ?? "");
    const [unit, setUnit] = useState(initial?.unit || unitHint);
    const [note, setNote] = useState(initial?.note ?? "");
    const [error, setError] = useState<string | null>(null);
    const [pending, startTransition] = useTransition();

    const placeholder = kind === "SELL"
        ? (investment.category === "JEWELLERY" ? "e.g. Sold old ring" : "e.g. Sold 200 units")
        : kind === "INCOME" ? (investment.category === "LAND" ? "e.g. Rent for March" : "e.g. Interest credited")
            : investment.category === "JEWELLERY" ? "e.g. Gold chain 22K" : investment.category === "LAND" ? "e.g. Registry and stamp duty" : "e.g. Lump sum top-up";

    const submit = () => {
        setError(null);
        const a = num(amount);
        const q = num(qty);
        if (a === null || Number.isNaN(a)) return setError("Enter the amount.");
        if (Number.isNaN(q)) return setError("Quantity must be a number.");
        const iso = fromDateInput(date);
        if (!iso) return setError("Choose the date.");
        startTransition(async () => {
            const res = await saveInvestmentEntry({ id: initial?.id, investmentId: investment.id, kind, date: iso, amount: a, title, quantity: q, unit: q === null ? "" : unit, note });
            if (res.success) onSaved(res.data); else setError(res.error);
        });
    };

    return (
        <form className="grid gap-3 rounded-lg border bg-zinc-50/70 p-3" onSubmit={e => { e.preventDefault(); submit(); }}>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Field label="Kind">
                    <select className={selectCls} value={kind} onChange={e => setKind(e.target.value as EntryKind)}>
                        {ENTRY_KIND_KEYS.filter(k => k !== "PAYMENT" || investment.recurring || initial?.kind === "PAYMENT").map(k => <option key={k} value={k}>{ENTRY_KINDS[k].label}</option>)}
                    </select>
                </Field>
                <Field label="What" className="col-span-2 sm:col-span-3"><Input value={title} onChange={e => setTitle(e.target.value)} placeholder={placeholder} autoFocus /></Field>
                <Field label="Date"><Input type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
                <Field label="Amount (₹)"><Input inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></Field>
                <Field label="Quantity" hint="Optional"><Input inputMode="decimal" value={qty} onChange={e => setQty(e.target.value)} /></Field>
                <Field label="Unit"><Input value={unit} onChange={e => setUnit(e.target.value)} placeholder={unitHint || "grams, units…"} /></Field>
                <Field label="Note" className="col-span-2 sm:col-span-4"><Input value={note} onChange={e => setNote(e.target.value)} placeholder="Shop, bill number, rate per gram…" /></Field>
            </div>
            {error && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
            <div className="flex justify-end gap-2">
                <Button type="button" size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
                <Button type="submit" size="sm" disabled={pending}>{pending ? "Saving…" : initial ? "Save entry" : "Add entry"}</Button>
            </div>
        </form>
    );
}
