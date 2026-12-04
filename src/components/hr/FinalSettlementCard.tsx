"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Banknote, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { markFinalSettlementPaid, type HrStaffRecord } from "@/lib/actions/hr-actions";
import type { SettlementEstimate } from "@/lib/hr-portal";
import { formatDateKey, formatRupees } from "./HrStatusBadge";

interface FinalSettlementCardProps {
    staff: HrStaffRecord;
    today: string;
    estimate: SettlementEstimate;
    monthLabel: string;
}

export function FinalSettlementCard({ staff, today, estimate, monthLabel }: FinalSettlementCardProps) {
    const router = useRouter();
    const [amount, setAmount] = React.useState(
        String(
            staff.finalSettlementAmount != null
                ? staff.finalSettlementAmount
                : Math.max(0, Math.round(estimate.finalSettlementTotal))
        )
    );
    const [paidOn, setPaidOn] = React.useState(staff.terminatedAt ?? today);
    const [recordPayment, setRecordPayment] = React.useState(true);
    const [note, setNote] = React.useState("Full & Final settlement");
    const [saving, setSaving] = React.useState(false);

    const handleMarkPaid = async (e: React.FormEvent) => {
        e.preventDefault();
        const numeric = Number(amount);
        if (!Number.isFinite(numeric) || numeric < 0) {
            toast.error("Enter a valid non-negative settlement amount.");
            return;
        }
        setSaving(true);
        const res = await markFinalSettlementPaid(staff.id, numeric, paidOn, recordPayment, note);
        setSaving(false);
        if (res.success) {
            toast.success("Full & Final settlement recorded as paid");
            router.refresh();
        } else {
            toast.error(res.error);
        }
    };

    return (
        <Card className="overflow-hidden">
            <CardHeader className="bg-slate-50/70 border-b px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Banknote className="h-4 w-4 text-slate-600" />
                            Full &amp; Final (F&amp;F) Settlement · {monthLabel}
                        </CardTitle>
                        <CardDescription>
                            Pro-rata earnings up to {formatDateKey(staff.terminatedAt ?? today)} ({estimate.payableDays} of {estimate.daysInMonth} days).
                        </CardDescription>
                    </div>
                    {staff.finalSettlementPaid ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Settled ({formatRupees(staff.finalSettlementAmount ?? 0)})
                        </span>
                    ) : (
                        <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-semibold text-amber-800">
                            Settlement Pending
                        </span>
                    )}
                </div>
            </CardHeader>

            <CardContent className="p-5 space-y-4 text-sm">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <Line label="Pro-rata base salary" value={formatRupees(estimate.proRataBaseSalary)} />
                    <Line label="Attendance deductions" value={estimate.attendanceDeduction > 0 ? `− ${formatRupees(estimate.attendanceDeduction)}` : "—"} tone="text-rose-600" />
                    <Line label="Overtime pay" value={estimate.otPay > 0 ? `+ ${formatRupees(estimate.otPay)}` : "—"} tone="text-indigo-700" />
                    <Line label="Sunday extra pay" value={estimate.sundayPay > 0 ? `+ ${formatRupees(estimate.sundayPay)}` : "—"} tone="text-teal-700" />
                    <Line label="Bonuses recorded" value={estimate.bonusesAlreadyRecorded > 0 ? `+ ${formatRupees(estimate.bonusesAlreadyRecorded)}` : "—"} tone="text-purple-700" />
                    <Line label="Already paid this month" value={estimate.paymentsAlreadyPaid > 0 ? `− ${formatRupees(estimate.paymentsAlreadyPaid)}` : "—"} tone="text-emerald-700" />
                </div>

                <div className="flex items-center justify-between border-t pt-3 text-base font-bold">
                    <span className="text-slate-600 font-medium">Estimated Net F&amp;F Balance</span>
                    <span className="tabular-nums text-slate-900">{formatRupees(estimate.salaryBalanceDue)}</span>
                </div>

                {!staff.finalSettlementPaid && (staff.status === "TERMINATED" || staff.status === "NOTICE_PERIOD") && (
                    <form onSubmit={handleMarkPaid} className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                        <div className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                            Settle Full &amp; Final Payment
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <div>
                                <label htmlFor="fnf-amount" className="block text-xs font-medium text-slate-700 mb-1">
                                    Settlement amount (₹)
                                </label>
                                <input
                                    id="fnf-amount"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    required
                                    value={amount}
                                    onChange={e => setAmount(e.target.value)}
                                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[42px]"
                                />
                            </div>
                            <div>
                                <label htmlFor="fnf-date" className="block text-xs font-medium text-slate-700 mb-1">
                                    Paid on
                                </label>
                                <input
                                    id="fnf-date"
                                    type="date"
                                    required
                                    value={paidOn}
                                    onChange={e => setPaidOn(e.target.value)}
                                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[42px]"
                                />
                            </div>
                            <div>
                                <label htmlFor="fnf-note" className="block text-xs font-medium text-slate-700 mb-1">
                                    Note
                                </label>
                                <input
                                    id="fnf-note"
                                    type="text"
                                    value={note}
                                    onChange={e => setNote(e.target.value)}
                                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[42px]"
                                />
                            </div>
                        </div>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={recordPayment}
                                    onChange={e => setRecordPayment(e.target.checked)}
                                    className="h-4 w-4 accent-slate-900"
                                />
                                <span>Record entry in Staff Payments ledger</span>
                            </label>
                            <Button type="submit" size="sm" disabled={saving}>
                                {saving ? "Saving..." : "Mark F&F Settled"}
                            </Button>
                        </div>
                    </form>
                )}
            </CardContent>
        </Card>
    );
}

function Line({ label, value, tone }: { label: string; value: string; tone?: string }) {
    return (
        <div className="flex justify-between gap-3 rounded-md bg-slate-50 px-3 py-2">
            <span className="text-slate-500">{label}</span>
            <span className={`font-medium tabular-nums ${tone ?? "text-slate-900"}`}>{value}</span>
        </div>
    );
}
