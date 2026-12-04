"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pencil, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { HrModal } from "./HrModal";
import {
    onboardStaff,
    updateHrProfile,
    type HrProfileInput,
    type HrStaffRecord,
    type OnboardStaffInput,
} from "@/lib/actions/hr-actions";
import {
    DEFAULT_ONBOARDING_CHECKLIST,
    DEPARTMENTS,
    EMPLOYMENT_TYPES,
    EMPLOYMENT_TYPE_LABELS,
    ID_PROOF_TYPES,
    type EmploymentType,
} from "@/lib/hr-portal";

interface OnboardStaffDialogProps {
    staff?: HrStaffRecord;
    defaultJoinedAt: string;
    triggerLabel?: string;
    triggerVariant?: "default" | "outline" | "secondary" | "ghost";
    triggerSize?: "default" | "sm" | "lg";
}

export function OnboardStaffDialog({
    staff,
    defaultJoinedAt,
    triggerLabel,
    triggerVariant = staff ? "outline" : "default",
    triggerSize = staff ? "sm" : "default",
}: OnboardStaffDialogProps) {
    const router = useRouter();
    const [open, setOpen] = React.useState(false);
    const [saving, setSaving] = React.useState(false);
    const [activateMode, setActivateMode] = React.useState<"onboarding" | "active">("onboarding");
    const [seedChecklist, setSeedChecklist] = React.useState(true);
    const [customTasksText, setCustomTasksText] = React.useState("");
    const [employmentType, setEmploymentType] = React.useState<EmploymentType>(staff?.employmentType ?? "FULL_TIME");
    const formRef = React.useRef<HTMLFormElement>(null);
    const idPrefix = React.useId();

    const isEditing = Boolean(staff);

    React.useEffect(() => {
        if (open) {
            setEmploymentType(staff?.employmentType ?? "FULL_TIME");
            setActivateMode("onboarding");
            setSeedChecklist(true);
            setCustomTasksText("");
        }
    }, [open, staff]);

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const formEl = e.currentTarget;
        if (!formEl.checkValidity()) {
            const firstInvalid = formEl.querySelector<HTMLElement>(":invalid");
            firstInvalid?.focus();
            formEl.reportValidity();
            return;
        }

        const fd = new FormData(formEl);
        const baseInput: HrProfileInput = {
            employeeCode: String(fd.get("employeeCode") ?? ""),
            name: String(fd.get("name") ?? ""),
            email: String(fd.get("email") ?? ""),
            phone: String(fd.get("phone") ?? ""),
            department: String(fd.get("department") ?? ""),
            designation: String(fd.get("designation") ?? ""),
            employmentType,
            monthlySalary: String(fd.get("monthlySalary") ?? ""),
            shiftStart: String(fd.get("shiftStart") ?? "10:00"),
            shiftEnd: String(fd.get("shiftEnd") ?? "19:00"),
            otRatePerHour: String(fd.get("otRatePerHour") ?? ""),
            joinedAt: String(fd.get("joinedAt") ?? defaultJoinedAt),
            address: String(fd.get("address") ?? ""),
            emergencyContactName: String(fd.get("emergencyContactName") ?? ""),
            emergencyContactPhone: String(fd.get("emergencyContactPhone") ?? ""),
            idProofType: String(fd.get("idProofType") ?? ""),
            idProofNumber: String(fd.get("idProofNumber") ?? ""),
            bankAccountName: String(fd.get("bankAccountName") ?? ""),
            bankAccountNumber: String(fd.get("bankAccountNumber") ?? ""),
            bankIfsc: String(fd.get("bankIfsc") ?? ""),
            notes: String(fd.get("notes") ?? ""),
        };

        setSaving(true);
        if (isEditing && staff) {
            const result = await updateHrProfile(staff.id, baseInput);
            setSaving(false);
            if (result.success) {
                toast.success(`Updated HR profile for ${baseInput.name}`);
                setOpen(false);
                router.refresh();
            } else {
                toast.error(result.error);
            }
            return;
        }

        const customTasks = customTasksText
            .split("\n")
            .map(t => t.trim())
            .filter(Boolean);

        const onboardInput: OnboardStaffInput = {
            ...baseInput,
            activateImmediately: activateMode === "active",
            seedDefaultChecklist: seedChecklist,
            customTasks,
        };

        const result = await onboardStaff(onboardInput);
        setSaving(false);
        if (result.success) {
            toast.success(
                activateMode === "active"
                    ? `${baseInput.name} (${result.employeeCode}) onboarded & activated`
                    : `Onboarding started for ${baseInput.name} (${result.employeeCode})`
            );
            setOpen(false);
            router.refresh();
        } else {
            toast.error(result.error);
        }
    };

    const fId = (name: string) => `${idPrefix}-${name}`;

    return (
        <>
            <Button
                type="button"
                variant={triggerVariant}
                size={triggerSize}
                className="gap-2"
                onClick={() => setOpen(true)}
            >
                {isEditing ? <Pencil className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                {triggerLabel ?? (isEditing ? "Edit HR Profile" : "Onboard Staff")}
            </Button>

            <HrModal
                open={open}
                onClose={() => setOpen(false)}
                title={isEditing ? `Edit HR Profile · ${staff?.name}` : "Onboard New Staff Member"}
                description={
                    isEditing
                        ? "Update role, compensation, contact, KYC, and payroll bank details."
                        : "Create an employee profile, assign compensation & shift rules, and launch their onboarding checklist."
                }
                maxWidthClass="max-w-3xl"
            >
                <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-6">
                    <fieldset className="space-y-4 rounded-lg border border-slate-200 p-4">
                        <legend className="px-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
                            Identity &amp; Contact
                        </legend>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <div className="hr-field sm:col-span-2">
                                <label htmlFor={fId("name")} className="block text-sm font-medium text-slate-700 mb-1">
                                    Full name <span aria-hidden="true" className="text-red-600">*</span>
                                </label>
                                <input
                                    id={fId("name")}
                                    name="name"
                                    type="text"
                                    required
                                    autoComplete="name"
                                    autoFocus
                                    defaultValue={staff?.name ?? ""}
                                    className="hr-control w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                                />
                                <p className="hr-field-error">Please enter the staff member&apos;s full name.</p>
                            </div>
                            <div className="hr-field">
                                <label htmlFor={fId("employeeCode")} className="block text-sm font-medium text-slate-700 mb-1">
                                    Employee code
                                </label>
                                <input
                                    id={fId("employeeCode")}
                                    name="employeeCode"
                                    type="text"
                                    placeholder="Auto (e.g. EMP-001)"
                                    defaultValue={staff?.employeeCode ?? ""}
                                    autoCapitalize="characters"
                                    spellCheck={false}
                                    className="hr-control w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="hr-field">
                                <label htmlFor={fId("phone")} className="block text-sm font-medium text-slate-700 mb-1">
                                    Phone number
                                </label>
                                <input
                                    id={fId("phone")}
                                    name="phone"
                                    type="tel"
                                    autoComplete="tel"
                                    defaultValue={staff?.phone ?? ""}
                                    placeholder="+91 98..."
                                    className="hr-control w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                                />
                            </div>
                            <div className="hr-field">
                                <label htmlFor={fId("email")} className="block text-sm font-medium text-slate-700 mb-1">
                                    Email address
                                </label>
                                <input
                                    id={fId("email")}
                                    name="email"
                                    type="email"
                                    autoComplete="email"
                                    defaultValue={staff?.email ?? ""}
                                    placeholder="staff@company.com"
                                    className="hr-control w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                                />
                                <p className="hr-field-error">Enter a valid email address.</p>
                            </div>
                        </div>

                        <div className="hr-field">
                            <label htmlFor={fId("address")} className="block text-sm font-medium text-slate-700 mb-1">
                                Residential address
                            </label>
                            <textarea
                                id={fId("address")}
                                name="address"
                                rows={2}
                                autoComplete="street-address"
                                defaultValue={staff?.address ?? ""}
                                className="hr-control w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                            />
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                                <label htmlFor={fId("emergencyContactName")} className="block text-sm font-medium text-slate-700 mb-1">
                                    Emergency contact name
                                </label>
                                <input
                                    id={fId("emergencyContactName")}
                                    name="emergencyContactName"
                                    type="text"
                                    defaultValue={staff?.emergencyContactName ?? ""}
                                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                                />
                            </div>
                            <div>
                                <label htmlFor={fId("emergencyContactPhone")} className="block text-sm font-medium text-slate-700 mb-1">
                                    Emergency contact phone
                                </label>
                                <input
                                    id={fId("emergencyContactPhone")}
                                    name="emergencyContactPhone"
                                    type="tel"
                                    defaultValue={staff?.emergencyContactPhone ?? ""}
                                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                                />
                            </div>
                        </div>
                    </fieldset>

                    <fieldset className="space-y-4 rounded-lg border border-slate-200 p-4">
                        <legend className="px-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
                            Role, Shift &amp; Compensation
                        </legend>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                                <label htmlFor={fId("department")} className="block text-sm font-medium text-slate-700 mb-1">
                                    Department
                                </label>
                                <select
                                    id={fId("department")}
                                    name="department"
                                    defaultValue={staff?.department ?? ""}
                                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                                >
                                    <option value="">Select department</option>
                                    {DEPARTMENTS.map(dept => (
                                        <option key={dept} value={dept}>
                                            {dept}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label htmlFor={fId("designation")} className="block text-sm font-medium text-slate-700 mb-1">
                                    Designation / Role
                                </label>
                                <input
                                    id={fId("designation")}
                                    name="designation"
                                    type="text"
                                    placeholder="e.g. Senior Fitter, Sales Executive"
                                    defaultValue={staff?.designation ?? ""}
                                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                                />
                            </div>
                        </div>

                        <fieldset className="space-y-2">
                            <legend className="text-sm font-medium text-slate-700">Employment type</legend>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {EMPLOYMENT_TYPES.map(type => {
                                    const radioId = fId(`emp-${type}`);
                                    return (
                                        <label
                                            key={type}
                                            htmlFor={radioId}
                                            className="flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2.5 text-sm cursor-pointer hover:bg-slate-50 has-[:checked]:border-slate-900 has-[:checked]:bg-slate-50 has-[:checked]:font-medium"
                                        >
                                            <input
                                                id={radioId}
                                                type="radio"
                                                name="employmentType"
                                                value={type}
                                                checked={employmentType === type}
                                                onChange={() => setEmploymentType(type)}
                                                className="accent-slate-900"
                                            />
                                            <span>{EMPLOYMENT_TYPE_LABELS[type]}</span>
                                        </label>
                                    );
                                })}
                            </div>
                        </fieldset>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <div className="hr-field">
                                <label htmlFor={fId("monthlySalary")} className="block text-sm font-medium text-slate-700 mb-1">
                                    Monthly salary (₹) <span aria-hidden="true" className="text-red-600">*</span>
                                </label>
                                <input
                                    id={fId("monthlySalary")}
                                    name="monthlySalary"
                                    type="number"
                                    min="0"
                                    step="1"
                                    required
                                    defaultValue={staff?.monthlySalary ?? ""}
                                    className="hr-control w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                                />
                                <p className="hr-field-error">Enter a valid monthly salary (0 or higher).</p>
                            </div>
                            <div className="hr-field">
                                <label htmlFor={fId("joinedAt")} className="block text-sm font-medium text-slate-700 mb-1">
                                    Joining date <span aria-hidden="true" className="text-red-600">*</span>
                                </label>
                                <input
                                    id={fId("joinedAt")}
                                    name="joinedAt"
                                    type="date"
                                    required
                                    defaultValue={staff?.joinedAt ?? defaultJoinedAt}
                                    className="hr-control w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                                />
                                <p className="hr-field-error">Select a joining date.</p>
                            </div>
                            <div>
                                <label htmlFor={fId("otRatePerHour")} className="block text-sm font-medium text-slate-700 mb-1">
                                    OT rate / hour (₹)
                                </label>
                                <input
                                    id={fId("otRatePerHour")}
                                    name="otRatePerHour"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    placeholder="Auto from shift"
                                    defaultValue={staff?.otRatePerHour ?? ""}
                                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="hr-field">
                                <label htmlFor={fId("shiftStart")} className="block text-sm font-medium text-slate-700 mb-1">
                                    Shift start <span aria-hidden="true" className="text-red-600">*</span>
                                </label>
                                <input
                                    id={fId("shiftStart")}
                                    name="shiftStart"
                                    type="time"
                                    required
                                    defaultValue={staff?.shiftStart ?? "10:00"}
                                    className="hr-control w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                                />
                            </div>
                            <div className="hr-field">
                                <label htmlFor={fId("shiftEnd")} className="block text-sm font-medium text-slate-700 mb-1">
                                    Shift end <span aria-hidden="true" className="text-red-600">*</span>
                                </label>
                                <input
                                    id={fId("shiftEnd")}
                                    name="shiftEnd"
                                    type="time"
                                    required
                                    defaultValue={staff?.shiftEnd ?? "19:00"}
                                    className="hr-control w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                                />
                            </div>
                        </div>
                    </fieldset>

                    <fieldset className="space-y-4 rounded-lg border border-slate-200 p-4">
                        <legend className="px-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
                            KYC &amp; Payroll Bank Details
                        </legend>
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                                <label htmlFor={fId("idProofType")} className="block text-sm font-medium text-slate-700 mb-1">
                                    ID proof type
                                </label>
                                <select
                                    id={fId("idProofType")}
                                    name="idProofType"
                                    defaultValue={staff?.idProofType ?? ""}
                                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                                >
                                    <option value="">Select document</option>
                                    {ID_PROOF_TYPES.map(t => (
                                        <option key={t} value={t}>
                                            {t}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label htmlFor={fId("idProofNumber")} className="block text-sm font-medium text-slate-700 mb-1">
                                    ID proof number
                                </label>
                                <input
                                    id={fId("idProofNumber")}
                                    name="idProofNumber"
                                    type="text"
                                    spellCheck={false}
                                    defaultValue={staff?.idProofNumber ?? ""}
                                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                            <div>
                                <label htmlFor={fId("bankAccountName")} className="block text-sm font-medium text-slate-700 mb-1">
                                    Bank account holder
                                </label>
                                <input
                                    id={fId("bankAccountName")}
                                    name="bankAccountName"
                                    type="text"
                                    defaultValue={staff?.bankAccountName ?? ""}
                                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                                />
                            </div>
                            <div>
                                <label htmlFor={fId("bankAccountNumber")} className="block text-sm font-medium text-slate-700 mb-1">
                                    Account number
                                </label>
                                <input
                                    id={fId("bankAccountNumber")}
                                    name="bankAccountNumber"
                                    type="text"
                                    inputMode="numeric"
                                    spellCheck={false}
                                    defaultValue={staff?.bankAccountNumber ?? ""}
                                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                                />
                            </div>
                            <div>
                                <label htmlFor={fId("bankIfsc")} className="block text-sm font-medium text-slate-700 mb-1">
                                    IFSC code
                                </label>
                                <input
                                    id={fId("bankIfsc")}
                                    name="bankIfsc"
                                    type="text"
                                    autoCapitalize="characters"
                                    spellCheck={false}
                                    defaultValue={staff?.bankIfsc ?? ""}
                                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                                />
                            </div>
                        </div>

                        <div>
                            <label htmlFor={fId("notes")} className="block text-sm font-medium text-slate-700 mb-1">
                                HR notes
                            </label>
                            <textarea
                                id={fId("notes")}
                                name="notes"
                                rows={2}
                                defaultValue={staff?.notes ?? ""}
                                placeholder="Additional terms, probation period, tool kit issued..."
                                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                            />
                        </div>
                    </fieldset>

                    {!isEditing && (
                        <fieldset className="space-y-4 rounded-lg border border-amber-200 bg-amber-50/40 p-4">
                            <legend className="px-1.5 text-xs font-semibold uppercase tracking-wider text-amber-800">
                                Onboarding Options
                            </legend>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <label
                                    htmlFor={fId("mode-onboarding")}
                                    className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3 cursor-pointer has-[:checked]:border-amber-600 has-[:checked]:ring-1 has-[:checked]:ring-amber-600"
                                >
                                    <input
                                        id={fId("mode-onboarding")}
                                        type="radio"
                                        name="onboardMode"
                                        checked={activateMode === "onboarding"}
                                        onChange={() => setActivateMode("onboarding")}
                                        className="mt-1 accent-amber-600"
                                    />
                                    <span className="text-sm">
                                        <span className="block font-semibold text-slate-900">Start in Onboarding</span>
                                        <span className="block text-xs text-slate-500 mt-0.5">
                                            Complete KYC &amp; induction tasks first before appearing on daily attendance.
                                        </span>
                                    </span>
                                </label>
                                <label
                                    htmlFor={fId("mode-active")}
                                    className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3 cursor-pointer has-[:checked]:border-emerald-600 has-[:checked]:ring-1 has-[:checked]:ring-emerald-600"
                                >
                                    <input
                                        id={fId("mode-active")}
                                        type="radio"
                                        name="onboardMode"
                                        checked={activateMode === "active"}
                                        onChange={() => setActivateMode("active")}
                                        className="mt-1 accent-emerald-600"
                                    />
                                    <span className="text-sm">
                                        <span className="block font-semibold text-slate-900">Onboard &amp; Activate Now</span>
                                        <span className="block text-xs text-slate-500 mt-0.5">
                                            Immediately marks staff Active on attendance &amp; payroll boards.
                                        </span>
                                    </span>
                                </label>
                            </div>

                            <label htmlFor={fId("seedChecklist")} className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                                <input
                                    id={fId("seedChecklist")}
                                    type="checkbox"
                                    checked={seedChecklist}
                                    onChange={e => setSeedChecklist(e.target.checked)}
                                    className="h-4 w-4 accent-slate-900"
                                />
                                <span>
                                    Include standard onboarding checklist ({DEFAULT_ONBOARDING_CHECKLIST.length} tasks)
                                </span>
                            </label>

                            <div>
                                <label htmlFor={fId("customTasks")} className="block text-sm font-medium text-slate-700 mb-1">
                                    Extra onboarding tasks (optional, one per line)
                                </label>
                                <textarea
                                    id={fId("customTasks")}
                                    rows={2}
                                    value={customTasksText}
                                    onChange={e => setCustomTasksText(e.target.value)}
                                    placeholder="e.g. Issue store keys&#10;Assign bike/travel allowance"
                                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                                />
                            </div>
                        </fieldset>
                    )}

                    <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                        <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={saving}>
                            {saving
                                ? "Saving..."
                                : isEditing
                                ? "Save Changes"
                                : activateMode === "active"
                                ? "Onboard & Activate"
                                : "Start Onboarding"}
                        </Button>
                    </div>
                </form>
            </HrModal>
        </>
    );
}
