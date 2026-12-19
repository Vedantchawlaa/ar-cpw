// "To Order" tab: how many metres of each fabric (and shade) to order for a measurement.
// Pure functions only (no DB, no path aliases) so they can be unit tested.
//
//   curtain metres = (ready panel height + 10") / 39 * panels
//   ready panel height = measured height - 2" (CURTAIN_HEIGHT_DEDUCTION, same as "Sizes to Share")
//   fabric blind metres = the blind formula already used in the editor (calculateFabricBlindMeters)
//
// Shades come from the window's remarks: "04,155" = main shade 04, sheer shade 155.
// A part may also name the fabric: "leona - 20, organza - 160", "Moosha-29".

/** Inches added to the ready panel height for stitching allowance when ordering. */
export const ORDER_ALLOWANCE_INCHES = 10;
/** Inches in a metre, as the shop counts it. */
export const INCHES_PER_METRE = 39;
/** Same as CURTAIN_HEIGHT_DEDUCTION in client-file.ts: measured height to ready panel height. */
export const READY_PANEL_DEDUCTION = 2;

export interface RemarkCode {
    /** Fabric name written in the remark, e.g. "leona" in "leona - 20". */
    name?: string;
    shade: string;
}

export interface ParsedRemarks {
    main?: RemarkCode;
    sheer?: RemarkCode;
    /** Remark text that is not a shade code, e.g. "Ring Curtains". */
    note?: string;
}

/** Reads one comma-separated part of a remark: "04", "1500-12", "10 - 2", "leona - 20", "Moosha-29". */
function parseCode(part: string): RemarkCode | null {
    const p = part.trim().replace(/\s+/g, " ");
    if (!p || !/\d/.test(p)) return null;
    // name - shade: the name starts with a letter and has no digits
    const named = p.match(/^([A-Za-z][A-Za-z .&']*?)\s*[-:]\s*([A-Za-z0-9][\w./ -]*)$/);
    if (named && !/\d/.test(named[1])) return { name: named[1].trim(), shade: named[2].replace(/\s*-\s*/g, "-").trim() };
    // a bare code: digits, letters, dashes, slashes, dots ("04", "1500-12", "10 - 2", "PS/12")
    if (/^[A-Za-z0-9][A-Za-z0-9./ -]{0,19}$/.test(p)) return { shade: p.replace(/\s*-\s*/g, "-") };
    return null;
}

export function parseRemarks(remarks: string | null | undefined): ParsedRemarks {
    const text = String(remarks ?? "").trim();
    if (!text) return {};
    const parts = text.split(/[,;]/).map((s) => s.trim()).filter(Boolean);
    const codes = parts.map(parseCode);
    // Only read shades when every part is a code; otherwise the remark is a note ("Ring Curtains", "fix 2 inch above").
    if (codes.length === 0 || codes.some((c) => c === null) || codes.length > 2) return { note: text };
    return { main: codes[0] ?? undefined, sheer: codes[1] ?? undefined };
}

/** Metres of fabric for curtain panels: (ready panel height + 10) / 39 * panels. Unrounded. */
export function curtainOrderMeters(measuredHeightInches: number, panels: number): number {
    const ready = measuredHeightInches - READY_PANEL_DEDUCTION;
    if (!(ready > 0) || !(panels > 0)) return 0;
    return ((ready + ORDER_ALLOWANCE_INCHES) / INCHES_PER_METRE) * panels;
}

/** Rounds a fabric total up to the next 0.5 m, the step fabric is ordered in. */
export function roundUpToHalfMetre(m: number): number {
    if (!(m > 0)) return 0;
    return Math.ceil(m * 2 - 1e-9) / 2;
}

const num = (v: unknown, fallback = 0) => {
    const n = parseFloat(String(v ?? ""));
    return Number.isFinite(n) ? n : fallback;
};

export type OrderLayer = "Main" | "Sheer" | "Blind" | "Backing";

export interface OrderLine {
    /** Unique per window and layer; used to tick lines in or out. */
    id: string;
    floor: string;
    room: string;
    window: string;
    layer: OrderLayer;
    fabric: string;
    shade: string;
    /** Measured height, inches. */
    height: number;
    /** Ready panel height, inches (curtains only). */
    readyHeight?: number;
    panels: number;
    meters: number;
    /** The window's remark when it is a note, not shade codes. */
    note?: string;
    /** Something to check, e.g. a sheer shade in the remark but no sheer on the window. */
    warning?: string;
}

export interface OrderGroup {
    key: string;
    fabric: string;
    shade: string;
    lines: OrderLine[];
    meters: number;
    /** Total rounded up to 0.5 m. */
    orderMeters: number;
}

interface MeasurementItemLike {
    id: string;
    name?: string;
    type?: string;
    width?: string;
    height?: string;
    quantity?: string;
    remarks?: string;
    fabricProduct?: string;
    sheerRequired?: boolean;
    sheerFabricProduct?: string;
    sheerQuantity?: string;
    sheerHeight?: string;
    backingRequired?: boolean;
    backingProduct?: string;
    optional?: boolean;
    optionalIncluded?: boolean;
}

export interface MeasurementDataLike {
    floors?: { name?: string; rooms?: { name?: string; items?: MeasurementItemLike[] }[] }[];
    sharedSizes?: { itemSpecs?: Record<string, { customFabric?: string }> };
}

/** Fabric blind metres, as in client-file.ts: ((height + 20) / 39) * ceil(width / 44) * qty, unrounded. */
function fabricBlindMeters(width: number, height: number, qty: number): number {
    if (!(width > 0) || !(height > 0) || !(qty > 0)) return 0;
    return ((height + 20) / INCHES_PER_METRE) * Math.max(1, Math.ceil(width / 44)) * qty;
}

/**
 * One line per window layer that needs fabric.
 * The fabric name is, in order: the override typed in "Sizes to Share", the selected product, the name in the remark.
 */
export function buildOrderLines(data: MeasurementDataLike | null | undefined, productNames: Record<string, string>): OrderLine[] {
    const specs = data?.sharedSizes?.itemSpecs ?? {};
    const lines: OrderLine[] = [];
    for (const floor of data?.floors ?? []) {
        for (const room of floor.rooms ?? []) {
            for (const item of room.items ?? []) {
                if (item.optional && !item.optionalIncluded) continue;
                if (item.type !== "Curtain" && item.type !== "Fabric Blind") continue;
                const r = parseRemarks(item.remarks);
                const base = { floor: floor.name ?? "", room: room.name ?? "", window: item.name ?? "", note: r.note };
                const fabricName = (specKey: string, productId: string | undefined, code: RemarkCode | undefined) => {
                    const product = productId ? productNames[productId] : undefined;
                    const typed = specs[specKey]?.customFabric?.trim();
                    return typed || product || code?.name || "Unassigned fabric";
                };
                const shadeLabel = (fabric: string, code: RemarkCode | undefined) => {
                    if (!code) return "";
                    // keep a remark's own fabric name only when the selected fabric doesn't already say it
                    // ("leona - 20" on "LEONA (Volume 11)" is just shade 20)
                    const said = code.name && fabric.toLowerCase().includes(code.name.toLowerCase());
                    return code.name && !said ? `${code.name} ${code.shade}` : code.shade;
                };

                const height = num(item.height);
                if (item.type === "Curtain") {
                    const panels = num(item.quantity, 1) || 1;
                    const fabric = fabricName(`${item.id}-main-curtain`, item.fabricProduct, r.main);
                    lines.push({
                        ...base,
                        id: `${item.id}-main`,
                        layer: "Main",
                        fabric,
                        shade: shadeLabel(fabric, r.main),
                        height,
                        readyHeight: height - READY_PANEL_DEDUCTION,
                        panels,
                        meters: curtainOrderMeters(height, panels),
                        warning: r.sheer && !item.sheerRequired ? `Remark has a sheer shade (${r.sheer.shade}) but this window has no sheer` : undefined,
                    });
                    if (item.sheerRequired) {
                        const sHeight = num(item.sheerHeight) || height;
                        const sPanels = num(item.sheerQuantity, 1) || 1;
                        const sFabric = fabricName(`${item.id}-sheer-curtain`, item.sheerFabricProduct, r.sheer);
                        lines.push({
                            ...base,
                            id: `${item.id}-sheer`,
                            layer: "Sheer",
                            fabric: sFabric,
                            shade: shadeLabel(sFabric, r.sheer),
                            height: sHeight,
                            readyHeight: sHeight - READY_PANEL_DEDUCTION,
                            panels: sPanels,
                            meters: curtainOrderMeters(sHeight, sPanels),
                        });
                    }
                } else {
                    const qty = num(item.quantity, 1) || 1;
                    const meters = fabricBlindMeters(num(item.width), height, qty);
                    const fabric = fabricName(`${item.id}-main-curtain`, item.fabricProduct, r.main);
                    lines.push({ ...base, id: `${item.id}-blind`, layer: "Blind", fabric, shade: shadeLabel(fabric, r.main), height, panels: qty, meters });
                    if (item.backingRequired) {
                        const bFabric = fabricName(`${item.id}-backing-curtain`, item.backingProduct || item.fabricProduct, r.sheer);
                        lines.push({ ...base, id: `${item.id}-backing`, layer: "Backing", fabric: bFabric, shade: shadeLabel(bFabric, r.sheer), height, panels: qty, meters });
                    }
                }
            }
        }
    }
    return lines;
}

/** Totals per fabric + shade, over the lines that are ticked. Biggest fabric first, shades in order. */
export function groupOrderLines(lines: OrderLine[], selected?: ReadonlySet<string>): OrderGroup[] {
    const groups = new Map<string, OrderGroup>();
    for (const line of lines) {
        if (selected && !selected.has(line.id)) continue;
        const key = `${line.fabric.trim().toLowerCase()}|${line.shade.trim().toLowerCase()}`;
        const g = groups.get(key) ?? { key, fabric: line.fabric, shade: line.shade, lines: [], meters: 0, orderMeters: 0 };
        g.lines.push(line);
        g.meters += line.meters;
        groups.set(key, g);
    }
    const out = [...groups.values()].map((g) => ({ ...g, orderMeters: roundUpToHalfMetre(g.meters) }));
    return out.sort((a, b) => a.fabric.localeCompare(b.fabric) || a.shade.localeCompare(b.shade, undefined, { numeric: true }));
}

/** Plain-text order list to paste into WhatsApp: "Paris 04 - 23.5 mtr". */
export function orderListText(groups: OrderGroup[], title?: string): string {
    const rows = groups.map((g) => `${g.fabric}${g.shade ? ` ${g.shade}` : ""} - ${formatMeters(g.orderMeters)} mtr`);
    return [title ? `Fabric to order: ${title}` : "Fabric to order", ...rows].join("\n");
}

export function formatMeters(m: number): string {
    return Number.isInteger(m) ? String(m) : m.toFixed(m * 2 === Math.round(m * 2) ? 1 : 2);
}
