// Curtain stitching lines added to every quotation made from a measurement.
// One line per style, quantity = number of curtains (main + sheer panels).
// Pure functions only (no DB, no path aliases) so they can be unit tested.

/** Stitching rate per curtain, by style. Any other pleat (box, butterfly, ...) is OTHER_PLEAT_RATE. */
export const STITCHING_RATES: Record<string, number> = {
    "Pinch Pleat": 250,
    "Ripple Fold": 350,
    Eyelet: 150,
};
export const OTHER_PLEAT_RATE = 150;
/** A curtain saved without a style is pinch pleat, as everywhere else in the app. */
export const DEFAULT_CURTAIN_STYLE = "Pinch Pleat";

export function stitchingRate(style: string): number {
    return STITCHING_RATES[style] ?? OTHER_PLEAT_RATE;
}

export interface StitchingLine {
    description: string;
    quantity: number;
    rate: number;
    amount: number;
}

interface ItemLike {
    type?: string;
    quantity?: string;
    sheerRequired?: boolean;
    sheerQuantity?: string;
    curtainType?: string;
    optional?: boolean;
    optionalIncluded?: boolean;
}

const count = (v: unknown) => {
    const n = parseFloat(String(v ?? ""));
    return Number.isFinite(n) && n > 0 ? n : 1;
};

export function stitchingLines(data: { floors?: { rooms?: { items?: ItemLike[] }[] }[] } | null | undefined): StitchingLine[] {
    const byStyle = new Map<string, number>();
    for (const floor of data?.floors ?? []) {
        for (const room of floor.rooms ?? []) {
            for (const item of room.items ?? []) {
                if (item.type !== "Curtain") continue;
                if (item.optional && !item.optionalIncluded) continue;
                const style = item.curtainType?.trim() || DEFAULT_CURTAIN_STYLE;
                const panels = count(item.quantity) + (item.sheerRequired ? count(item.sheerQuantity) : 0);
                byStyle.set(style, (byStyle.get(style) ?? 0) + panels);
            }
        }
    }
    const known = Object.keys(STITCHING_RATES);
    const order = (s: string) => (known.includes(s) ? known.indexOf(s) : known.length);
    return [...byStyle.entries()]
        .sort(([a], [b]) => order(a) - order(b) || a.localeCompare(b))
        .map(([style, quantity]) => {
            const rate = stitchingRate(style);
            return { description: `${style} Curtain Stitching`, quantity, rate, amount: quantity * rate };
        });
}
