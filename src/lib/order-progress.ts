// Pure helpers for order production & installation progress tracking.
// No DB or framework imports so rules can be unit-tested directly.

export interface StageChecklistItem {
    applicable: boolean;
    ready: boolean;
    photos: string[];
}

export interface CurtainsProgress {
    applicable: boolean;
    mainReady: boolean;
    sheerApplicable: boolean;
    sheerReady: boolean;
    photos: string[];
}

export interface OrderProgressData {
    track: StageChecklistItem;
    curtains: CurtainsProgress;
    blinds: StageChecklistItem;
    fittingDate: string | null;
    etaText: string | null;
    installationPhotos: string[];
    installedAt: string | null;
    notes: string | null;
}

export function defaultOrderProgress(): OrderProgressData {
    return {
        track: { applicable: true, ready: false, photos: [] },
        curtains: { applicable: true, mainReady: false, sheerApplicable: true, sheerReady: false, photos: [] },
        blinds: { applicable: true, ready: false, photos: [] },
        fittingDate: null,
        etaText: null,
        installationPhotos: [],
        installedAt: null,
        notes: null,
    };
}

function cleanPhotos(raw: unknown): string[] {
    if (!Array.isArray(raw)) return [];
    return raw.filter((u): u is string => typeof u === "string" && u.trim().length > 0).slice(0, 20);
}

export function normalizeOrderProgress(raw: unknown): OrderProgressData {
    const base = defaultOrderProgress();
    if (!raw || typeof raw !== "object") return base;
    const obj = raw as Record<string, unknown>;

    const asObj = (val: unknown): Record<string, unknown> =>
        val && typeof val === "object" ? (val as Record<string, unknown>) : {};

    const track = asObj(obj.track);
    const curtains = asObj(obj.curtains);
    const blinds = asObj(obj.blinds);

    return {
        track: {
            applicable: track.applicable !== false,
            ready: !!track.ready,
            photos: cleanPhotos(track.photos),
        },
        curtains: {
            applicable: curtains.applicable !== false,
            mainReady: !!curtains.mainReady,
            sheerApplicable: curtains.sheerApplicable !== false,
            sheerReady: !!curtains.sheerReady,
            photos: cleanPhotos(curtains.photos),
        },
        blinds: {
            applicable: blinds.applicable !== false,
            ready: !!blinds.ready,
            photos: cleanPhotos(blinds.photos),
        },
        fittingDate: typeof obj.fittingDate === "string" && obj.fittingDate.trim() ? obj.fittingDate.trim() : null,
        etaText: typeof obj.etaText === "string" && obj.etaText.trim() ? obj.etaText.trim() : null,
        installationPhotos: cleanPhotos(obj.installationPhotos),
        installedAt: typeof obj.installedAt === "string" && obj.installedAt.trim() ? obj.installedAt.trim() : null,
        notes: typeof obj.notes === "string" && obj.notes.trim() ? obj.notes.trim() : null,
    };
}

/** Counts how many applicable production checks exist and how many are checked ready. */
export function productionChecklistCounts(progress: OrderProgressData): { ready: number; total: number } {
    let total = 0;
    let ready = 0;

    if (progress.track.applicable) {
        total += 1;
        if (progress.track.ready) ready += 1;
    }
    if (progress.curtains.applicable) {
        total += 1;
        if (progress.curtains.mainReady) ready += 1;
        if (progress.curtains.sheerApplicable) {
            total += 1;
            if (progress.curtains.sheerReady) ready += 1;
        }
    }
    if (progress.blinds.applicable) {
        total += 1;
        if (progress.blinds.ready) ready += 1;
    }

    return { ready, total };
}

/** True when at least one production item is applicable and every applicable check is ticked ready. */
export function isProductionAllReady(progress: OrderProgressData): boolean {
    const { ready, total } = productionChecklistCounts(progress);
    return total > 0 && ready === total;
}

/**
 * Resolves the next quotation status when staff saves progress:
 * - Already DELIVERED or CANCELLED stays unchanged unless explicitly finished.
 * - When all applicable production checks are ticked, promotes to COMPLETED ("Ready / Completed").
 * - Otherwise, if any production item is ticked or photos/fitting/ETA are entered while in DRAFT/SENT/ACCEPTED/SALE,
 *   moves to IN_PROGRESS.
 */
export function resolveNextOrderStatus(currentStatus: string, progress: OrderProgressData): string {
    const raw = String(currentStatus || "DRAFT").trim().toUpperCase();
    if (raw === "DELIVERED" || raw === "CANCELLED") return raw;
    if (isProductionAllReady(progress)) return "COMPLETED";

    const hasAnyProgress =
        progress.track.ready ||
        progress.track.photos.length > 0 ||
        progress.curtains.mainReady ||
        progress.curtains.sheerReady ||
        progress.curtains.photos.length > 0 ||
        progress.blinds.ready ||
        progress.blinds.photos.length > 0 ||
        !!progress.fittingDate ||
        !!progress.etaText;

    if (raw === "COMPLETED") {
        // If someone unchecked a production item, drop back to IN_PROGRESS
        return "IN_PROGRESS";
    }
    if (hasAnyProgress || raw === "IN_PROGRESS") return "IN_PROGRESS";
    return raw;
}
