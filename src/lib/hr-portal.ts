// Pure helpers for the HR Portal (onboarding, offboarding/termination, checklists, and F&F settlement).
// No DB or framework imports so all logic can be unit-tested directly.

import type { SalarySummary } from "./staff-attendance";

export const HR_STATUSES = ["ONBOARDING", "ACTIVE", "NOTICE_PERIOD", "TERMINATED"] as const;
export type HrStatus = (typeof HR_STATUSES)[number];

export const HR_STATUS_META: Record<HrStatus, { label: string; badgeClass: string; description: string }> = {
    ONBOARDING: {
        label: "Onboarding",
        badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
        description: "Documentation and induction in progress before full activation.",
    },
    ACTIVE: {
        label: "Active",
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
        description: "Actively employed and included on the daily attendance board.",
    },
    NOTICE_PERIOD: {
        label: "Notice Period",
        badgeClass: "bg-orange-50 text-orange-800 border-orange-200",
        description: "Serving notice period; offboarding checklist underway until last working day.",
    },
    TERMINATED: {
        label: "Terminated",
        badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
        description: "Exited staff; removed from active attendance while preserving history & settlement.",
    },
};

export const EMPLOYMENT_TYPES = ["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
    FULL_TIME: "Full-time",
    PART_TIME: "Part-time",
    CONTRACT: "Contract",
    INTERN: "Intern / Trainee",
};

export const DEPARTMENTS = [
    "Sales",
    "Tailoring & Stitching",
    "Installation & Fitters",
    "Store & Operations",
    "Accounts",
    "Management",
    "Other",
] as const;

export const ID_PROOF_TYPES = ["Aadhaar", "PAN", "Passport", "Driving License", "Voter ID"] as const;

export const TERMINATION_TYPES = [
    "VOLUNTARY_RESIGNATION",
    "INVOLUNTARY_TERMINATION",
    "END_OF_CONTRACT",
    "RETIREMENT",
    "MUTUAL_SEPARATION",
] as const;
export type TerminationType = (typeof TERMINATION_TYPES)[number];

export const TERMINATION_TYPE_LABELS: Record<TerminationType, string> = {
    VOLUNTARY_RESIGNATION: "Voluntary Resignation",
    INVOLUNTARY_TERMINATION: "Involuntary Termination",
    END_OF_CONTRACT: "End of Contract",
    RETIREMENT: "Retirement",
    MUTUAL_SEPARATION: "Mutual Separation",
};

export const CHECKLIST_PHASES = ["ONBOARDING", "TERMINATION"] as const;
export type ChecklistPhase = (typeof CHECKLIST_PHASES)[number];

export interface ChecklistTemplateItem {
    category: string;
    title: string;
}

export const DEFAULT_ONBOARDING_CHECKLIST: ChecklistTemplateItem[] = [
    { category: "Documents & KYC", title: "Collect government ID proof & address verification" },
    { category: "Documents & KYC", title: "Sign employment agreement & company policy acknowledgement" },
    { category: "Payroll & Bank", title: "Verify bank account details & IFSC for salary transfer" },
    { category: "Payroll & Bank", title: "Confirm monthly salary, shift timings & OT terms" },
    { category: "Induction & Access", title: "Brief on attendance punch-in/out rules & leave policy" },
    { category: "Induction & Access", title: "Issue uniform, ID badge, keys, or required tools" },
    { category: "Induction & Access", title: "Complete role & safety orientation with supervisor" },
];

export const DEFAULT_TERMINATION_CHECKLIST: ChecklistTemplateItem[] = [
    { category: "Handover", title: "Complete work handover & pending customer/job notes" },
    { category: "Assets & Access", title: "Collect company keys, tools, uniform, and ID badge" },
    { category: "Assets & Access", title: "Revoke CRM, app, email, and premises access" },
    { category: "Attendance & Payroll", title: "Verify final attendance, leaves, and overtime records" },
    { category: "Full & Final", title: "Calculate & approve Full and Final (F&F) settlement" },
    { category: "Full & Final", title: "Conduct exit discussion & archive relieving record" },
];

export function isStaffActiveForStatus(status: HrStatus): boolean {
    return status === "ACTIVE" || status === "NOTICE_PERIOD";
}

/** Formats a sequential employee code like EMP-001. */
export function formatEmployeeCode(num: number): string {
    return `EMP-${String(Math.max(1, Math.floor(num))).padStart(3, "0")}`;
}

/** Finds the next sequential EMP-XXX code given existing employee codes. */
export function nextEmployeeCode(existingCodes: Array<string | null | undefined>): string {
    let max = 0;
    for (const code of existingCodes) {
        if (!code) continue;
        const match = code.trim().toUpperCase().match(/^EMP-(\d+)$/);
        if (match) {
            const n = Number(match[1]);
            if (Number.isFinite(n) && n > max) max = n;
        }
    }
    return formatEmployeeCode(max + 1);
}

export function checklistProgress(items: ReadonlyArray<{ completed: boolean }>) {
    const total = items.length;
    const completed = items.filter(i => i.completed).length;
    const pending = total - completed;
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
    return { total, completed, pending, percent };
}

function round2(n: number): number {
    return Math.round(n * 100) / 100;
}

export interface SettlementEstimateInput {
    summary: SalarySummary;
    payments: ReadonlyArray<{ type: string; amount: number }>;
    severanceOrNoticePay?: number;
    otherDeductions?: number;
}

export interface SettlementEstimate {
    proRataBaseSalary: number;
    payableDays: number;
    daysInMonth: number;
    attendanceDeduction: number;
    otPay: number;
    sundayPay: number;
    earnedNetSalary: number;
    bonusesAlreadyRecorded: number;
    paymentsAlreadyPaid: number;
    salaryBalanceDue: number;
    severanceOrNoticePay: number;
    otherDeductions: number;
    finalSettlementTotal: number;
}

/**
 * Estimates Full & Final (F&F) settlement from a staff member's pro-rata monthly salary summary
 * and payments/bonuses recorded in that month.
 */
export function estimateFinalSettlement(input: SettlementEstimateInput): SettlementEstimate {
    const { summary, payments } = input;
    const bonus = round2(payments.filter(e => e.type === "BONUS").reduce((t, e) => t + e.amount, 0));
    const paid = round2(payments.filter(e => e.type !== "BONUS").reduce((t, e) => t + e.amount, 0));
    const totalPay = round2(summary.netSalary + bonus);
    const balance = round2(totalPay - paid);
    const severance = round2(Math.max(0, input.severanceOrNoticePay ?? 0));
    const extraDed = round2(Math.max(0, input.otherDeductions ?? 0));

    return {
        proRataBaseSalary: summary.baseSalary,
        payableDays: summary.payableDays,
        daysInMonth: summary.daysInMonth,
        attendanceDeduction: summary.deduction,
        otPay: summary.otPay,
        sundayPay: summary.sundayPay,
        earnedNetSalary: summary.netSalary,
        bonusesAlreadyRecorded: bonus,
        paymentsAlreadyPaid: paid,
        salaryBalanceDue: balance,
        severanceOrNoticePay: severance,
        otherDeductions: extraDed,
        finalSettlementTotal: round2(balance + severance - extraDed),
    };
}
