// Fabric swatches extracted from supplier e-catalogue PDFs by scripts/extract-fabric-catalogue.py.
import catalogue from "@/data/fabric-catalogue.json";

export interface CatalogueFabric {
    id: string;
    volume: string;
    page: number;
    serial: string;
    collection: string;
    shade: string;
    composition: string;
    width: string;
    tone: string;
    image: string;
    thumb: string;
    size: number[];
    /** Room photo showing this colour hung as curtains, when the catalogue has one. */
    room?: string;
}

export interface FabricCollectionGroup {
    name: string;
    slug: string;
    volume: string;
    type: FabricType;
    fabrics: CatalogueFabric[];
}

export interface FabricTypeGroup {
    type: FabricType;
    slug: string;
    blurb: string;
    collections: FabricCollectionGroup[];
}

// Display order of fabric types. Collections are assigned by name below; new ones fall back by keyword.
export const FABRIC_TYPES = ["Embroidered Sheers", "Textured Weaves", "Blackout", "More Fabrics"] as const;
export type FabricType = (typeof FABRIC_TYPES)[number];

const TYPE_BLURBS: Record<FabricType, string> = {
    "Embroidered Sheers": "Light, airy sheers with stitched leaves, trees and motifs.",
    "Textured Weaves": "Herringbone, crinkle and foil finishes with depth you can feel.",
    Blackout: "Room-darkening fabrics, plain and embossed, for bedrooms and media rooms.",
    "More Fabrics": "Other fabrics from our catalogues.",
};

const COLLECTION_TYPES: Record<string, FabricType> = {
    vicinia: "Embroidered Sheers",
    aspire: "Embroidered Sheers",
    alpha: "Embroidered Sheers",
    sparkle: "Embroidered Sheers",
    dubai: "Textured Weaves",
    "spring-foil": "Textured Weaves",
    husk: "Textured Weaves",
    "blackout-plain": "Blackout",
};

export function fabricTypeFor(collection: string): FabricType {
    const slug = slugifyCollection(collection);
    if (COLLECTION_TYPES[slug]) return COLLECTION_TYPES[slug];
    if (/\bemb\b|embroider|sheer/i.test(collection)) return "Embroidered Sheers";
    if (/blackout|dimout/i.test(collection)) return "Blackout";
    if (/foil|jacquard|weave|texture/i.test(collection)) return "Textured Weaves";
    return "More Fabrics";
}

export const CATALOGUE_FABRICS = catalogue as CatalogueFabric[];

export function slugifyCollection(name: string): string {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** Groups fabrics by collection, largest collections first, keeping catalogue order inside each. */
export function groupFabricsByCollection(fabrics: CatalogueFabric[]): FabricCollectionGroup[] {
    const map = new Map<string, FabricCollectionGroup>();
    for (const f of fabrics) {
        const slug = slugifyCollection(f.collection);
        const group = map.get(slug) ?? {
            name: f.collection,
            slug,
            volume: f.volume,
            type: fabricTypeFor(f.collection),
            fabrics: [],
        };
        group.fabrics.push(f);
        map.set(slug, group);
    }
    for (const g of map.values()) g.fabrics.sort((a, b) => a.page - b.page);
    return [...map.values()].sort((a, b) => b.fabrics.length - a.fabrics.length || a.name.localeCompare(b.name));
}

/** Collections grouped under their fabric type, in FABRIC_TYPES order; empty types are dropped. */
export function groupCollectionsByType(collections: FabricCollectionGroup[]): FabricTypeGroup[] {
    return FABRIC_TYPES.map((type) => ({
        type,
        slug: slugifyCollection(type),
        blurb: TYPE_BLURBS[type],
        collections: collections.filter((c) => c.type === type),
    })).filter((t) => t.collections.length > 0);
}

/** Short human label, e.g. "Shade 2167 · No. 01" or "No. 12" when the page has no shade. */
export function fabricLabel(f: CatalogueFabric): string {
    return f.shade ? `Shade ${f.shade} · No. ${f.serial}` : `No. ${f.serial}`;
}
