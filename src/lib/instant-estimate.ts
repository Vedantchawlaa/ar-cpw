/** Rounds raw fabric requirement using studio half-metre ceiling rule. */
const roundHalfUp = (raw: number): number => {
    if (!(raw > 0)) return 0;
    const whole = Math.floor(raw);
    const decimal = raw - whole;
    if (decimal === 0) return whole;
    return decimal < 0.5 ? whole + 0.5 : whole + 1;
};

export type BhkPresetId = "1rk" | "1bhk" | "2bhk" | "3bhk" | "4bhk" | "5bhk" | "custom";

/** Suggests main curtain panels from width in inches: max(1, floor(width / 18)). */
export function suggestCustomPanels(widthInches: number): number {
    if (!(widthInches > 0)) return 1;
    return Math.max(1, Math.floor(widthInches / 18));
}

export interface InstantEstimateWindowSpec {
    label: string;
    widthInches: number;
    heightInches: number;
    panels: number;
}

export const BLIND_ZONE_DEFAULTS = {
    kitchen: { label: "Kitchen Blind", defaultSqft: 30, rangeLabel: "30 sqft", defaultRatePerSqft: 550 },
    bathroom: { label: "Bathroom Blinds", defaultSqft: 13, rangeLabel: "11–15 sqft", defaultRatePerSqft: 250 },
    stairs: { label: "Staircase Blind", defaultSqft: 45, rangeLabel: "40–50 sqft", defaultRatePerSqft: 250 },
} as const;

export interface BlindZoneSelection {
    kitchenCount?: number;
    kitchenSqft?: number;
    bathroomCount?: number;
    bathroomSqft?: number;
    stairsCount?: number;
    stairsSqft?: number;
}

export interface BhkPresetConfig {
    id: BhkPresetId;
    label: string;
    shortLabel: string;
    summary: string;
    curtainWindows: InstantEstimateWindowSpec[];
    kitchenBlindCount: number;
    bathroomBlindCount: number;
    stairsBlindCount: number;
}

export const BHK_PRESETS: Record<BhkPresetId, BhkPresetConfig> = {
    "1rk": {
        id: "1rk",
        label: "1 RK / Studio",
        shortLabel: "1 RK",
        summary: "1 room · 120\" drop · 6 main + 6 sheer",
        curtainWindows: [
            { label: "Studio Main Window", widthInches: 108, heightInches: 120, panels: 6 },
        ],
        kitchenBlindCount: 1,
        bathroomBlindCount: 1,
        stairsBlindCount: 0,
    },
    "1bhk": {
        id: "1bhk",
        label: "1 BHK Residence",
        shortLabel: "1 BHK",
        summary: "Lobby (6) + 1 Bedroom (3) · 120\" drop",
        curtainWindows: [
            { label: "Lobby / Living Opening", widthInches: 108, heightInches: 120, panels: 6 },
            { label: "Master Bedroom", widthInches: 54, heightInches: 120, panels: 3 },
        ],
        kitchenBlindCount: 1,
        bathroomBlindCount: 1,
        stairsBlindCount: 0,
    },
    "2bhk": {
        id: "2bhk",
        label: "2 BHK Residence",
        shortLabel: "2 BHK",
        summary: "Lobby (6) + 2 Bedrooms (4 + 3) · 120\" drop",
        curtainWindows: [
            { label: "Lobby / Living Opening", widthInches: 108, heightInches: 120, panels: 6 },
            { label: "Master Bedroom", widthInches: 72, heightInches: 120, panels: 4 },
            { label: "Bedroom 2", widthInches: 54, heightInches: 120, panels: 3 },
        ],
        kitchenBlindCount: 1,
        bathroomBlindCount: 2,
        stairsBlindCount: 0,
    },
    "3bhk": {
        id: "3bhk",
        label: "3 BHK Residence",
        shortLabel: "3 BHK",
        summary: "Lobby (8) + 3 Bedrooms (4 + 4 + 3) · 120\" drop",
        curtainWindows: [
            { label: "Lobby / Living Opening", widthInches: 144, heightInches: 120, panels: 8 },
            { label: "Master Bedroom", widthInches: 72, heightInches: 120, panels: 4 },
            { label: "Bedroom 2", widthInches: 72, heightInches: 120, panels: 4 },
            { label: "Bedroom 3", widthInches: 54, heightInches: 120, panels: 3 },
        ],
        kitchenBlindCount: 1,
        bathroomBlindCount: 3,
        stairsBlindCount: 0,
    },
    "4bhk": {
        id: "4bhk",
        label: "4 BHK Residence",
        shortLabel: "4 BHK",
        summary: "Lobby (8) + 4 Bedrooms (4 + 4 + 4 + 3) · 120\" drop",
        curtainWindows: [
            { label: "Lobby / Living Opening", widthInches: 144, heightInches: 120, panels: 8 },
            { label: "Master Bedroom", widthInches: 72, heightInches: 120, panels: 4 },
            { label: "Bedroom 2", widthInches: 72, heightInches: 120, panels: 4 },
            { label: "Bedroom 3", widthInches: 72, heightInches: 120, panels: 4 },
            { label: "Bedroom 4", widthInches: 54, heightInches: 120, panels: 3 },
        ],
        kitchenBlindCount: 1,
        bathroomBlindCount: 4,
        stairsBlindCount: 1,
    },
    "5bhk": {
        id: "5bhk",
        label: "5 BHK / Duplex Villa",
        shortLabel: "5 BHK",
        summary: "Lobby & Lounge (8 + 6) + 5 Bedrooms · 120\" drop",
        curtainWindows: [
            { label: "Lobby / Living Opening", widthInches: 144, heightInches: 120, panels: 8 },
            { label: "Dining / Lounge Opening", widthInches: 108, heightInches: 120, panels: 6 },
            { label: "Master Bedroom", widthInches: 72, heightInches: 120, panels: 4 },
            { label: "Bedroom 2", widthInches: 72, heightInches: 120, panels: 4 },
            { label: "Bedroom 3", widthInches: 72, heightInches: 120, panels: 4 },
            { label: "Bedroom 4", widthInches: 54, heightInches: 120, panels: 3 },
            { label: "Bedroom 5", widthInches: 54, heightInches: 120, panels: 3 },
        ],
        kitchenBlindCount: 1,
        bathroomBlindCount: 5,
        stairsBlindCount: 1,
    },
    custom: {
        id: "custom",
        label: "Custom Home / Windows",
        shortLabel: "Custom",
        summary: "Your custom rooms & panel counts",
        curtainWindows: [
            { label: "Lobby / Living Opening", widthInches: 108, heightInches: 120, panels: 6 },
            { label: "Bedroom Window", widthInches: 72, heightInches: 120, panels: 4 },
        ],
        kitchenBlindCount: 1,
        bathroomBlindCount: 1,
        stairsBlindCount: 0,
    },
};

export const FABRIC_PRICE_TIERS = [
    { label: "Classic Weaves", rate: 350, note: "Embossed & solid plains" },
    { label: "Signature Linen", rate: 500, note: "Linen blends & blackout" },
    { label: "Atelier Luxury", rate: 950, note: "Heavy velvets & mill jacquards" },
] as const;

export const SHEER_PRICE_TIERS = [
    { label: "Voile / Net", rate: 250, note: "Soft daylight net" },
    { label: "Organza Khadi", rate: 400, note: "Textured daylight sheen" },
    { label: "Linen Sheer", rate: 600, note: "Boutique linen weave" },
] as const;

export const STITCHING_STYLE_TIERS = [
    { label: "Pinch / Box Pleat", rate: 250, note: "Classic tailored heading" },
    { label: "Ripple Fold / Eyelet", rate: 300, note: "Architectural wave finish" },
    { label: "Lined / Heavy Pleat", rate: 350, note: "Blackout lined & weighted" },
] as const;

export type TrackTypeId = "basic" | "heavy" | "designer" | "motorized";

export interface TrackTypeConfig {
    id: TrackTypeId;
    label: string;
    ratePerFoot: number;
    motorRatePerTrack?: number;
    note: string;
}

export const TRACK_TYPES: readonly TrackTypeConfig[] = [
    { id: "basic", label: "Basic", ratePerFoot: 200, note: "Standard silent channel" },
    { id: "heavy", label: "Heavy", ratePerFoot: 350, note: "Heavy-duty reinforced rail" },
    { id: "designer", label: "Designer", ratePerFoot: 450, note: "Finish rail (Gold, Black, Rose)" },
    { id: "motorized", label: "Motorised", ratePerFoot: 650, motorRatePerTrack: 7500, note: "Remote & smart home track" },
];

export const DEFAULT_ESTIMATE_RATES = {
    pricePerMeter: 500,
    sheerPricePerMeter: 400,
    trackRatePerFoot: 200,
    motorCostPerTrack: 7500,
    stitchingPerPanel: 300,
    blindRatePerSqft: 250,
    kitchenBlindRatePerSqft: 550,
} as const;

export interface InstantEstimateInput {
    bhk: BhkPresetId;
    withTracks?: boolean;
    trackType?: TrackTypeId;
    withSheer: boolean;
    withBlinds: boolean;
    pricePerMeter: number;
    sheerPricePerMeter?: number;
    trackRatePerFoot?: number;
    motorCostPerTrack?: number;
    stitchingPerPanel?: number;
    blindRatePerSqft?: number;
    kitchenBlindRatePerSqft?: number;
    customWindows?: InstantEstimateWindowSpec[];
    blindZones?: BlindZoneSelection;
}

export interface EstimateLineItem {
    key: "mainFabric" | "sheerFabric" | "tracks" | "motors" | "stitching" | "kitchenBlinds" | "bathroomBlinds" | "stairsBlinds";
    label: string;
    detail: string;
    amount: number;
}

export interface InstantEstimateResult {
    preset: BhkPresetConfig;
    withTracks: boolean;
    trackType: TrackTypeConfig;
    withSheer: boolean;
    withBlinds: boolean;
    pricePerMeter: number;
    sheerPricePerMeter: number;
    trackRatePerFoot: number;
    motorCostPerTrack: number;
    motorCount: number;
    stitchingPerPanel: number;
    curtainWindowCount: number;
    mainPanels: number;
    mainFabricMeters: number;
    mainTrackFeet: number;
    sheerPanels: number;
    sheerFabricMeters: number;
    sheerTrackFeet: number;
    totalTrackFeet: number;
    trackCount: number;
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
 * Computes an itemized instant home drapery & blinds estimate across 1RK through
 * 5BHK configurations using the studio's standard fabric drop, track footage,
 * stitching, and minimum-area blind calculations.
 */
export function calculateInstantEstimate(input: InstantEstimateInput): InstantEstimateResult {
    const preset = BHK_PRESETS[input.bhk] ?? BHK_PRESETS["2bhk"];
    const withTracks = input.withTracks !== false;
    const trackOption = TRACK_TYPES.find((t) => t.id === input.trackType) ?? TRACK_TYPES[0];
    const pricePerMeter = cleanRate(input.pricePerMeter, DEFAULT_ESTIMATE_RATES.pricePerMeter, 50, 10000);
    const sheerPricePerMeter = cleanRate(input.sheerPricePerMeter, DEFAULT_ESTIMATE_RATES.sheerPricePerMeter, 50, 10000);
    const trackRatePerFoot = cleanRate(input.trackRatePerFoot, trackOption.ratePerFoot, 0, 10000);
    const motorCostPerTrack = trackOption.motorRatePerTrack
        ? cleanRate(input.motorCostPerTrack, trackOption.motorRatePerTrack, 0, 50000)
        : 0;
    const stitchingPerPanel = cleanRate(input.stitchingPerPanel, DEFAULT_ESTIMATE_RATES.stitchingPerPanel, 0, 2000);
    const blindRatePerSqft = cleanRate(input.blindRatePerSqft, DEFAULT_ESTIMATE_RATES.blindRatePerSqft, 0, 5000);
    const kitchenBlindRatePerSqft = cleanRate(
        input.kitchenBlindRatePerSqft,
        DEFAULT_ESTIMATE_RATES.kitchenBlindRatePerSqft,
        0,
        5000
    );

    const activeWindows = input.bhk === "custom" && input.customWindows
        ? input.customWindows
        : preset.curtainWindows;

    let mainPanels = 0;
    let mainFabricMeters = 0;
    let totalWidthInches = 0;
    let activeTrackWindows = 0;

    for (const win of activeWindows) {
        const w = Math.max(0, Number(win.widthInches) || 0);
        const h = Math.max(0, Number(win.heightInches) || 0);
        const panels = Math.max(0, Math.round(Number(win.panels) || 0));
        mainPanels += panels;
        totalWidthInches += w;
        if (w > 0) activeTrackWindows += 1;
        if (h > 0 && panels > 0) {
            mainFabricMeters += roundHalfUp(((h + 15) / 39) * panels);
        }
    }

    const baseTrackFeet = Number((totalWidthInches / 12).toFixed(1));
    const mainTrackFeet = withTracks ? baseTrackFeet : 0;
    const sheerPanels = input.withSheer ? mainPanels : 0;
    const sheerFabricMeters = input.withSheer ? mainFabricMeters : 0;
    const sheerTrackFeet = withTracks && input.withSheer ? baseTrackFeet : 0;
    const totalTrackFeet = Number((mainTrackFeet + sheerTrackFeet).toFixed(1));
    const trackCount = withTracks ? (input.withSheer ? activeTrackWindows * 2 : activeTrackWindows) : 0;
    const motorCount = withTracks && trackOption.id === "motorized" ? trackCount : 0;
    const totalStitchingPanels = mainPanels + sheerPanels;

    const zones = input.blindZones;
    const kitchenCount = input.withBlinds
        ? Math.max(0, Math.round(zones?.kitchenCount ?? preset.kitchenBlindCount))
        : 0;
    const kitchenSqftEach = Math.max(1, Math.round(zones?.kitchenSqft ?? BLIND_ZONE_DEFAULTS.kitchen.defaultSqft));
    const bathroomCount = input.withBlinds
        ? Math.max(0, Math.round(zones?.bathroomCount ?? preset.bathroomBlindCount))
        : 0;
    const bathroomSqftEach = Math.max(1, Math.round(zones?.bathroomSqft ?? BLIND_ZONE_DEFAULTS.bathroom.defaultSqft));
    const stairsCount = input.withBlinds
        ? Math.max(0, Math.round(zones?.stairsCount ?? preset.stairsBlindCount))
        : 0;
    const stairsSqftEach = Math.max(1, Math.round(zones?.stairsSqft ?? BLIND_ZONE_DEFAULTS.stairs.defaultSqft));

    const kitchenSqft = kitchenCount * kitchenSqftEach;
    const bathroomSqft = bathroomCount * bathroomSqftEach;
    const stairsSqft = stairsCount * stairsSqftEach;
    const blindCount = kitchenCount + bathroomCount + stairsCount;
    const blindSqft = kitchenSqft + bathroomSqft + stairsSqft;

    const mainFabricAmount = Math.round(mainFabricMeters * pricePerMeter);
    const sheerFabricAmount = input.withSheer ? Math.round(sheerFabricMeters * sheerPricePerMeter) : 0;
    const tracksAmount = withTracks ? Math.round(totalTrackFeet * trackRatePerFoot) : 0;
    const motorsAmount = motorCount * motorCostPerTrack;
    const stitchingAmount = Math.round(totalStitchingPanels * stitchingPerPanel);
    const kitchenBlindsAmount = kitchenSqft * kitchenBlindRatePerSqft;
    const bathroomBlindsAmount = bathroomSqft * blindRatePerSqft;
    const stairsBlindsAmount = stairsSqft * blindRatePerSqft;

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

    if (withTracks) {
        lines.push({
            key: "tracks",
            label: input.withSheer
                ? `${trackOption.label} Double Tracks (Main + Sheer)`
                : `${trackOption.label} Curtain Tracks`,
            detail: `${totalTrackFeet} ft × ₹${trackRatePerFoot.toLocaleString("en-IN")}/ft`,
            amount: tracksAmount,
        });
        if (motorCount > 0) {
            lines.push({
                key: "motors",
                label: "Track Motors",
                detail: `${motorCount} ${motorCount === 1 ? "track" : "tracks"} × ₹${motorCostPerTrack.toLocaleString("en-IN")}/track`,
                amount: motorsAmount,
            });
        }
    }

    lines.push({
        key: "stitching",
        label: "Atelier Tailoring",
        detail: `${totalStitchingPanels} panels × ₹${stitchingPerPanel.toLocaleString("en-IN")}/panel (₹250–₹350 by stitching)`,
        amount: stitchingAmount,
    });

    if (input.withBlinds) {
        if (kitchenCount > 0) {
            lines.push({
                key: "kitchenBlinds",
                label: "Kitchen Blinds",
                detail: `${kitchenCount} ${kitchenCount === 1 ? "blind" : "blinds"} · ${kitchenSqft} sqft × ₹${kitchenBlindRatePerSqft.toLocaleString("en-IN")}/sqft`,
                amount: kitchenBlindsAmount,
            });
        }
        if (bathroomCount > 0) {
            lines.push({
                key: "bathroomBlinds",
                label: "Bathroom Blinds",
                detail: `${bathroomCount} ${bathroomCount === 1 ? "blind" : "blinds"} · ${bathroomSqft} sqft (${bathroomSqftEach} sqft ea, 11–15) × ₹${blindRatePerSqft.toLocaleString("en-IN")}/sqft`,
                amount: bathroomBlindsAmount,
            });
        }
        if (stairsCount > 0) {
            lines.push({
                key: "stairsBlinds",
                label: "Staircase Blinds",
                detail: `${stairsCount} ${stairsCount === 1 ? "blind" : "blinds"} · ${stairsSqft} sqft (${stairsSqftEach} sqft ea, 40–50) × ₹${blindRatePerSqft.toLocaleString("en-IN")}/sqft`,
                amount: stairsBlindsAmount,
            });
        }
    }

    const totalAmount = lines.reduce((sum, line) => sum + line.amount, 0);
    // Round editorial range to nearest ₹500 for clean customer guidance
    const round500 = (n: number) => Math.round(n / 500) * 500;
    const rangeLow = round500(totalAmount * 0.9);
    const rangeHigh = round500(totalAmount * 1.1);

    return {
        preset,
        withTracks,
        trackType: trackOption,
        withSheer: input.withSheer,
        withBlinds: input.withBlinds,
        pricePerMeter,
        sheerPricePerMeter,
        trackRatePerFoot,
        motorCostPerTrack,
        motorCount,
        stitchingPerPanel,
        curtainWindowCount: activeWindows.length,
        mainPanels,
        mainFabricMeters,
        mainTrackFeet,
        sheerPanels,
        sheerFabricMeters,
        sheerTrackFeet,
        totalTrackFeet,
        trackCount,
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
    const homeDetail = estimate.preset.id === "custom"
        ? `Custom (${estimate.curtainWindowCount} curtain windows, ${estimate.mainPanels} panels)`
        : `${estimate.preset.shortLabel} (${estimate.preset.summary})`;
    const lines = [
        `Hi Chawla Parde Wala, I tried the BHK-wise Instant Estimate calculator:`,
        `• Home: ${homeDetail}`,
        `• Tracks: ${
            estimate.withTracks
                ? `With ${estimate.trackType.label} Tracks (${estimate.totalTrackFeet} ft${
                      estimate.motorCount > 0
                          ? ` + ${estimate.motorCount} motors @ ₹${estimate.motorCostPerTrack.toLocaleString("en-IN")}/track`
                          : ""
                  })`
                : "Without Tracks"
        }`,
        `• Sheer Curtains: ${estimate.withSheer ? `With Sheer (₹${estimate.sheerPricePerMeter.toLocaleString("en-IN")}/mtr · ${estimate.sheerFabricMeters} mtr)` : "Without Sheer"}`,
        `• Blinds: ${estimate.withBlinds ? `With Blinds (${estimate.blindCount} windows / ${estimate.blindSqft} sqft)` : "Without Blinds"}`,
        `• Main Fabric Budget: ₹${estimate.pricePerMeter.toLocaleString("en-IN")}/mtr (${estimate.mainFabricMeters} mtr)`,
        `• Tailoring Stitching: ₹${estimate.stitchingPerPanel.toLocaleString("en-IN")}/panel (${estimate.totalStitchingPanels} panels, ₹250–₹350 range)`,
        `• Estimated Total: ₹${estimate.totalAmount.toLocaleString("en-IN")} (approx. ₹${estimate.rangeLow.toLocaleString("en-IN")} – ₹${estimate.rangeHigh.toLocaleString("en-IN")})`,
        `Please help schedule a site measurement.`,
    ];
    return `https://wa.me/917404618501?text=${encodeURIComponent(lines.join("\n"))}`;
}
