"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { HrModal } from "./HrModal";
import { rehireStaff, type HrStaffRecord } from "@/lib/actions/hr-actions";
import { DEPARTMENTS, EMPLOYMENT_TYPES, EMPLOYMENT_TYPE_LABELS, type EmploymentType } from "@/lib/hr-portal";

interface RehireStaffDialogProps {
    staff: HrStaffRecord;
    defaultJoinedAt: string;
}

export function RehireStaffDialog({ staff, defaultJoinedAt }: RehireStaffDialogProps) {
    const router = useRouter();
    const [open, setOpen] = React.useState(false);
    const [saving, setSaving] = React.useState(false);
    const [joinedAt, setJoinedAt] = React.useState(defaultJoinedAt);
    const [monthlySalary, setMonthlySalary] = React.useState(String(staff.monthlySalary));
    const [department, setDepartment] = React.useState(staff.department ?? "");
    const [designation, setDesignation] = React.useState(staff.designation ?? "");
    const [employmentType, setEmploymentType] = React.useState<EmploymentType>(staff.employmentType);
    const [startInOnboarding, setStartInOnboarding] = React.useState(false);
    const [note, setNote] = React.useState("");
    const idPrefix = React.useId();
    const fId = (name: string) => `${idPrefix}-${name}`;

    React.useEffect(() => {
        if (open) {
            setJoinedAt(defaultJoinedAt);
            setMonthlySalary(String(staff.monthlySalary));
            setDepartment(staff.department ?? "");
            setDesignation(staff.designation ?? "");
            setEmploymentType(staff.employmentType);
            setStartInOnboarding(false);
            setNote("");
        }
    }, [open, staff, defaultJoinedAt]);

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setSaving(true);
        const result = await rehireStaff(staff.id, {
            joinedAt,
            monthlySalary,
            department,
            designation,
            employmentType,
            startInOnboarding,
            note,
        });
        setSaving(false);

        if (result.success) {
            toast.success(`${staff.name} reactivated`);
            setOpen(false);
            router.refresh();
        } else {
            toast.error(result.error);
        }
    };

    return (
        <>
            <Button type="button" variant="outline" size="sm" className="gap-1.5 text-emerald-700 border-emerald-200 hover:bg-emerald-50" onClick={() => setOpen(true)}>
                <RotateCcw className="h-4 w-4" />
                Rehire / Reactivate
            </Button>

            <HrModal
                open={open}
                onClose={() => setOpen(false)}
                title={`Rehire / Reactivate · ${staff.name}`}
                description={
                    staff.rehireEligible
                        ? "Restore this employee to active status with an updated joining date and terms."
                        : "Note: This employee was previously marked as not eligible for rehire."
                }
                maxWidthClass="max-w-lg"
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    {!staff.rehireEligible && (
                        <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                            Previous exit record flagged <b>{staff.name}</b> as <b>not rehire-eligible</b>
                            {staff.terminationReason ? ` (${staff.terminationReason})` : ""}. Proceed only with management approval.
                        </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label htmlFor={fId("joinedAt")} className="block text-sm font-medium text-slate-700 mb-1">
                                Re-joining date
                            </label>
                            <input
                                id={fId("joinedAt")}
                                type="date"
                                required
                                value={joinedAt}
                                onChange={e => setJoinedAt(e.target.value)}
                                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px]"
                            />
                        </div>
                        <div>
                            <label htmlFor={fId("salary")} className="block text-sm font-medium text-slate-700 mb-1">
                                Monthly salary (₹)
                            </label>
                            <input
                                id={fId("salary")}
                                type="number"
                                min="0"
                                required
                                value={monthlySalary}
                                onChange={e => setMonthlySalary(e.target.value)}
                                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px]"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label htmlFor={fId("dept")} className="block text-sm font-medium text-slate-700 mb-1">
                                Department
                            </label>
                            <select
                                id={fId("dept")}
                                value={department}
                                onChange={e => setDepartment(e.target.value)}
                                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px]"
                            >
                                <option value="">Select department</option>
                                {DEPARTMENTS.map(d => (
                                    <option key={d} value={d}>{d}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label htmlFor={fId("desig")} className="block text-sm font-medium text-slate-700 mb-1">
                                Designation
                            </label>
                            <input
                                id={fId("desig")}
                                type="text"
                                value={designation}
                                onChange={e => setDesignation(e.target.value)}
                                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px]"
                            />
                        </div>
                    </div>

                    <div>
                        <label htmlFor={fId("type")} className="block text-sm font-medium text-slate-700 mb-1">
                            Employment type
                        </label>
                        <select
                            id={fId("type")}
                            value={employmentType}
                            onChange={e => setEmploymentType(e.target.value as EmploymentType)}
                            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px]"
                        >
                            {EMPLOYMENT_TYPES.map(t => (
                                <option key={t} value={t}>{EMPLOYMENT_TYPE_LABELS[t]}</option>
                            ))}
                        </select>
                    </div>

                    <label htmlFor={fId("reOnboard")} className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                        <input
                            id={fId("reOnboard")}
                            type="checkbox"
                            checked={startInOnboarding}
                            onChange={e => setStartInOnboarding(e.target.checked)}
                            className="h-4 w-4 accent-slate-900"
                        />
                        <span>Run fresh onboarding checklist before activating</span>
                    </label>

                    <div>
                        <label htmlFor={fId("note")} className="block text-sm font-medium text-slate-700 mb-1">
                            Reactivation note
                        </label>
                        <input
                            id={fId("note")}
                            type="text"
                            value={note}
                            onChange={e => setNote(e.target.value)}
                            placeholder="Optional note for audit trail"
                            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px]"
                        />
                    </div>

                    <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                        <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={saving}>
                            {saving ? "Reactivating..." : "Confirm Reactivation"}
                        </Button>
                    </div>
                </form>
            </HrModal>
        </>
    );
}
