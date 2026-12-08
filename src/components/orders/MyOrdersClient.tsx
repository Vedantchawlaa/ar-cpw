"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
    ArrowLeft,
    Calendar,
    Check,
    ChevronDown,
    ChevronUp,
    Clock,
    CreditCard,
    FileText,
    Home,
    Link2,
    MapPin,
    Package,
    Trash2,
    Truck,
    Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { HrModal } from "@/components/hr/HrModal";
import { OrderProgressDialog } from "@/components/quotations/OrderProgressDialog";
import QuotationPrint from "@/components/quotations/QuotationPrint";
import type { QuotationWithRelations } from "@/lib/types/quotation";
import {
    linkEstimateToAccount,
    unlinkEstimateFromAccount,
    type LinkedEstimateRecord,
    type WebOrderRecord,
} from "@/lib/actions/my-orders-actions";
import {
    ESTIMATE_TRACKING_STEPS,
    mapQuotationStatusToTrackingStage,
} from "@/lib/order-linking";
import type { OrderProgressData } from "@/lib/order-progress";
import { cn, formatCurrency } from "@/lib/utils";
import { formatMoney, normalizeCurrencyCode, roundCurrencyAmount } from "@/lib/currency";

interface MyOrdersClientProps {
    orders: WebOrderRecord[];
    linkedEstimates?: LinkedEstimateRecord[];
    isStaff?: boolean;
}

const STATUS_COLORS: Record<string, string> = {
    pending: "bg-yellow-50 text-yellow-700 border-yellow-200",
    confirmed: "bg-blue-50 text-blue-700 border-blue-200",
    processing: "bg-indigo-50 text-indigo-700 border-indigo-200",
    shipped: "bg-purple-50 text-purple-700 border-purple-200",
    delivered: "bg-green-50 text-green-700 border-green-200",
    cancelled: "bg-red-50 text-red-700 border-red-200",
};

const WEB_TRACKING_STEPS = [
    { key: "confirmed", label: "Order Confirmed", icon: Check },
    { key: "processing", label: "Processing", icon: Package },
    { key: "shipped", label: "Shipped", icon: Truck },
    { key: "delivered", label: "Delivered", icon: Home },
];

const ESTIMATE_STEP_ICONS = [Check, Wrench, Package, Home];

function OrderTrackingTimeline({ status }: { status: string }) {
    const statusOrder = ["pending", "confirmed", "processing", "shipped", "delivered"];
    const currentIndex = statusOrder.indexOf(status);

    if (status === "cancelled") {
        return (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
                <p className="text-red-700 font-bold">Order Cancelled</p>
                <p className="text-red-600 text-sm mt-1">This order has been cancelled</p>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-lg p-6">
            <h4 className="font-bold text-slate-900 mb-6">Order Tracking</h4>
            <div className="relative">
                {WEB_TRACKING_STEPS.map((step, index) => {
                    const stepIndex = statusOrder.indexOf(step.key);
                    const isCompleted = currentIndex >= stepIndex;
                    const isCurrent = currentIndex === stepIndex;
                    const Icon = step.icon;

                    return (
                        <div key={step.key} className="relative pb-8 last:pb-0">
                            {index < WEB_TRACKING_STEPS.length - 1 && (
                                <div className={`absolute left-5 top-10 w-0.5 h-full ${isCompleted ? "bg-indigo-600" : "bg-slate-200"}`} />
                            )}
                            <div className="flex items-start gap-4">
                                <div
                                    className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 ${
                                        isCompleted
                                            ? "bg-indigo-600 border-indigo-600 text-white"
                                            : "bg-white border-slate-300 text-slate-400"
                                    }`}
                                >
                                    <Icon className="h-5 w-5" />
                                </div>
                                <div className="flex-1 pt-1">
                                    <p className={`font-bold ${isCompleted ? "text-slate-900" : "text-slate-400"}`}>{step.label}</p>
                                    {isCurrent && <p className="text-sm text-indigo-600 font-medium mt-1">Current Status</p>}
                                    {isCompleted && !isCurrent && <p className="text-sm text-slate-500 mt-1">Completed</p>}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {status === "shipped" && (
                <div className="mt-6 p-4 bg-purple-50 border border-purple-200 rounded-lg">
                    <div className="flex items-center gap-2 text-purple-700">
                        <Clock className="h-4 w-4" />
                        <p className="text-sm font-bold">Estimated Delivery: 3-5 business days</p>
                    </div>
                </div>
            )}
        </div>
    );
}

function toQuotationWithRelations(est: LinkedEstimateRecord): QuotationWithRelations {
    return {
        id: est.id,
        number: est.number,
        leadId: est.leadId,
        date: new Date(est.date),
        subtotal: est.subtotal,
        tax: est.tax,
        discount: est.discount,
        total: est.total,
        receivedAmount: est.receivedAmount,
        previousBalance: est.previousBalance,
        status: est.status,
        description: est.description ?? undefined,
        discountCode: est.discountCode,
        discountType: est.discountType,
        services: est.services,
        deadline: est.deadline,
        orderProgress: est.orderProgress,
        region: est.region,
        currency: est.currency,
        createdAt: new Date(est.createdAt),
        updatedAt: new Date(est.updatedAt),
        lead: {
            name: est.customerName,
            city: est.city,
            phone: est.customerPhone,
        },
        items: est.items.map(item => ({
            id: item.id,
            quotationId: item.quotationId,
            description: item.description,
            quantity: item.quantity,
            rate: item.rate,
            discount: item.discount ?? undefined,
            amount: item.amount,
            details: item.details ?? undefined,
        })),
    };
}

function EstimateTrackingTimeline({
    status,
    deadline,
    progress,
}: {
    status: string;
    deadline: string | null;
    progress: OrderProgressData;
}) {
    const tracking = mapQuotationStatusToTrackingStage(status);

    if (tracking.stage === "cancelled") {
        return (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
                <p className="text-red-700 font-bold">Order Cancelled</p>
                <p className="text-red-600 text-sm mt-1">Please contact our showroom if you have any questions.</p>
            </div>
        );
    }

    const fittingDisplay = progress.fittingDate
        ? new Date(`${progress.fittingDate}T00:00:00Z`).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
              timeZone: "UTC",
          })
        : deadline
        ? new Date(deadline).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
          })
        : null;

    return (
        <div className="bg-white rounded-lg p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-bold text-slate-900">Order Progress</h4>
                <div className="flex flex-wrap gap-2">
                    {fittingDisplay && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200 px-3 py-1 text-xs font-semibold text-indigo-700">
                            <Calendar className="h-3.5 w-3.5" />
                            Fitting Date: {fittingDisplay}
                        </span>
                    )}
                    {progress.etaText && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-semibold text-amber-800">
                            <Clock className="h-3.5 w-3.5" />
                            ETA: {progress.etaText}
                        </span>
                    )}
                </div>
            </div>

            <div className="relative">
                {ESTIMATE_TRACKING_STEPS.map((step, index) => {
                    const isCompleted = tracking.stepIndex >= index;
                    const isCurrent = tracking.stepIndex === index;
                    const Icon = ESTIMATE_STEP_ICONS[index] ?? Check;

                    return (
                        <div key={step.key} className="relative pb-8 last:pb-0">
                            {index < ESTIMATE_TRACKING_STEPS.length - 1 && (
                                <div className={`absolute left-5 top-10 w-0.5 h-full ${isCompleted ? "bg-indigo-600" : "bg-slate-200"}`} />
                            )}
                            <div className="flex items-start gap-4">
                                <div
                                    className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 ${
                                        isCompleted
                                            ? "bg-indigo-600 border-indigo-600 text-white"
                                            : "bg-white border-slate-300 text-slate-400"
                                    }`}
                                >
                                    <Icon className="h-5 w-5" />
                                </div>
                                <div className="flex-1 pt-1">
                                    <p className={`font-bold ${isCompleted ? "text-slate-900" : "text-slate-400"}`}>{step.label}</p>
                                    {isCurrent && <p className="text-sm text-indigo-600 font-medium mt-1">Current Stage</p>}
                                    {isCompleted && !isCurrent && <p className="text-sm text-slate-500 mt-1">Completed</p>}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Workshop Readiness Details */}
            {(progress.track.applicable || progress.curtains.applicable || progress.blinds.applicable) && (
                <div className="border-t border-slate-100 pt-4 space-y-3">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Workshop Preparation Updates
                    </h5>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        {progress.track.applicable && (
                            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-slate-800">Track</span>
                                    <StatusPill ready={progress.track.ready} />
                                </div>
                                <PhotoRow photos={progress.track.photos} label="Track" />
                            </div>
                        )}
                        {progress.curtains.applicable && (
                            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-slate-800">Curtains</span>
                                    <StatusPill
                                        ready={
                                            progress.curtains.mainReady &&
                                            (!progress.curtains.sheerApplicable || progress.curtains.sheerReady)
                                        }
                                    />
                                </div>
                                <div className="flex flex-wrap gap-1.5 text-[11px]">
                                    <span className={cn("rounded px-1.5 py-0.5 font-medium border", progress.curtains.mainReady ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-white text-slate-500 border-slate-200")}>
                                        Main: {progress.curtains.mainReady ? "Ready" : "Pending"}
                                    </span>
                                    {progress.curtains.sheerApplicable && (
                                        <span className={cn("rounded px-1.5 py-0.5 font-medium border", progress.curtains.sheerReady ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-white text-slate-500 border-slate-200")}>
                                            Sheer: {progress.curtains.sheerReady ? "Ready" : "Pending"}
                                        </span>
                                    )}
                                </div>
                                <PhotoRow photos={progress.curtains.photos} label="Curtain" />
                            </div>
                        )}
                        {progress.blinds.applicable && (
                            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-slate-800">Blinds</span>
                                    <StatusPill ready={progress.blinds.ready} />
                                </div>
                                <PhotoRow photos={progress.blinds.photos} label="Blinds" />
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Delivered & Installed Photos */}
            {(progress.installationPhotos.length > 0 || progress.installedAt || progress.notes) && (
                <div className="border-t border-slate-100 pt-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h5 className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                            Delivered &amp; Installed Gallery
                        </h5>
                        {progress.installedAt && (
                            <span className="text-xs text-slate-500">
                                Completed on{" "}
                                {new Date(progress.installedAt).toLocaleDateString("en-IN", {
                                    day: "numeric",
                                    month: "short",
                                    year: "numeric",
                                })}
                            </span>
                        )}
                    </div>
                    {progress.notes && <p className="text-xs text-slate-600">{progress.notes}</p>}
                    <PhotoRow photos={progress.installationPhotos} label="Installation" large />
                </div>
            )}
        </div>
    );
}

function StatusPill({ ready }: { ready: boolean }) {
    return (
        <span
            className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                ready
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-800 border-amber-200"
            )}
        >
            {ready ? "Ready" : "In Prep"}
        </span>
    );
}

function PhotoRow({ photos, label, large }: { photos: string[]; label: string; large?: boolean }) {
    if (!photos.length) return null;
    return (
        <div className="flex flex-wrap gap-2">
            {photos.map((url, idx) => (
                <a key={`${url}-${idx}`} href={url} target="_blank" rel="noopener noreferrer" className="block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={url}
                        alt={`${label} ${idx + 1}`}
                        className={cn(
                            "rounded border border-slate-200 object-cover hover:opacity-90",
                            large ? "h-20 w-20" : "h-12 w-12"
                        )}
                    />
                </a>
            ))}
        </div>
    );
}

export function MyOrdersClient({ orders, linkedEstimates = [], isStaff = false }: MyOrdersClientProps) {
    const router = useRouter();
    const [tab, setTab] = React.useState<"ALL" | "ESTIMATES" | "WEB">("ALL");
    const [expandedIds, setExpandedIds] = React.useState<Set<string>>(() => {
        // Expand first linked estimate automatically when available
        return linkedEstimates[0] ? new Set([`est-${linkedEstimates[0].id}`]) : new Set();
    });

    // Link order form state
    const [estimateId, setEstimateId] = React.useState("");
    const [name, setName] = React.useState("");
    const [phone, setPhone] = React.useState("");
    const [linking, setLinking] = React.useState(false);
    const [linkError, setLinkError] = React.useState<string | null>(null);
    const [unlinkingId, setUnlinkingId] = React.useState<string | null>(null);
    const [activeQuotation, setActiveQuotation] = React.useState<LinkedEstimateRecord | null>(null);
    const idPrefix = React.useId();

    const toggleExpand = (key: string) => {
        setExpandedIds(prev => {
            const next = new Set(prev);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });
    };

    const handleLinkSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setLinkError(null);
        const formEl = e.currentTarget;
        if (!formEl.checkValidity()) {
            const firstInvalid = formEl.querySelector<HTMLElement>(":invalid");
            firstInvalid?.focus();
            formEl.reportValidity();
            return;
        }

        setLinking(true);
        const res = await linkEstimateToAccount({ estimateId, name, phone });
        setLinking(false);

        if (res.success) {
            toast.success(
                res.alreadyLinked
                    ? `Estimate ${res.number} is already linked to your account`
                    : `Order ${res.number} linked to your account!`
            );
            setEstimateId("");
            setName("");
            setPhone("");
            router.refresh();
        } else {
            setLinkError(res.error);
            toast.error(res.error);
        }
    };

    const handleUnlink = async (linkId: string, estNumber: string) => {
        if (!confirm(`Remove ${estNumber} from your account tracking list?`)) return;
        setUnlinkingId(linkId);
        const res = await unlinkEstimateFromAccount(linkId);
        setUnlinkingId(null);
        if (res.success) {
            toast.success(`Removed ${estNumber}`);
            router.refresh();
        } else {
            toast.error(res.error);
        }
    };

    const showEstimates = tab === "ALL" || tab === "ESTIMATES";
    const showWeb = tab === "ALL" || tab === "WEB";
    const totalCount = linkedEstimates.length + orders.length;

    return (
        <div className="min-h-screen bg-slate-50">
            <PublicHeader />

            <main className="container max-w-4xl mx-auto px-4 py-8 space-y-8">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-slate-900">My Orders</h1>
                        <p className="text-slate-500 mt-1">
                            Track your online orders and link showroom estimates to follow live progress.
                        </p>
                    </div>
                    <Link href="/shop" className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors">
                        <ArrowLeft className="h-4 w-4" />
                        Back to Shop
                    </Link>
                </div>

                {/* Link Estimate / Showroom Order Form */}
                <section aria-labelledby={`${idPrefix}-link-title`} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                    <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-100">
                            <Link2 className="h-5 w-5" />
                        </div>
                        <div>
                            <h2 id={`${idPrefix}-link-title`} className="text-lg font-bold text-slate-900">
                                Link an Estimate / Showroom Order
                            </h2>
                            <p className="text-sm text-slate-500">
                                Enter your Estimate ID (e.g. <span className="font-mono font-medium text-slate-700">EST-2026-001</span>), name, and registered phone number to link and track it in your account.
                            </p>
                        </div>
                    </div>

                    <form onSubmit={handleLinkSubmit} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-4 items-end">
                        <div className="hr-field">
                            <label htmlFor={`${idPrefix}-est`} className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">
                                Estimate ID <span aria-hidden="true" className="text-red-600">*</span>
                            </label>
                            <input
                                id={`${idPrefix}-est`}
                                type="text"
                                required
                                value={estimateId}
                                onChange={e => {
                                    setEstimateId(e.target.value);
                                    setLinkError(null);
                                }}
                                placeholder="e.g. EST-2026-001"
                                autoCapitalize="characters"
                                spellCheck={false}
                                className="hr-control w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                            />
                            <p className="hr-field-error">Enter your Estimate ID.</p>
                        </div>

                        <div className="hr-field">
                            <label htmlFor={`${idPrefix}-name`} className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">
                                Name <span aria-hidden="true" className="text-red-600">*</span>
                            </label>
                            <input
                                id={`${idPrefix}-name`}
                                type="text"
                                required
                                minLength={2}
                                autoComplete="name"
                                value={name}
                                onChange={e => {
                                    setName(e.target.value);
                                    setLinkError(null);
                                }}
                                placeholder="Full name"
                                className="hr-control w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                            />
                            <p className="hr-field-error">Enter the name on the estimate.</p>
                        </div>

                        <div className="hr-field">
                            <label htmlFor={`${idPrefix}-phone`} className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">
                                Phone Number <span aria-hidden="true" className="text-red-600">*</span>
                            </label>
                            <input
                                id={`${idPrefix}-phone`}
                                type="tel"
                                required
                                autoComplete="tel"
                                value={phone}
                                onChange={e => {
                                    setPhone(e.target.value);
                                    setLinkError(null);
                                }}
                                placeholder="10-digit mobile"
                                className="hr-control w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                            />
                            <p className="hr-field-error">Enter your phone number.</p>
                        </div>

                        <div>
                            <Button type="submit" disabled={linking} className="w-full min-h-[44px] bg-indigo-600 hover:bg-indigo-700 text-white">
                                {linking ? "Linking..." : "Link Order"}
                            </Button>
                        </div>
                    </form>

                    {linkError && (
                        <p role="alert" className="text-sm font-medium text-red-600">
                            {linkError}
                        </p>
                    )}
                </section>

                {/* Filter Tabs */}
                {totalCount > 0 && (
                    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Order categories">
                        {[
                            { key: "ALL" as const, label: `All Orders (${totalCount})` },
                            { key: "ESTIMATES" as const, label: `Linked Estimates (${linkedEstimates.length})` },
                            { key: "WEB" as const, label: `Online Shop Orders (${orders.length})` },
                        ].map(item => (
                            <button
                                key={item.key}
                                type="button"
                                role="tab"
                                aria-selected={tab === item.key}
                                onClick={() => setTab(item.key)}
                                className={cn(
                                    "rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors border",
                                    tab === item.key
                                        ? "bg-slate-900 text-white border-slate-900"
                                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                                )}
                            >
                                {item.label}
                            </button>
                        ))}
                    </div>
                )}

                {/* Empty State */}
                {totalCount === 0 || (!showEstimates && orders.length === 0) || (!showWeb && linkedEstimates.length === 0) ? (
                    <div className="bg-white rounded-lg border border-slate-200 p-12 text-center">
                        <Package className="h-12 w-12 text-slate-400 mx-auto mb-4" />
                        <h3 className="text-lg font-bold text-slate-900 mb-2">No orders to show</h3>
                        <p className="text-slate-500 mb-6">
                            Link an existing Estimate ID above or browse our shop to place a new order.
                        </p>
                        <Link href="/shop">
                            <Button className="bg-indigo-600 hover:bg-indigo-700 text-white">Start Shopping</Button>
                        </Link>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {/* Linked Showroom Estimates */}
                        {showEstimates &&
                            linkedEstimates.map(est => {
                                const expandKey = `est-${est.id}`;
                                const isExpanded = expandedIds.has(expandKey);
                                const tracking = mapQuotationStatusToTrackingStage(est.status);
                                const estCurrency = normalizeCurrencyCode(est.currency);
                                const estTotal = roundCurrencyAmount(est.total, estCurrency);
                                const balanceDue = Math.max(0, roundCurrencyAmount(estTotal - (est.receivedAmount || 0), estCurrency));

                                return (
                                    <div key={est.linkId} className="bg-white rounded-lg border border-slate-200 overflow-hidden">
                                        <div className="p-6">
                                            <div className="flex items-start justify-between gap-4 mb-4">
                                                <div className="flex-1">
                                                    <div className="flex flex-wrap items-center gap-2.5 mb-2">
                                                        <span className="inline-flex items-center gap-1 rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                                                            <FileText className="h-3 w-3" /> Estimate Order
                                                        </span>
                                                        <h3 className="text-lg font-bold text-slate-900">{est.number}</h3>
                                                        <span className={cn("px-3 py-0.5 rounded-full text-xs font-bold border", tracking.badgeClass)}>
                                                            {tracking.badgeLabel}
                                                        </span>
                                                    </div>
                                                    <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500">
                                                        <div className="flex items-center gap-1">
                                                            <Calendar className="h-4 w-4" />
                                                            {new Date(est.date).toLocaleDateString("en-IN", {
                                                                day: "numeric",
                                                                month: "short",
                                                                year: "numeric",
                                                            })}
                                                        </div>
                                                        <div className="flex items-center gap-1">
                                                            <MapPin className="h-4 w-4" />
                                                            {est.customerName} · {est.city}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <div className="text-2xl font-bold text-slate-900">
                                                        {formatMoney(estTotal, estCurrency)}
                                                    </div>
                                                    <div className="text-xs text-slate-500">
                                                        Paid {formatMoney(est.receivedAmount || 0, estCurrency)} · Bal {formatMoney(balanceDue, estCurrency)}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex flex-wrap items-center justify-between gap-3">
                                                <div className="flex flex-wrap items-center gap-4">
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleExpand(expandKey)}
                                                        className="flex items-center gap-2 text-sm font-medium text-indigo-600 hover:text-indigo-700 transition-colors"
                                                    >
                                                        {isExpanded ? (
                                                            <>
                                                                <ChevronUp className="h-4 w-4" />
                                                                Hide Order Progress
                                                            </>
                                                        ) : (
                                                            <>
                                                                <ChevronDown className="h-4 w-4" />
                                                                Show Order Progress
                                                            </>
                                                        )}
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => setActiveQuotation(est)}
                                                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                                                    >
                                                        <FileText className="h-3.5 w-3.5 text-indigo-600" />
                                                        View Full Quotation / PDF
                                                    </button>
                                                    {isStaff && (
                                                        <OrderProgressDialog
                                                            quotationId={est.id}
                                                            orderNumber={est.number}
                                                            customerName={est.customerName}
                                                            currentStatus={est.status}
                                                            initialProgress={est.orderProgress}
                                                            initialDeadline={est.deadline}
                                                            triggerLabel="Update Progress"
                                                            onSaved={() => router.refresh()}
                                                        />
                                                    )}
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={() => handleUnlink(est.linkId, est.number)}
                                                    disabled={unlinkingId === est.linkId}
                                                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-red-600 transition-colors"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                    Unlink
                                                </button>
                                            </div>
                                        </div>

                                        {isExpanded && (
                                            <div className="border-t border-slate-200 bg-slate-50 p-6">
                                                <EstimateTrackingTimeline
                                                    status={est.status}
                                                    deadline={est.deadline}
                                                    progress={est.orderProgress}
                                                />
                                            </div>
                                        )}

                                        {/* Always-visible Quotation Summary */}
                                        <div className="border-t border-slate-200 bg-white p-6 space-y-4">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-center gap-2">
                                                    <FileText className="h-4 w-4 text-indigo-600" />
                                                    <h4 className="font-bold text-slate-900">
                                                        Quotation · {est.number}
                                                    </h4>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveQuotation(est)}
                                                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 underline underline-offset-2"
                                                >
                                                    Open Printable Quotation / Download PDF
                                                </button>
                                            </div>

                                            {est.items.length > 0 && (
                                                <div className="overflow-x-auto rounded-lg border border-slate-200">
                                                    <table className="w-full text-left text-sm">
                                                        <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                                            <tr>
                                                                <th className="py-2.5 px-3 font-semibold">Item</th>
                                                                <th className="py-2.5 px-3 font-semibold text-center">Qty</th>
                                                                <th className="py-2.5 px-3 font-semibold text-right">Rate</th>
                                                                <th className="py-2.5 px-3 font-semibold text-right">Amount</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-slate-100">
                                                            {est.items.map(item => {
                                                                const hasDisc = (item.discount ?? 0) > 0;
                                                                const effectiveRate = hasDisc
                                                                    ? Math.round(item.rate * (1 - (item.discount ?? 0) / 100))
                                                                    : item.rate;
                                                                return (
                                                                    <tr key={item.id} className="bg-white">
                                                                        <td className="py-2.5 px-3 align-top">
                                                                            <div className="font-medium text-slate-900">{item.description}</div>
                                                                            {item.details && (
                                                                                <div className="text-xs text-slate-500 mt-0.5 whitespace-pre-wrap">{item.details}</div>
                                                                            )}
                                                                        </td>
                                                                        <td className="py-2.5 px-3 text-center text-slate-700 align-top">
                                                                            {item.quantity}
                                                                        </td>
                                                                        <td className="py-2.5 px-3 text-right text-slate-700 whitespace-nowrap align-top">
                                                                            {hasDisc ? (
                                                                                <span className="inline-flex flex-col items-end">
                                                                                    <del className="text-[11px] text-slate-400">₹{formatCurrency(item.rate)}</del>
                                                                                    <span>₹{formatCurrency(effectiveRate)}</span>
                                                                                </span>
                                                                            ) : (
                                                                                <>₹{formatCurrency(item.rate)}</>
                                                                            )}
                                                                        </td>
                                                                        <td className="py-2.5 px-3 text-right font-semibold text-slate-900 whitespace-nowrap align-top">
                                                                            ₹{formatCurrency(item.amount)}
                                                                        </td>
                                                                    </tr>
                                                                );
                                                            })}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            )}

                                            {est.description && (
                                                <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-600 whitespace-pre-wrap">
                                                    <span className="font-semibold text-slate-800">Notes: </span>
                                                    {est.description}
                                                </div>
                                            )}

                                            {(() => {
                                                const discountAmt = est.discountType === "PERCENTAGE"
                                                    ? (est.subtotal * est.discount) / 100
                                                    : est.discount;
                                                return (
                                                    <div className="border-t border-slate-200 pt-3 space-y-1.5 text-sm">
                                                        <div className="flex justify-between">
                                                            <span className="text-slate-600">Subtotal</span>
                                                            <span className="font-medium">₹{formatCurrency(est.subtotal)}</span>
                                                        </div>
                                                        {est.tax > 0 && (
                                                            <div className="flex justify-between">
                                                                <span className="text-slate-600">Tax</span>
                                                                <span className="font-medium">₹{formatCurrency(est.tax)}</span>
                                                            </div>
                                                        )}
                                                        {discountAmt > 0 && (
                                                            <div className="flex justify-between text-emerald-700">
                                                                <span>
                                                                    Discount{est.discountCode ? ` (${est.discountCode})` : ""}
                                                                </span>
                                                                <span className="font-medium">− ₹{formatCurrency(discountAmt)}</span>
                                                            </div>
                                                        )}
                                                        {(est.previousBalance || 0) > 0 && (
                                                            <div className="flex justify-between text-amber-700">
                                                                <span>Previous Balance</span>
                                                                <span className="font-medium">+ ₹{formatCurrency(est.previousBalance)}</span>
                                                            </div>
                                                        )}
                                                        <div className="flex justify-between text-base font-bold border-t border-slate-200 pt-2">
                                                            <span>Grand Total</span>
                                                            <span>₹{formatCurrency(Math.round(est.total))}</span>
                                                        </div>
                                                        <div className="flex justify-between text-emerald-700">
                                                            <span>Amount Received</span>
                                                            <span className="font-semibold">₹{formatCurrency(est.receivedAmount || 0)}</span>
                                                        </div>
                                                        <div className="flex justify-between font-bold text-slate-900">
                                                            <span>Balance Due</span>
                                                            <span>₹{formatCurrency(balanceDue)}</span>
                                                        </div>
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    </div>
                                );
                            })}

                        {/* Online Shop Orders */}
                        {showWeb &&
                            orders.map(order => {
                                const expandKey = `web-${order.id}`;
                                const isExpanded = expandedIds.has(expandKey);
                                const statusColor = STATUS_COLORS[order.status] || STATUS_COLORS.pending;

                                return (
                                    <div key={order.id} className="bg-white rounded-lg border border-slate-200 overflow-hidden">
                                        <div className="p-6">
                                            <div className="flex items-start justify-between mb-4">
                                                <div className="flex-1">
                                                    <div className="flex items-center gap-3 mb-2">
                                                        <h3 className="text-lg font-bold text-slate-900">{order.orderNumber}</h3>
                                                        <span className={`px-3 py-1 rounded-full text-xs font-bold border ${statusColor}`}>
                                                            {order.status.toUpperCase()}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-4 text-sm text-slate-500">
                                                        <div className="flex items-center gap-1">
                                                            <Calendar className="h-4 w-4" />
                                                            {new Date(order.createdAt).toLocaleDateString("en-IN", {
                                                                day: "numeric",
                                                                month: "short",
                                                                year: "numeric",
                                                            })}
                                                        </div>
                                                        <div className="flex items-center gap-1">
                                                            <CreditCard className="h-4 w-4" />
                                                            {order.paymentMethod === "razorpay" ? "Online Payment" : "Cash on Delivery"}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <div className="text-2xl font-bold text-slate-900">₹{order.total.toFixed(2)}</div>
                                                    <div className="text-xs text-slate-500">{order.items.length} item(s)</div>
                                                </div>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => toggleExpand(expandKey)}
                                                className="flex items-center gap-2 text-sm font-medium text-indigo-600 hover:text-indigo-700 transition-colors"
                                            >
                                                {isExpanded ? (
                                                    <>
                                                        <ChevronUp className="h-4 w-4" />
                                                        Hide Details
                                                    </>
                                                ) : (
                                                    <>
                                                        <ChevronDown className="h-4 w-4" />
                                                        View Details
                                                    </>
                                                )}
                                            </button>
                                        </div>

                                        {isExpanded && (
                                            <div className="border-t border-slate-200 bg-slate-50 p-6 space-y-6">
                                                <OrderTrackingTimeline status={order.status} />

                                                <div>
                                                    <div className="flex items-center gap-2 mb-2">
                                                        <MapPin className="h-4 w-4 text-slate-400" />
                                                        <h4 className="font-bold text-slate-900">Delivery Address</h4>
                                                    </div>
                                                    <p className="text-sm text-slate-600 ml-6">{order.address}</p>
                                                    {order.notes && (
                                                        <p className="text-sm text-slate-500 ml-6 mt-1 italic">Note: {order.notes}</p>
                                                    )}
                                                </div>

                                                <div>
                                                    <h4 className="font-bold text-slate-900 mb-3">Items Ordered</h4>
                                                    <div className="space-y-2">
                                                        {order.items.map(item => (
                                                            <div key={item.id} className="flex justify-between items-center bg-white p-3 rounded-lg">
                                                                <div className="flex-1">
                                                                    <div className="font-medium text-slate-900">{item.productName}</div>
                                                                    <div className="text-sm text-slate-500">
                                                                        ₹{item.productRate.toFixed(2)} × {item.quantity}
                                                                    </div>
                                                                </div>
                                                                <div className="font-bold text-slate-900">₹{item.subtotal.toFixed(2)}</div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>

                                                <div className="border-t border-slate-200 pt-4">
                                                    <div className="space-y-2">
                                                        <div className="flex justify-between text-sm">
                                                            <span className="text-slate-600">Subtotal</span>
                                                            <span className="font-medium">₹{order.subtotal.toFixed(2)}</span>
                                                        </div>
                                                        <div className="flex justify-between text-sm">
                                                            <span className="text-slate-600">GST (18%)</span>
                                                            <span className="font-medium">₹{order.tax.toFixed(2)}</span>
                                                        </div>
                                                        <div className="flex justify-between text-lg font-bold border-t border-slate-200 pt-2">
                                                            <span>Total</span>
                                                            <span>₹{order.total.toFixed(2)}</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {order.paymentId && (
                                                    <div className="text-xs text-slate-500">Payment ID: {order.paymentId}</div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                    </div>
                )}
            </main>

            <HrModal
                open={activeQuotation !== null}
                onClose={() => setActiveQuotation(null)}
                title={activeQuotation ? `Quotation ${activeQuotation.number}` : "Quotation"}
                description={
                    activeQuotation
                        ? `${activeQuotation.customerName} · ${activeQuotation.city}`
                        : undefined
                }
                closeOnBackdrop
                maxWidthClass="max-w-5xl"
            >
                {activeQuotation && (
                    <div className="overflow-y-auto px-2 pb-6">
                        <QuotationPrint
                            quotation={toQuotationWithRelations(activeQuotation)}
                            customerMode
                        />
                    </div>
                )}
            </HrModal>
        </div>
    );
}
