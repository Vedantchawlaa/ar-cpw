// Pure helpers for linking showroom estimates (Quotation) to user accounts and mapping order tracking stages.
// No DB or framework imports so all matching rules can be unit tested directly.

export function normalizeEstimateId(value: string): string {
    return value.trim().replace(/^#+/, "").replace(/\s+/g, "").toUpperCase();
}

export function normalizePhoneKey(phone: string | null | undefined): string {
    if (!phone) return "";
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) return "";
    return digits.slice(-10);
}

export function normalizePersonName(name: string | null | undefined): string {
    if (!name) return "";
    return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export interface EstimateLeadContact {
    name: string;
    phone: string;
    altPhone?: string | null;
    whatsapp?: string | null;
}

/**
 * Verifies that both the phone number (matching primary, alt, or WhatsApp on the lead)
 * and the customer name match the estimate's lead record before linking.
 */
export function matchesEstimateOwner(
    lead: EstimateLeadContact | null | undefined,
    inputName: string,
    inputPhone: string
): boolean {
    if (!lead) return false;
    const reqPhone = normalizePhoneKey(inputPhone);
    const reqName = normalizePersonName(inputName);
    if (!reqPhone || reqName.length < 2) return false;

    const leadPhones = [lead.phone, lead.altPhone, lead.whatsapp]
        .map(normalizePhoneKey)
        .filter(Boolean);
    if (!leadPhones.includes(reqPhone)) return false;

    const leadName = normalizePersonName(lead.name);
    if (!leadName) return false;
    if (leadName === reqName) return true;
    if (reqName.length >= 3 && (leadName.includes(reqName) || reqName.includes(leadName))) {
        return true;
    }
    return false;
}

export type EstimateTrackingStage = "confirmed" | "in_progress" | "completed" | "delivered" | "cancelled";

export const ESTIMATE_TRACKING_STEPS: Array<{ key: Exclude<EstimateTrackingStage, "cancelled">; label: string }> = [
    { key: "confirmed", label: "Estimate Confirmed" },
    { key: "in_progress", label: "In Progress" },
    { key: "completed", label: "Ready / Completed" },
    { key: "delivered", label: "Delivered & Installed" },
];

export function mapQuotationStatusToTrackingStage(status: string | null | undefined): {
    stage: EstimateTrackingStage;
    stepIndex: number;
    badgeLabel: string;
    badgeClass: string;
} {
    const raw = String(status || "DRAFT").trim().toUpperCase();
    if (raw === "CANCELLED") {
        return {
            stage: "cancelled",
            stepIndex: -1,
            badgeLabel: "Cancelled",
            badgeClass: "bg-red-50 text-red-700 border-red-200",
        };
    }
    if (raw === "DELIVERED") {
        return {
            stage: "delivered",
            stepIndex: 3,
            badgeLabel: "Delivered",
            badgeClass: "bg-green-50 text-green-700 border-green-200",
        };
    }
    if (raw === "COMPLETED") {
        return {
            stage: "completed",
            stepIndex: 2,
            badgeLabel: "Completed",
            badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
        };
    }
    if (raw === "IN_PROGRESS") {
        return {
            stage: "in_progress",
            stepIndex: 1,
            badgeLabel: "In Progress",
            badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
        };
    }
    if (raw === "SALE" || raw === "ACCEPTED") {
        return {
            stage: "confirmed",
            stepIndex: 0,
            badgeLabel: raw === "SALE" ? "Confirmed Order" : "Accepted",
            badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
        };
    }
    return {
        stage: "confirmed",
        stepIndex: 0,
        badgeLabel: raw === "SENT" ? "Estimate Sent" : "Estimate Draft",
        badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    };
}
