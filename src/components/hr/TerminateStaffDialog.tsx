"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, UserX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { HrModal } from "./HrModal";
import { formatRupees } from "./HrStatusBadge";
import { terminateStaff, type HrStaffRecord } from "@/lib/actions/hr-actions";
import {
    TERMINATION_TYPES,
    TERMINATION_TYPE_LABELS,
    type TerminationType,
} from "@/lib/hr-portal";

interface TerminateStaffDialogProps {
    staff: HrStaffRecord;
    defaultExitDate: string;
    estimatedSettlement?: number | null;
    triggerLabel?: string;
    triggerVariant?: "default" | "outline" | "destructive" | "ghost";
    triggerSize?: "default" | "sm" | "lg";
}

export function TerminateStaffDialog({
    staff,
    defaultExitDate,
    estimatedSettlement,
    triggerLabel,
    triggerVariant = "outline",
    triggerSize = "sm",
}: TerminateStaffDialogProps) {
    const router = useRouter();
    const [open, setOpen] = React.useState(false);
    const [saving, setSaving] = React.useState(false);
    const [mode, setMode] = React.useState<"NOTICE_PERIOD" | "TERMINATE_NOW">("TERMINATE_NOW");
    const [lastWorkingDay, setLastWorkingDay] = React.useState(staff.terminatedAt ?? defaultExitDate);
    const [terminationType, setTerminationType] = React.useState<TerminationType>(
        staff.terminationType ?? "VOLUNTARY_RESIGNATION"
    );
    const [reason, setReason] = React.useState(staff.terminationReason ?? "");
    const [exitNotes, setExitNotes] = React.useState(staff.exitNotes ?? "");
    const [rehireEligible, setRehireEligible] = React.useState(staff.rehireEligible);
    const [settlementAmount, setSettlementAmount] = React.useState(
        staff.finalSettlementAmount != null
            ? String(staff.finalSettlementAmount)
            : estimatedSettlement != null
            ? String(Math.max(0, Math.round(estimatedSettlement)))
            : ""
    );
    const [markPaid, setMarkPaid] = React.useState(false);
    const [recordPayment, setRecordPayment] = React.useState(true);
    const [seedExitChecklist, setSeedExitChecklist] = React.useState(true);
    const [confirmName, setConfirmName] = React.useState("");
    const idPrefix = React.useId();
    const fId = (name: string) => `${idPrefix}-${name}`;

    React.useEffect(() => {
        if (open) {
            setMode(staff.status === "NOTICE_PERIOD" ? "TERMINATE_NOW" : "TERMINATE_NOW");
            setLastWorkingDay(staff.terminatedAt ?? defaultExitDate);
            setTerminationType(staff.terminationType ?? "VOLUNTARY_RESIGNATION");
            setReason(staff.terminationReason ?? "");
            setExitNotes(staff.exitNotes ?? "");
            setRehireEligible(staff.rehireEligible);
            setSettlementAmount(
                staff.finalSettlementAmount != null
                    ? String(staff.finalSettlementAmount)
                    : estimatedSettlement != null
                    ? String(Math.max(0, Math.round(estimatedSettlement)))
                    : ""
            );
            setMarkPaid(false);
            setRecordPayment(true);
            setSeedExitChecklist(true);
            setConfirmName("");
        }
    }, [open, staff, defaultExitDate, estimatedSettlement]);

    const nameMatches = confirmName.trim().toLowerCase() === staff.name.trim().toLowerCase();

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formEl = e.currentTarget;
        if (!formEl.checkValidity()) {
            const firstInvalid = formEl.querySelector<HTMLElement>(":invalid");
            firstInvalid?.focus();
            formEl.reportValidity();
            return;
        }
        if (mode === "TERMINATE_NOW" && !nameMatches) {
            toast.error(`Type "${staff.name}" to confirm termination.`);
            document.getElementById(fId("confirmName"))?.focus();
            return;
        }

        setSaving(true);
        const result = await terminateStaff(staff.id, {
            mode,
            lastWorkingDay,
            terminationType,
            terminationReason: reason,
            exitNotes,
            rehireEligible,
            finalSettlementAmount: settlementAmount,
            markSettlementPaid: mode === "TERMINATE_NOW" && markPaid,
            recordAsSalaryPayment: mode === "TERMINATE_NOW" && markPaid && recordPayment,
            seedExitChecklist,
        });
        setSaving(false);

        if (result.success) {
            toast.success(
                mode === "NOTICE_PERIOD"
                    ? `${staff.name} placed on notice period until ${lastWorkingDay}`
                    : `${staff.name} has been terminated / offboarded`
            );
            setOpen(false);
            router.refresh();
        } else {
            toast.error(result.error);
        }
    };

    return (
        <>
            <Button
                type="button"
                variant={triggerVariant}
                size={triggerSize}
                className={
                    triggerVariant === "outline"
                        ? "gap-1.5 border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                        : "gap-1.5"
                }
                onClick={() => setOpen(true)}
            >
                <UserX className="h-4 w-4" />
                {triggerLabel ?? (staff.status === "NOTICE_PERIOD" ? "Finalize Termination" : "Terminate")}
            </Button>

            <HrModal
                open={open}
                onClose={() => setOpen(false)}
                title={`Offboard & Terminate · ${staff.name}`}
                description="Choose notice period or immediate termination, capture the exit reason, and record Full & Final settlement."
                maxWidthClass="max-w-2xl"
            >
                <form onSubmit={handleSubmit} noValidate className="space-y-5">
                    <fieldset className="space-y-2.5">
                        <legend className="text-sm font-medium text-slate-700">Termination Action</legend>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <label
                                htmlFor={fId("mode-notice")}
                                className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3 cursor-pointer has-[:checked]:border-orange-600 has-[:checked]:bg-orange-50/40"
                            >
                                <input
                                    id={fId("mode-notice")}
                                    type="radio"
                                    name="terminationMode"
                                    checked={mode === "NOTICE_PERIOD"}
                                    onChange={() => setMode("NOTICE_PERIOD")}
                                    className="mt-1 accent-orange-600"
                                />
                                <span className="text-sm">
                                    <span className="block font-semibold text-slate-900">Put on Notice Period</span>
                                    <span className="block text-xs text-slate-500 mt-0.5">
                                        Keeps staff active for attendance until their last working day &amp; opens exit checklist.
                                    </span>
                                </span>
                            </label>

                            <label
                                htmlFor={fId("mode-now")}
                                className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3 cursor-pointer has-[:checked]:border-rose-600 has-[:checked]:bg-rose-50/40"
                            >
                                <input
                                    id={fId("mode-now")}
                                    type="radio"
                                    name="terminationMode"
                                    checked={mode === "TERMINATE_NOW"}
                                    onChange={() => setMode("TERMINATE_NOW")}
                                    className="mt-1 accent-rose-600"
                                />
                                <span className="text-sm">
                                    <span className="block font-semibold text-slate-900">Terminate Immediately</span>
                                    <span className="block text-xs text-slate-500 mt-0.5">
                                        Deactivates staff from attendance boards, computes pro-rata pay, and archives profile.
                                    </span>
                                </span>
                            </label>
                        </div>
                    </fieldset>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="hr-field">
                            <label htmlFor={fId("lastWorkingDay")} className="block text-sm font-medium text-slate-700 mb-1">
                                Last working day <span aria-hidden="true" className="text-red-600">*</span>
                            </label>
                            <input
                                id={fId("lastWorkingDay")}
                                name="lastWorkingDay"
                                type="date"
                                required
                                min={staff.joinedAt}
                                value={lastWorkingDay}
                                onChange={e => setLastWorkingDay(e.target.value)}
                                className="hr-control w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                            />
                            <p className="hr-field-error">Choose a valid exit date on or after joining ({staff.joinedAt}).</p>
                        </div>

                        <div className="hr-field">
                            <label htmlFor={fId("terminationType")} className="block text-sm font-medium text-slate-700 mb-1">
                                Separation type <span aria-hidden="true" className="text-red-600">*</span>
                            </label>
                            <select
                                id={fId("terminationType")}
                                name="terminationType"
                                value={terminationType}
                                onChange={e => setTerminationType(e.target.value as TerminationType)}
                                className="hr-control w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                            >
                                {TERMINATION_TYPES.map(t => (
                                    <option key={t} value={t}>
                                        {TERMINATION_TYPE_LABELS[t]}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="hr-field">
                        <label htmlFor={fId("reason")} className="block text-sm font-medium text-slate-700 mb-1">
                            Termination / exit reason <span aria-hidden="true" className="text-red-600">*</span>
                        </label>
                        <textarea
                            id={fId("reason")}
                            name="terminationReason"
                            required
                            minLength={3}
                            rows={2}
                            value={reason}
                            onChange={e => setReason(e.target.value)}
                            placeholder="Document the official reason for separation..."
                            className="hr-control w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                        />
                        <p className="hr-field-error">Please enter at least 3 characters describing the exit reason.</p>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label htmlFor={fId("settlement")} className="block text-sm font-medium text-slate-700 mb-1">
                                Full &amp; Final (F&amp;F) settlement (₹)
                            </label>
                            <input
                                id={fId("settlement")}
                                type="number"
                                step="0.01"
                                value={settlementAmount}
                                onChange={e => setSettlementAmount(e.target.value)}
                                placeholder="Optional F&F amount"
                                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                            />
                            {estimatedSettlement != null && (
                                <p className="mt-1 text-xs text-slate-500">
                                    Estimated earned balance this month: {formatRupees(estimatedSettlement)}
                                </p>
                            )}
                        </div>

                        <div>
                            <label htmlFor={fId("exitNotes")} className="block text-sm font-medium text-slate-700 mb-1">
                                Exit / handover notes
                            </label>
                            <textarea
                                id={fId("exitNotes")}
                                rows={2}
                                value={exitNotes}
                                onChange={e => setExitNotes(e.target.value)}
                                placeholder="Assets returned, deductions, handover person..."
                                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                            />
                        </div>
                    </div>

                    <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-sm">
                        <label htmlFor={fId("rehire")} className="flex items-center gap-2 cursor-pointer">
                            <input
                                id={fId("rehire")}
                                type="checkbox"
                                checked={rehireEligible}
                                onChange={e => setRehireEligible(e.target.checked)}
                                className="h-4 w-4 accent-slate-900"
                            />
                            <span>Eligible for rehire in the future</span>
                        </label>
                        <label htmlFor={fId("seedExit")} className="flex items-center gap-2 cursor-pointer">
                            <input
                                id={fId("seedExit")}
                                type="checkbox"
                                checked={seedExitChecklist}
                                onChange={e => setSeedExitChecklist(e.target.checked)}
                                className="h-4 w-4 accent-slate-900"
                            />
                            <span>Create standard exit &amp; asset recovery checklist (if not already present)</span>
                        </label>
                        {mode === "TERMINATE_NOW" && (
                            <>
                                <label htmlFor={fId("markPaid")} className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        id={fId("markPaid")}
                                        type="checkbox"
                                        checked={markPaid}
                                        onChange={e => setMarkPaid(e.target.checked)}
                                        className="h-4 w-4 accent-slate-900"
                                    />
                                    <span>Mark Full &amp; Final settlement as paid now</span>
                                </label>
                                {markPaid && Number(settlementAmount) > 0 && (
                                    <label htmlFor={fId("recordPayment")} className="ml-6 flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                                        <input
                                            id={fId("recordPayment")}
                                            type="checkbox"
                                            checked={recordPayment}
                                            onChange={e => setRecordPayment(e.target.checked)}
                                            className="h-4 w-4 accent-slate-900"
                                        />
                                        <span>Also record this amount in Staff Payments ledger</span>
                                    </label>
                                )}
                            </>
                        )}
                    </div>

                    {mode === "TERMINATE_NOW" && (
                        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 space-y-2">
                            <div className="flex items-start gap-2 text-xs text-rose-800">
                                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                                <span>
                                    Immediate termination deactivates <b>{staff.name}</b> from daily attendance and stops salary accrual after{" "}
                                    <b>{lastWorkingDay}</b>. Historical attendance and payments are preserved.
                                </span>
                            </div>
                            <div>
                                <label htmlFor={fId("confirmName")} className="block text-xs font-medium text-rose-900 mb-1">
                                    Type <span className="font-bold">{staff.name}</span> to confirm termination
                                </label>
                                <input
                                    id={fId("confirmName")}
                                    type="text"
                                    value={confirmName}
                                    onChange={e => setConfirmName(e.target.value)}
                                    placeholder={staff.name}
                                    className="w-full rounded-md border border-rose-300 bg-white px-3 py-2 text-sm min-h-[42px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
                                />
                            </div>
                        </div>
                    )}

                    <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                        <Button type="button" variant="outline" autoFocus onClick={() => setOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            variant={mode === "TERMINATE_NOW" ? "destructive" : "default"}
                            disabled={saving || (mode === "TERMINATE_NOW" && !nameMatches)}
                        >
                            {saving
                                ? "Processing..."
                                : mode === "NOTICE_PERIOD"
                                ? "Start Notice Period"
                                : "Confirm Termination"}
                        </Button>
                    </div>
                </form>
            </HrModal>
        </>
    );
}
