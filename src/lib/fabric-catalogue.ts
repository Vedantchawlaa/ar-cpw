// Fabric swatches extracted from supplier e-catalogue PDFs by scripts/extract-fabric-catalogue.py.
import catalogue from "@/data/fabric-catalogue.json";

export interface CatalogueFabric {
    id: string;
    volume: string;
    /** The supplier catalogue (PDF) this swatch came from, e.g. "Crown". */
    catalogue?: string;
    page: number;
    serial: string;
    collection: string;
    /** Parent collection when a catalogue collection is split into designs, e.g. "Glimmer Foil". */
    family?: string;
    shade: string;
    composition: string;
    width: string;
    /** Fabric weight, e.g. "250 gsm", when the catalogue prints it. */
    weight?: string;
    /** Ids of fabrics sold with this one as double-layer curtains (sheer behind, blackout in front). */
    pairs?: string[];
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
    /** Parent collection name; equals name when the collection isn't split. */
    family: string;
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
export const FABRIC_TYPES = ["Sheers", "Textured Weaves", "Blackout", "More Fabrics"] as const;
export type FabricType = (typeof FABRIC_TYPES)[number];

const TYPE_BLURBS: Record<FabricType, string> = {
    Sheers: "Light, airy voiles and sheers, plain, foiled or embroidered with leaves, trees and motifs.",
    "Textured Weaves": "Herringbone, crinkle and foil finishes with depth you can feel.",
    Blackout: "Room-darkening fabrics, plain and embossed, for bedrooms and media rooms.",
    "More Fabrics": "Other fabrics from our catalogues.",
};

const COLLECTION_TYPES: Record<string, FabricType> = {
    vicinia: "Sheers",
    aspire: "Sheers",
    alpha: "Sheers",
    sparkle: "Sheers",
    dubai: "Textured Weaves",
    "spring-foil": "Sheers", // a sheer foil
    "midnight-guard": "Blackout",
    husk: "Textured Weaves",
    // Empire (54" shiny jacquards, one collection per design number)
    "empire-101": "Textured Weaves",
    "empire-102": "Textured Weaves",
    "empire-104": "Textured Weaves",
    "b-soft": "Textured Weaves",
    campus: "Textured Weaves",
    "turkish-metallic": "Textured Weaves",
    "audi-vol-1": "Textured Weaves",
    "audi-vol-2": "Textured Weaves",
    crown: "Textured Weaves",
    spring: "Textured Weaves", // 120 gsm linen-look cotton blend (not Volume 12's Spring Foil)
    "g-20": "Textured Weaves",
    lexus: "Textured Weaves", // 328 gsm herringbone
    finland: "Textured Weaves", // 270 gsm jacquards
    sapphire: "Textured Weaves", // 260 gsm jacquards
    twister: "Textured Weaves", // 265 gsm
    jackpot: "Textured Weaves", // jacquard
    pearl: "Textured Weaves", // distressed jacquard (Self-Pearl)
    // Sheer World (plain sheers and voiles)
    torento: "Sheers",
    opal: "Sheers",
    "vibgyor-plain": "Sheers",
    "vibgyor-lining": "Sheers",
    "floss-net-jhad": "Sheers",
    "floss-net-texture": "Sheers",
    micro: "Sheers",
    ador: "Sheers",
    vellore: "Sheers",
    "oranza-khadi": "Sheers",
    "bombay-magic": "Sheers",
    // Kynar (54" jacquards)
    "club-foil": "Textured Weaves",
    elana: "Textured Weaves",
    "auli-107": "Textured Weaves",
    etta: "Textured Weaves",
    almaity: "Textured Weaves",
    manila: "Textured Weaves",
    "geneva-1": "Textured Weaves",
    "geneva-2": "Textured Weaves",
    "simona-5491": "Textured Weaves",
    focus: "Sheers", // 120 gsm plain voile
    punch: "Sheers", // 105 gsm striped voile
    // Volume 11 (48" jacquards)
    stannley: "Textured Weaves",
    morgan: "Textured Weaves",
    leona: "Textured Weaves",
    excellence: "Textured Weaves",
    "digital-foil": "Textured Weaves",
    spain: "Textured Weaves",
    // Skyraa (54" jacquards and textures)
    "new-heritage": "Textured Weaves",
    "earthen-lilen": "Textured Weaves",
    bubbles: "Textured Weaves",
    roger: "Textured Weaves",
    brovo: "Textured Weaves",
    lavelle: "Textured Weaves",
    macroni: "Textured Weaves",
    "blackout-plain": "Blackout",
};

/**
 * Fabric type for a collection: its own entry above, then keywords in its name (so a
 * "Midnight Guard Sheer Voile" is a sheer even though its family is a blackout), then its family's entry.
 */
export function fabricTypeFor(collection: string, family?: string): FabricType {
    // "Spring Foil (Washington)": a name several catalogues share carries its catalogue; type by the name.
    collection = collection.replace(/\s*\([^)]*\)$/, "");
    const slug = slugifyCollection(collection);
    if (COLLECTION_TYPES[slug]) return COLLECTION_TYPES[slug];
    if (/\bemb\b|embroider|sheer|voile/i.test(collection)) return "Sheers";
    if (/blackout|dimout/i.test(collection)) return "Blackout";
    if (/foil|jacquard|weave|texture/i.test(collection)) return "Textured Weaves";
    if (family && family !== collection) return fabricTypeFor(family);
    return "More Fabrics";
}

// Embroidered sheers (by family) list after the plain ones. Names with "Emb" are caught by keyword.
const EMBROIDERED_FAMILIES = new Set(["vicinia", "aspire", "alpha", "sparkle"]);

/** True for embroidered fabrics, which list after plain ones within a type. */
export function isEmbroidered(collection: string, family?: string): boolean {
    if (/\bemb\b|embroider/i.test(collection)) return true;
    return EMBROIDERED_FAMILIES.has(slugifyCollection(family ?? collection));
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
            family: f.family ?? f.collection,
            type: fabricTypeFor(f.collection, f.family),
            fabrics: [],
        };
        group.fabrics.push(f);
        map.set(slug, group);
    }
    const groups = [...map.values()];
    for (const g of groups) g.fabrics.sort((a, b) => a.page - b.page);
    // Plain fabrics before embroidered ones; then largest families first; a split family's designs stay together: numbered designs ("Crown 101")
    // in number order, named ones ("Glimmer Foil Mist") in catalogue order.
    const familySize = new Map<string, number>();
    for (const g of groups) familySize.set(g.family, (familySize.get(g.family) ?? 0) + g.fabrics.length);
    const designNo = (name: string) => Number(/\s(\d+)$/.exec(name)?.[1] ?? NaN);
    const emb = (g: FabricCollectionGroup) => (isEmbroidered(g.name, g.family) ? 1 : 0);
    return groups.sort(
        (a, b) =>
            emb(a) - emb(b) ||
            familySize.get(b.family)! - familySize.get(a.family)! ||
            a.family.localeCompare(b.family) ||
            (designNo(a.name) - designNo(b.name) || 0) ||
            a.fabrics[0].page - b.fabrics[0].page,
    );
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
