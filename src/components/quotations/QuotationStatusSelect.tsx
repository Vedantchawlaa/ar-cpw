"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { updateOrderStatus } from "@/lib/actions/quotation-actions";

const QUOTATION_STATUSES = [
    { value: "DRAFT", label: "Draft (Estimate)" },
    { value: "SENT", label: "Estimate Sent" },
    { value: "ACCEPTED", label: "Accepted" },
    { value: "SALE", label: "Confirmed Order (Sale)" },
    { value: "IN_PROGRESS", label: "In Progress" },
    { value: "COMPLETED", label: "Completed" },
    { value: "DELIVERED", label: "Delivered" },
    { value: "CANCELLED", label: "Cancelled" },
] as const;

interface QuotationStatusSelectProps {
    quotationId: string;
    currentStatus: string;
    deadline?: string | Date | null;
    onUpdated?: (nextStatus: string) => void;
}

export function QuotationStatusSelect({
    quotationId,
    currentStatus,
    deadline,
    onUpdated,
}: QuotationStatusSelectProps) {
    const router = useRouter();
    const [status, setStatus] = useState(currentStatus || "DRAFT");
    const [saving, setSaving] = useState(false);

    const handleChange = async (nextStatus: string) => {
        const previous = status;
        setStatus(nextStatus);
        setSaving(true);
        const res = await updateOrderStatus(quotationId, nextStatus, deadline ?? undefined);
        setSaving(false);

        if (res.success) {
            toast.success(`Status updated to ${nextStatus.replace(/_/g, " ")}`);
            onUpdated?.(nextStatus);
            router.refresh();
        } else {
            setStatus(previous);
            toast.error(res.error || "Failed to update status");
        }
    };

    return (
        <select
            aria-label="Order status"
            disabled={saving}
            value={status}
            onChange={(e) => handleChange(e.target.value)}
            className="h-8 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50"
        >
            {QUOTATION_STATUSES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                    {opt.label}
                </option>
            ))}
        </select>
    );
}
