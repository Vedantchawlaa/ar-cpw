/** Rounds raw fabric requirement using studio half-metre ceiling rule. */
const roundHalfUp = (raw: number): number => {
    if (!(raw > 0)) return 0;
    const whole = Math.floor(raw);
    const decimal = raw - whole;
    if (decimal === 0) return whole;
    return decimal < 0.5 ? whole + 0.5 : whole + 1;
};

/** Studio blind sq.ft. formula: min 39" height, min 11 sqft per blind. */
const calcBlindAreaSqft = (widthInches: number, heightInches: number, count: number): number => {
    if (!(widthInches > 0) || !(heightInches > 0) || !(count > 0)) return 0;
    const effectiveHeight = Math.max(heightInches, 39);
    const perBlind = Math.max(Math.ceil((widthInches * effectiveHeight) / 144), 11);
    return perBlind * count;
};

export type BhkPresetId = "1bhk" | "2bhk" | "3bhk";

export interface InstantEstimateWindowSpec {
    label: string;
    widthInches: number;
    heightInches: number;
    panels: number;
}

export interface BhkPresetConfig {
    id: BhkPresetId;
    label: string;
    shortLabel: string;
    summary: string;
    curtainWindows: InstantEstimateWindowSpec[];
    blindCount: number;
    blindWidthInches: number;
    blindHeightInches: number;
}

export const BHK_PRESETS: Record<BhkPresetId, BhkPresetConfig> = {
    "1bhk": {
        id: "1bhk",
        label: "1 BHK Residence",
        shortLabel: "1 BHK",
        summary: "Living window + 1 Bedroom",
        curtainWindows: [
            { label: "Living Room Opening", widthInches: 96, heightInches: 96, panels: 4 },
            { label: "Master Bedroom", widthInches: 66, heightInches: 84, panels: 3 },
        ],
        blindCount: 1,
        blindWidthInches: 42,
        blindHeightInches: 48,
    },
    "2bhk": {
        id: "2bhk",
        label: "2 BHK Residence",
        shortLabel: "2 BHK",
        summary: "Living window + 2 Bedrooms",
        curtainWindows: [
            { label: "Living Room Opening", widthInches: 96, heightInches: 96, panels: 4 },
            { label: "Master Bedroom", widthInches: 66, heightInches: 84, panels: 3 },
            { label: "Bedroom 2", widthInches: 66, heightInches: 84, panels: 3 },
        ],
        blindCount: 2,
        blindWidthInches: 42,
        blindHeightInches: 48,
    },
    "3bhk": {
        id: "3bhk",
        label: "3 BHK Residence",
        shortLabel: "3 BHK",
        summary: "Living/Dining opening + 3 Bedrooms",
        curtainWindows: [
            { label: "Living / Dining Opening", widthInches: 108, heightInches: 96, panels: 5 },
            { label: "Master Bedroom", widthInches: 66, heightInches: 84, panels: 3 },
            { label: "Bedroom 2", widthInches: 66, heightInches: 84, panels: 3 },
            { label: "Bedroom 3", widthInches: 66, heightInches: 84, panels: 3 },
        ],
        blindCount: 3,
        blindWidthInches: 42,
        blindHeightInches: 48,
    },
};

export const FABRIC_PRICE_TIERS = [
    { label: "Classic Weaves", rate: 350, note: "Embossed & solid plains" },
    { label: "Signature Linen", rate: 650, note: "Linen blends & blackout" },
    { label: "Atelier Luxury", rate: 1050, note: "Heavy velvets & mill jacquards" },
] as const;

export const DEFAULT_ESTIMATE_RATES = {
    pricePerMeter: 650,
    sheerPricePerMeter: 275,
    trackRatePerFoot: 190,
    stitchingPerPanel: 150,
    blindRatePerSqft: 175,
} as const;

export interface InstantEstimateInput {
    bhk: BhkPresetId;
    withSheer: boolean;
    withBlinds: boolean;
    pricePerMeter: number;
    sheerPricePerMeter?: number;
    trackRatePerFoot?: number;
    stitchingPerPanel?: number;
    blindRatePerSqft?: number;
}

export interface EstimateLineItem {
    key: "mainFabric" | "sheerFabric" | "tracks" | "stitching" | "blinds";
    label: string;
    detail: string;
    amount: number;
}

export interface InstantEstimateResult {
    preset: BhkPresetConfig;
    withSheer: boolean;
    withBlinds: boolean;
    pricePerMeter: number;
    curtainWindowCount: number;
    mainPanels: number;
    mainFabricMeters: number;
    mainTrackFeet: number;
    sheerPanels: number;
    sheerFabricMeters: number;
    sheerTrackFeet: number;
    totalTrackFeet: number;
    totalStitchingPanels: number;
    blindCount: number;
    blindSqft: number;
    lines: EstimateLineItem[];
    totalAmount: number;
    rangeLow: number;
    rangeHigh: number;
}

const cleanRate = (value: number | undefined, fallback: number, min = 0, max = 25000): number => {
    if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
    return Math.min(max, Math.max(min, Math.round(value)));
};

/**
 * Computes an itemized instant home drapery & blinds estimate for 1/2/3 BHK
 * configurations using the studio's standard fabric drop, track footage, stitching,
 * and minimum-area blind calculations.
 */
export function calculateInstantEstimate(input: InstantEstimateInput): InstantEstimateResult {
    const preset = BHK_PRESETS[input.bhk] ?? BHK_PRESETS["2bhk"];
    const pricePerMeter = cleanRate(input.pricePerMeter, DEFAULT_ESTIMATE_RATES.pricePerMeter, 50, 10000);
    const sheerPricePerMeter = cleanRate(input.sheerPricePerMeter, DEFAULT_ESTIMATE_RATES.sheerPricePerMeter, 0, 10000);
    const trackRatePerFoot = cleanRate(input.trackRatePerFoot, DEFAULT_ESTIMATE_RATES.trackRatePerFoot, 0, 5000);
    const stitchingPerPanel = cleanRate(input.stitchingPerPanel, DEFAULT_ESTIMATE_RATES.stitchingPerPanel, 0, 2000);
    const blindRatePerSqft = cleanRate(input.blindRatePerSqft, DEFAULT_ESTIMATE_RATES.blindRatePerSqft, 0, 5000);

    let mainPanels = 0;
    let mainFabricMeters = 0;
    let totalWidthInches = 0;

    for (const win of preset.curtainWindows) {
        mainPanels += win.panels;
        totalWidthInches += win.widthInches;
        mainFabricMeters += roundHalfUp(((win.heightInches + 15) / 39) * win.panels);
    }

    const mainTrackFeet = Number((totalWidthInches / 12).toFixed(1));
    const sheerPanels = input.withSheer ? mainPanels : 0;
    const sheerFabricMeters = input.withSheer ? mainFabricMeters : 0;
    const sheerTrackFeet = input.withSheer ? mainTrackFeet : 0;
    const totalTrackFeet = Number((mainTrackFeet + sheerTrackFeet).toFixed(1));
    const totalStitchingPanels = mainPanels + sheerPanels;

    const blindCount = input.withBlinds ? preset.blindCount : 0;
    const blindSqft = input.withBlinds
        ? calcBlindAreaSqft(preset.blindWidthInches, preset.blindHeightInches, preset.blindCount)
        : 0;

    const mainFabricAmount = Math.round(mainFabricMeters * pricePerMeter);
    const sheerFabricAmount = input.withSheer ? Math.round(sheerFabricMeters * sheerPricePerMeter) : 0;
    const tracksAmount = Math.round(totalTrackFeet * trackRatePerFoot);
    const stitchingAmount = Math.round(totalStitchingPanels * stitchingPerPanel);
    const blindsAmount = input.withBlinds ? Math.round(blindSqft * blindRatePerSqft) : 0;

    const lines: EstimateLineItem[] = [
        {
            key: "mainFabric",
            label: "Main Curtain Fabric",
            detail: `${mainFabricMeters} mtr × ₹${pricePerMeter.toLocaleString("en-IN")}/mtr (${mainPanels} panels)`,
            amount: mainFabricAmount,
        },
    ];

    if (input.withSheer) {
        lines.push({
            key: "sheerFabric",
            label: "Sheer Curtain Fabric",
            detail: `${sheerFabricMeters} mtr × ₹${sheerPricePerMeter.toLocaleString("en-IN")}/mtr (${sheerPanels} panels)`,
            amount: sheerFabricAmount,
        });
    }

    lines.push({
        key: "tracks",
        label: input.withSheer ? "Double Tracks (Main + Sheer)" : "Jumbo Silent Tracks",
        detail: `${totalTrackFeet} ft × ₹${trackRatePerFoot.toLocaleString("en-IN")}/ft`,
        amount: tracksAmount,
    });

    lines.push({
        key: "stitching",
        label: "Atelier Tailoring & Buckram",
        detail: `${totalStitchingPanels} panels × ₹${stitchingPerPanel.toLocaleString("en-IN")}/panel`,
        amount: stitchingAmount,
    });

    if (input.withBlinds) {
        lines.push({
            key: "blinds",
            label: "Window Blinds",
            detail: `${blindCount} ${blindCount === 1 ? "blind" : "blinds"} · ${blindSqft} sqft × ₹${blindRatePerSqft.toLocaleString("en-IN")}/sqft`,
            amount: blindsAmount,
        });
    }

    const totalAmount = lines.reduce((sum, line) => sum + line.amount, 0);
    // Round editorial range to nearest ₹500 for clean customer guidance
    const round500 = (n: number) => Math.round(n / 500) * 500;
    const rangeLow = round500(totalAmount * 0.9);
    const rangeHigh = round500(totalAmount * 1.1);

    return {
        preset,
        withSheer: input.withSheer,
        withBlinds: input.withBlinds,
        pricePerMeter,
        curtainWindowCount: preset.curtainWindows.length,
        mainPanels,
        mainFabricMeters,
        mainTrackFeet,
        sheerPanels,
        sheerFabricMeters,
        sheerTrackFeet,
        totalTrackFeet,
        totalStitchingPanels,
        blindCount,
        blindSqft,
        lines,
        totalAmount,
        rangeLow,
        rangeHigh,
    };
}

export function buildInstantEstimateWhatsAppHref(estimate: InstantEstimateResult): string {
    const lines = [
        `Hi Chawla Parde Wala, I tried the Instant Estimate calculator:`,
        `• Home: ${estimate.preset.shortLabel} (${estimate.preset.summary})`,
        `• Sheer: ${estimate.withSheer ? "With Sheer" : "Without Sheer"}`,
        `• Blinds: ${estimate.withBlinds ? `With Blinds (${estimate.blindCount} windows / ${estimate.blindSqft} sqft)` : "Without Blinds"}`,
        `• Main Fabric Price: ₹${estimate.pricePerMeter.toLocaleString("en-IN")}/mtr (${estimate.mainFabricMeters} mtr)`,
        `• Estimated Total: ₹${estimate.totalAmount.toLocaleString("en-IN")} (approx. ₹${estimate.rangeLow.toLocaleString("en-IN")} – ₹${estimate.rangeHigh.toLocaleString("en-IN")})`,
        `Please help schedule a free site measurement.`,
    ];
    return `https://wa.me/917404618501?text=${encodeURIComponent(lines.join("\n"))}`;
}
