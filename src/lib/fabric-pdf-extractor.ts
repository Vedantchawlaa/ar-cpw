// Pure PDF fabric & product sample text metadata extractor (zero relative imports for Node strip-types tests).

export type FabricSampleCategory = "Curtains" | "Sheers" | "Blinds" | "Upholstery";

export interface ParsedFabricMetadata {
    name: string;
    code: string;
    category: FabricSampleCategory;
    rate: number | null;
    subtitle: string;
    description: string;
}

const BOILERPLATE_LINE_RE = /^(?:page\s+\d+(?:\s+of\s+\d+)?|https?:\/\/|www\.|@|copyright|\d+\s*$)/i;

function detectCategory(text: string): FabricSampleCategory {
    const lower = text.toLowerCase();
    if (/\b(sheer|voile|organza|net curtain|tissue)\b/.test(lower)) return "Sheers";
    if (/\b(blind|zebra|roman|roller|honeycomb|venetian)\b/.test(lower)) return "Blinds";
    if (/\b(sofa|upholstery|boucle|bouclé|cushion|leatherette|martindale)\b/.test(lower)) return "Upholstery";
    return "Curtains";
}

function extractRate(text: string): number | null {
    const match = text.match(/(?:₹|rs\.?|inr|mrp|rate)\s*[:\-]?\s*([0-9][0-9,]{1,6})/i);
    if (!match) return null;
    const n = Number(match[1].replace(/,/g, ""));
    return Number.isFinite(n) && n >= 50 && n <= 100000 ? n : null;
}

function extractCode(text: string): string {
    const match = text.match(
        /\b(?:art(?:icle)?\.?\s*(?:no\.?)?|code|sku|design\s*(?:no\.?)?|shade|ref)\s*[:#\-]?\s*([A-Z0-9][A-Z0-9\-/]{1,16})\b/i,
    );
    if (match) return match[1].toUpperCase();

    const tokenMatch = text.match(/\b([A-Z]{1,4}-\d{2,5})\b/);
    return tokenMatch ? tokenMatch[1] : "";
}

function extractSpecs(text: string): string {
    const parts: string[] = [];
    const widthMatch = text.match(/\b(\d{2,3}\s*(?:cm|cms|inches|inch|"|''))\b/i);
    if (widthMatch) parts.push(`Width ${widthMatch[1].replace(/\s+/g, " ").trim()}`);

    const gsmMatch = text.match(/\b(\d{2,4}\s*gsm)\b/i);
    if (gsmMatch) parts.push(gsmMatch[1].toUpperCase());

    const materials = ["Linen", "Velvet", "Cotton", "Polyester", "Blackout", "Dimout", "Jacquard", "Silk", "Organza", "Boucle"];
    for (const mat of materials) {
        if (new RegExp(`\\b${mat}\\b`, "i").test(text)) {
            parts.push(mat);
            break;
        }
    }
    return parts.join(" · ");
}

/** Extracts clean fabric sample title, code, category, price, and subtitle from a PDF page's text. */
export function parseFabricPageMetadata(
    rawPageText: string,
    pageNumber: number,
    fallbackPrefix = "Fabric Sample",
): ParsedFabricMetadata {
    const cleanedLines = rawPageText
        .split(/\r?\n/)
        .map((l) => l.replace(/\s+/g, " ").trim())
        .filter((l) => l.length >= 2 && !BOILERPLATE_LINE_RE.test(l));

    const joined = cleanedLines.join(" ");
    const category = detectCategory(joined);
    const code = extractCode(joined);
    const rate = extractRate(joined);
    const specs = extractSpecs(joined);

    const candidateTitle = cleanedLines.find((line) => /[a-zA-Z]{3,}/.test(line) && line.length <= 72);
    const name = candidateTitle
        ? candidateTitle
        : code
          ? `${fallbackPrefix} ${code}`
          : `${fallbackPrefix} #${pageNumber}`;

    const subtitle = specs || (code ? `Code ${code} · ${category}` : category);

    const descriptionLines = cleanedLines.filter((l) => l !== name).slice(0, 3);
    const description =
        descriptionLines.join(" — ").slice(0, 220) ||
        `Curated ${category.toLowerCase()} swatch tailored to floor-length pleats and blinds.`;

    return {
        name,
        code,
        category,
        rate,
        subtitle,
        description,
    };
}
