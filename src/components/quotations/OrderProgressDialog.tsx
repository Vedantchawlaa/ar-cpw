"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Camera, CheckCircle2, ClipboardCheck, Loader2, Sparkles, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { HrModal } from "@/components/hr/HrModal";
import {
    markOrderFullyFinished,
    saveOrderProgress,
} from "@/lib/actions/quotation-actions";
import {
    isProductionAllReady,
    normalizeOrderProgress,
    productionChecklistCounts,
    type OrderProgressData,
} from "@/lib/order-progress";

interface OrderProgressDialogProps {
    quotationId: string;
    orderNumber: string;
    customerName?: string;
    currentStatus: string;
    initialProgress?: unknown;
    initialDeadline?: string | Date | null;
    triggerLabel?: string;
    onSaved?: (nextStatus: string, progress: OrderProgressData) => void;
}

type UploadTarget = "track" | "curtains" | "blinds" | "installed";

const MAX_IMAGE_DIM = 1600;
const COMPRESS_THRESHOLD_BYTES = 600 * 1024;

async function prepareImageForUpload(file: File): Promise<File> {
    if (!file.type.startsWith("image/") || file.size <= COMPRESS_THRESHOLD_BYTES) {
        return file;
    }

    const objectUrl = URL.createObjectURL(file);
    try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = () => reject(new Error("Image decode failed"));
            image.src = objectUrl;
        });

        const scale = Math.min(1, MAX_IMAGE_DIM / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return file;

        ctx.drawImage(img, 0, 0, width, height);
        const blob = await new Promise<Blob | null>(resolve =>
            canvas.toBlob(resolve, "image/jpeg", 0.82)
        );
        if (!blob || blob.size >= file.size) return file;

        const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";
        return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
    } catch {
        return file;
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

export function OrderProgressDialog({
    quotationId,
    orderNumber,
    customerName,
    currentStatus,
    initialProgress,
    initialDeadline,
    triggerLabel,
    onSaved,
}: OrderProgressDialogProps) {
    const router = useRouter();
    const [open, setOpen] = React.useState(false);
    const [saving, setSaving] = React.useState(false);
    const [finishing, setFinishing] = React.useState(false);
    const [uploadingFor, setUploadingFor] = React.useState<UploadTarget | null>(null);
    const [uploadError, setUploadError] = React.useState<string | null>(null);
    const idPrefix = React.useId();
    const installedInputRef = React.useRef<HTMLInputElement>(null);
    const prevOpenRef = React.useRef(false);

    const makeInitialState = React.useCallback((): OrderProgressData => {
        const parsed = normalizeOrderProgress(initialProgress);
        if (!parsed.fittingDate && initialDeadline) {
            const d = new Date(initialDeadline);
            if (!isNaN(d.getTime())) {
                parsed.fittingDate = d.toISOString().slice(0, 10);
            }
        }
        return parsed;
    }, [initialProgress, initialDeadline]);

    const [progress, setProgressState] = React.useState<OrderProgressData>(makeInitialState);
    const progressRef = React.useRef<OrderProgressData>(progress);
    const [status, setStatus] = React.useState(currentStatus);

    const updateProgress = React.useCallback(
        (updater: OrderProgressData | ((prev: OrderProgressData) => OrderProgressData)) => {
            setProgressState(prev => {
                const next = typeof updater === "function" ? updater(prev) : updater;
                progressRef.current = next;
                return next;
            });
        },
        []
    );

    React.useEffect(() => {
        const justOpened = open && !prevOpenRef.current;
        prevOpenRef.current = open;
        if (justOpened) {
            const next = makeInitialState();
            progressRef.current = next;
            setProgressState(next);
            setStatus(currentStatus);
            setUploadError(null);
        }
    }, [open, makeInitialState, currentStatus]);

    const counts = productionChecklistCounts(progress);
    const allReady = isProductionAllReady(progress);
    const isCompletedOrDelivered =
        status.toUpperCase() === "COMPLETED" || status.toUpperCase() === "DELIVERED";
    const isDelivered = status.toUpperCase() === "DELIVERED";

    const persistProgress = async (
        nextProgress: OrderProgressData,
        options?: { preserveStatus?: boolean; silentSuccess?: boolean }
    ) => {
        const res = await saveOrderProgress(quotationId, nextProgress, {
            preserveStatus: options?.preserveStatus,
        });
        if (res.success) {
            setStatus(res.status);
            progressRef.current = res.orderProgress;
            setProgressState(res.orderProgress);
            onSaved?.(res.status, res.orderProgress);
            router.refresh();
            if (!options?.silentSuccess) {
                toast.success(
                    res.status === "COMPLETED"
                        ? `All checks complete — ${orderNumber} marked Ready (Completed)!`
                        : `Progress saved for ${orderNumber}`
                );
            }
        } else {
            setUploadError(res.error);
            toast.error(res.error);
        }
        return res;
    };

    const uploadFiles = async (target: UploadTarget, selectedFiles: File[]) => {
        if (selectedFiles.length === 0) return;
        setUploadingFor(target);
        setUploadError(null);
        const uploadedUrls: string[] = [];

        try {
            for (const rawFile of selectedFiles) {
                const fileToSend = await prepareImageForUpload(rawFile);
                const fd = new FormData();
                fd.append("file", fileToSend);

                const res = await fetch("/api/upload", { method: "POST", body: fd });
                const rawText = await res.text();
                let json: { success?: boolean; url?: string; error?: string; details?: string } | null = null;
                try {
                    json = JSON.parse(rawText);
                } catch {
                    json = null;
                }

                if (res.ok && json?.success && json.url) {
                    uploadedUrls.push(json.url);
                } else {
                    const errMsg =
                        json?.details ||
                        json?.error ||
                        `Upload failed (${res.status}) for ${rawFile.name}`;
                    setUploadError(errMsg);
                    toast.error(errMsg);
                }
            }

            if (uploadedUrls.length > 0) {
                const prev = progressRef.current;
                const nextProgress: OrderProgressData =
                    target === "track"
                        ? { ...prev, track: { ...prev.track, photos: [...prev.track.photos, ...uploadedUrls] } }
                        : target === "curtains"
                        ? { ...prev, curtains: { ...prev.curtains, photos: [...prev.curtains.photos, ...uploadedUrls] } }
                        : target === "blinds"
                        ? { ...prev, blinds: { ...prev.blinds, photos: [...prev.blinds.photos, ...uploadedUrls] } }
                        : { ...prev, installationPhotos: [...prev.installationPhotos, ...uploadedUrls] };

                progressRef.current = nextProgress;
                setProgressState(nextProgress);

                const saved = await persistProgress(nextProgress, {
                    preserveStatus: target === "installed",
                    silentSuccess: true,
                });
                if (saved.success) {
                    toast.success(`Uploaded & saved ${uploadedUrls.length} picture(s)`);
                }
            }
        } catch (err) {
            console.error(err);
            const msg = err instanceof Error ? err.message : "Upload failed";
            setUploadError(msg);
            toast.error(msg);
        } finally {
            setUploadingFor(null);
        }
    };

    const removePhoto = async (target: UploadTarget, idx: number) => {
        const prev = progressRef.current;
        const nextProgress: OrderProgressData =
            target === "track"
                ? { ...prev, track: { ...prev.track, photos: prev.track.photos.filter((_, i) => i !== idx) } }
                : target === "curtains"
                ? { ...prev, curtains: { ...prev.curtains, photos: prev.curtains.photos.filter((_, i) => i !== idx) } }
                : target === "blinds"
                ? { ...prev, blinds: { ...prev.blinds, photos: prev.blinds.photos.filter((_, i) => i !== idx) } }
                : { ...prev, installationPhotos: prev.installationPhotos.filter((_, i) => i !== idx) };

        progressRef.current = nextProgress;
        setProgressState(nextProgress);
        await persistProgress(nextProgress, {
            preserveStatus: target === "installed",
            silentSuccess: true,
        });
    };

    const handleSaveProgress = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setUploadError(null);
        await persistProgress(progressRef.current);
        setSaving(false);
    };

    const handleMarkFullyFinished = async () => {
        setFinishing(true);
        setUploadError(null);
        const cur = progressRef.current;
        const res = await markOrderFullyFinished(quotationId, {
            installationPhotos: cur.installationPhotos,
            notes: cur.notes,
        });
        setFinishing(false);

        if (res.success) {
            setStatus("DELIVERED");
            progressRef.current = res.orderProgress;
            setProgressState(res.orderProgress);
            toast.success(`${orderNumber} marked as Delivered & Installed (Fully Finished)!`);
            onSaved?.("DELIVERED", res.orderProgress);
            setOpen(false);
            router.refresh();
        } else {
            setUploadError(res.error);
            toast.error(res.error);
        }
    };

    const summaryBadge = (() => {
        if (isDelivered) return "Installed";
        if (status.toUpperCase() === "COMPLETED") return "Ready";
        return `${counts.ready}/${counts.total} ready`;
    })();

    return (
        <>
            <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => setOpen(true)}
            >
                <ClipboardCheck className="h-3.5 w-3.5 text-indigo-600" />
                <span>{triggerLabel ?? "Progress"}</span>
                <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                    {summaryBadge}
                </span>
            </Button>

            <HrModal
                open={open}
                onClose={() => setOpen(false)}
                title={`Order Progress · ${orderNumber}`}
                description={
                    customerName
                        ? `Customer: ${customerName} — update workshop readiness, fitting schedule, and installation photos.`
                        : "Update workshop readiness, fitting schedule, and installation photos."
                }
                maxWidthClass="max-w-3xl"
            >
                <div className="space-y-6">
                    {uploadError && (
                        <div
                            role="alert"
                            className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700"
                        >
                            {uploadError}
                        </div>
                    )}
                    {/* Phase 1: Under In Progress */}
                    <form onSubmit={handleSaveProgress} className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                                    1. In Progress — Workshop Readiness
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Tick each item &amp; upload pictures. Once all applicable items are checked, the order automatically becomes Ready (Completed).
                                </p>
                            </div>
                            <span
                                className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                                    allReady
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        : "bg-indigo-50 text-indigo-700 border-indigo-200"
                                }`}
                            >
                                {counts.ready} / {counts.total} Checked
                            </span>
                        </div>

                        {/* Track Ready */}
                        <StageCard
                            title="Track Ready"
                            applicable={progress.track.applicable}
                            onToggleApplicable={applicable =>
                                updateProgress(p => ({ ...p, track: { ...p.track, applicable } }))
                            }
                            photos={progress.track.photos}
                            uploading={uploadingFor === "track"}
                            onUpload={files => uploadFiles("track", files)}
                            onRemovePhoto={idx => removePhoto("track", idx)}
                            inputId={`${idPrefix}-track-upload`}
                        >
                            <label className="flex items-center gap-2 text-sm font-medium text-slate-800 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={progress.track.ready}
                                    disabled={!progress.track.applicable}
                                    onChange={e =>
                                        updateProgress(p => ({ ...p, track: { ...p.track, ready: e.target.checked } }))
                                    }
                                    className="h-4 w-4 accent-indigo-600 rounded"
                                />
                                <span>Track Ready</span>
                            </label>
                        </StageCard>

                        {/* Curtains Ready (Main Tick + Sheer Tick + Pictures) */}
                        <StageCard
                            title="Curtains Ready"
                            applicable={progress.curtains.applicable}
                            onToggleApplicable={applicable =>
                                updateProgress(p => ({ ...p, curtains: { ...p.curtains, applicable } }))
                            }
                            photos={progress.curtains.photos}
                            uploading={uploadingFor === "curtains"}
                            onUpload={files => uploadFiles("curtains", files)}
                            onRemovePhoto={idx => removePhoto("curtains", idx)}
                            inputId={`${idPrefix}-curtain-upload`}
                        >
                            <div className="flex flex-wrap items-center gap-5">
                                <label className="flex items-center gap-2 text-sm font-medium text-slate-800 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={progress.curtains.mainReady}
                                        disabled={!progress.curtains.applicable}
                                        onChange={e =>
                                            updateProgress(p => ({
                                                ...p,
                                                curtains: { ...p.curtains, mainReady: e.target.checked },
                                            }))
                                        }
                                        className="h-4 w-4 accent-indigo-600 rounded"
                                    />
                                    <span>Main Ready</span>
                                </label>

                                <div className="flex items-center gap-3">
                                    <label className="flex items-center gap-2 text-sm font-medium text-slate-800 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={progress.curtains.sheerReady}
                                            disabled={!progress.curtains.applicable || !progress.curtains.sheerApplicable}
                                            onChange={e =>
                                                updateProgress(p => ({
                                                    ...p,
                                                    curtains: { ...p.curtains, sheerReady: e.target.checked },
                                                }))
                                            }
                                            className="h-4 w-4 accent-indigo-600 rounded"
                                        />
                                        <span className={!progress.curtains.sheerApplicable ? "line-through text-slate-400" : ""}>
                                            Sheer Ready
                                        </span>
                                    </label>
                                    {progress.curtains.applicable && (
                                        <label className="flex items-center gap-1 text-xs text-slate-500 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={!progress.curtains.sheerApplicable}
                                                onChange={e =>
                                                    updateProgress(p => ({
                                                        ...p,
                                                        curtains: {
                                                            ...p.curtains,
                                                            sheerApplicable: !e.target.checked,
                                                            sheerReady: e.target.checked ? false : p.curtains.sheerReady,
                                                        },
                                                    }))
                                                }
                                                className="h-3.5 w-3.5 accent-slate-600"
                                            />
                                            <span>No sheer</span>
                                        </label>
                                    )}
                                </div>
                            </div>
                        </StageCard>

                        {/* Blinds Ready */}
                        <StageCard
                            title="Blinds Ready"
                            applicable={progress.blinds.applicable}
                            onToggleApplicable={applicable =>
                                updateProgress(p => ({ ...p, blinds: { ...p.blinds, applicable } }))
                            }
                            photos={progress.blinds.photos}
                            uploading={uploadingFor === "blinds"}
                            onUpload={files => uploadFiles("blinds", files)}
                            onRemovePhoto={idx => removePhoto("blinds", idx)}
                            inputId={`${idPrefix}-blinds-upload`}
                        >
                            <label className="flex items-center gap-2 text-sm font-medium text-slate-800 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={progress.blinds.ready}
                                    disabled={!progress.blinds.applicable}
                                    onChange={e =>
                                        updateProgress(p => ({ ...p, blinds: { ...p.blinds, ready: e.target.checked } }))
                                    }
                                    className="h-4 w-4 accent-indigo-600 rounded"
                                />
                                <span>Blinds Ready</span>
                            </label>
                        </StageCard>

                        {/* Fitting Date & ETA */}
                        <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
                            <div>
                                <label htmlFor={`${idPrefix}-fitting`} className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">
                                    Fitting Date
                                </label>
                                <input
                                    id={`${idPrefix}-fitting`}
                                    type="date"
                                    value={progress.fittingDate ?? ""}
                                    onChange={e =>
                                        updateProgress(p => ({ ...p, fittingDate: e.target.value || null }))
                                    }
                                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[42px]"
                                />
                            </div>
                            <div>
                                <label htmlFor={`${idPrefix}-eta`} className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1">
                                    ETA (Estimated Arrival / Delivery)
                                </label>
                                <input
                                    id={`${idPrefix}-eta`}
                                    type="text"
                                    value={progress.etaText ?? ""}
                                    onChange={e =>
                                        updateProgress(p => ({ ...p, etaText: e.target.value || null }))
                                    }
                                    placeholder="e.g. 8 Dec 2026 · 2:00 PM – 4:00 PM"
                                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm min-h-[42px]"
                                />
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <p className="text-xs text-slate-500">
                                {allReady
                                    ? "All applicable items checked — saving marks this order Ready (Completed)."
                                    : "Pictures save automatically on upload. Click Save Progress after ticking boxes or editing dates."}
                            </p>
                            <Button
                                type="submit"
                                disabled={saving || uploadingFor !== null}
                                className={
                                    allReady
                                        ? "gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                                        : "gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white"
                                }
                            >
                                {saving ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" /> Saving...
                                    </>
                                ) : allReady ? (
                                    <>
                                        <CheckCircle2 className="h-4 w-4" /> Save &amp; Mark Order Ready
                                    </>
                                ) : (
                                    "Save Progress"
                                )}
                            </Button>
                        </div>
                    </form>

                    {/* Phase 2: After Completed -> Delivered & Installed */}
                    <div
                        className={`rounded-xl border p-4 space-y-4 ${
                            isCompletedOrDelivered
                                ? "border-emerald-200 bg-emerald-50/40"
                                : "border-slate-200 bg-slate-50/60 opacity-80"
                        }`}
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                                    <Sparkles className="h-4 w-4 text-emerald-600" />
                                    2. Delivered &amp; Installed (After Completed)
                                </h2>
                                <p className="text-xs text-slate-600">
                                    {isCompletedOrDelivered
                                        ? "Upload finished installation pictures and mark the order as fully finished."
                                        : "Complete all production checks above first to unlock final installation completion."}
                                </p>
                            </div>
                            {isDelivered && (
                                <span className="rounded-full bg-green-100 border border-green-300 px-3 py-1 text-xs font-bold text-green-800">
                                    Fully Finished
                                </span>
                            )}
                        </div>

                        <div className="space-y-3">
                            <div className="flex flex-wrap items-center gap-3">
                                <input
                                    ref={installedInputRef}
                                    id={`${idPrefix}-installed-upload`}
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    className="sr-only"
                                    disabled={!isCompletedOrDelivered || uploadingFor === "installed"}
                                    onChange={e => {
                                        const files = Array.from(e.target.files ?? []);
                                        e.target.value = "";
                                        uploadFiles("installed", files);
                                    }}
                                />
                                <button
                                    type="button"
                                    disabled={!isCompletedOrDelivered || uploadingFor === "installed"}
                                    onClick={() => installedInputRef.current?.click()}
                                    className={`inline-flex items-center gap-2 rounded-md border border-dashed border-emerald-400 bg-white px-3.5 py-2 text-xs font-medium text-emerald-800 ${
                                        isCompletedOrDelivered
                                            ? "cursor-pointer hover:bg-emerald-50"
                                            : "opacity-50 cursor-not-allowed"
                                    }`}
                                >
                                    {uploadingFor === "installed" ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                        <Upload className="h-3.5 w-3.5" />
                                    )}
                                    {uploadingFor === "installed"
                                        ? "Uploading..."
                                        : "Upload Delivered & Installed Pictures"}
                                </button>
                            </div>

                            {progress.installationPhotos.length > 0 && (
                                <PhotoThumbGrid
                                    photos={progress.installationPhotos}
                                    onRemove={idx => removePhoto("installed", idx)}
                                />
                            )}

                            <div>
                                <label htmlFor={`${idPrefix}-notes`} className="block text-xs font-medium text-slate-700 mb-1">
                                    Installation Notes (optional)
                                </label>
                                <textarea
                                    id={`${idPrefix}-notes`}
                                    rows={2}
                                    disabled={!isCompletedOrDelivered}
                                    value={progress.notes ?? ""}
                                    onChange={e =>
                                        updateProgress(p => ({ ...p, notes: e.target.value || null }))
                                    }
                                    placeholder="Fitted cleanly, customer verified..."
                                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-60"
                                />
                            </div>

                            <div className="flex justify-end">
                                <Button
                                    type="button"
                                    disabled={!isCompletedOrDelivered || finishing || uploadingFor !== null}
                                    onClick={handleMarkFullyFinished}
                                    className="gap-1.5 bg-green-700 hover:bg-green-800 text-white"
                                >
                                    <CheckCircle2 className="h-4 w-4" />
                                    {finishing
                                        ? "Finishing..."
                                        : isDelivered
                                        ? "Update Installation Photos"
                                        : "Mark Order as Fully Finished"}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            </HrModal>
        </>
    );
}

function StageCard({
    title,
    applicable,
    onToggleApplicable,
    photos,
    uploading,
    onUpload,
    onRemovePhoto,
    inputId,
    children,
}: {
    title: string;
    applicable: boolean;
    onToggleApplicable: (val: boolean) => void;
    photos: string[];
    uploading: boolean;
    onUpload: (files: File[]) => void;
    onRemovePhoto: (idx: number) => void;
    inputId: string;
    children: React.ReactNode;
}) {
    const fileInputRef = React.useRef<HTMLInputElement>(null);

    return (
        <div className={`rounded-lg border p-3.5 space-y-3 ${applicable ? "border-slate-200 bg-white" : "border-dashed border-slate-200 bg-slate-50/80"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-4">
                    <span className="sr-only">{title}</span>
                    {children}
                </div>
                <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={!applicable}
                            onChange={e => onToggleApplicable(!e.target.checked)}
                            className="h-3.5 w-3.5 accent-slate-600"
                        />
                        <span>Not in order (N/A)</span>
                    </label>
                    {applicable && (
                        <>
                            <input
                                ref={fileInputRef}
                                id={inputId}
                                type="file"
                                accept="image/*"
                                multiple
                                className="sr-only"
                                disabled={uploading}
                                onChange={e => {
                                    const files = Array.from(e.target.files ?? []);
                                    e.target.value = "";
                                    onUpload(files);
                                }}
                            />
                            <button
                                type="button"
                                disabled={uploading}
                                onClick={() => fileInputRef.current?.click()}
                                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 cursor-pointer hover:bg-slate-100 disabled:opacity-50"
                            >
                                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5 text-indigo-600" />}
                                {uploading ? "Uploading..." : "Add Picture"}
                            </button>
                        </>
                    )}
                </div>
            </div>
            {applicable && photos.length > 0 && (
                <PhotoThumbGrid photos={photos} onRemove={onRemovePhoto} />
            )}
        </div>
    );
}

function PhotoThumbGrid({ photos, onRemove }: { photos: string[]; onRemove: (idx: number) => void }) {
    return (
        <div className="flex flex-wrap gap-2.5">
            {photos.map((url, idx) => (
                <div key={`${url}-${idx}`} className="relative group h-16 w-16 rounded-md overflow-hidden border border-slate-200 bg-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt={`Upload ${idx + 1}`} className="h-full w-full object-cover" />
                    <button
                        type="button"
                        onClick={() => onRemove(idx)}
                        aria-label="Remove picture"
                        className="absolute top-0.5 right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-white opacity-90 hover:opacity-100 shadow"
                    >
                        <Trash2 className="h-3 w-3" />
                    </button>
                </div>
            ))}
        </div>
    );
}
