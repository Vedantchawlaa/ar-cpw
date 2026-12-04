import { HR_STATUS_META, type HrStatus } from "@/lib/hr-portal";
import { cn } from "@/lib/utils";

export function HrStatusBadge({ status, className }: { status: HrStatus; className?: string }) {
    const meta = HR_STATUS_META[status] ?? HR_STATUS_META.ACTIVE;
    return (
        <span
            className={cn(
                "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
                meta.badgeClass,
                className
            )}
        >
            {meta.label}
        </span>
    );
}

export function formatRupees(amount: number) {
    return amount.toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
    });
}

export function formatDateKey(key: string | null | undefined) {
    if (!key) return "—";
    return new Date(`${key}T00:00:00Z`).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    });
}
