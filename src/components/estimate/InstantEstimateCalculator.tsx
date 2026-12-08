"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check, Calculator, Copy, MessageCircle, Plus, RotateCcw, SlidersHorizontal, Trash2 } from "lucide-react";
import {
    BHK_PRESETS,
    type BhkPresetId,
    BLIND_ZONE_DEFAULTS,
    buildInstantEstimateWhatsAppHref,
    calculateInstantEstimate,
    DEFAULT_ESTIMATE_RATES,
    FABRIC_PRICE_TIERS,
    type InstantEstimateWindowSpec,
    SHEER_PRICE_TIERS,
    STITCHING_STYLE_TIERS,
    TRACK_TYPES,
    type TrackTypeId,
    suggestCustomPanels,
} from "@/lib/instant-estimate";
import { cn } from "@/lib/utils";

interface InstantEstimateCalculatorProps {
    embedded?: boolean;
}

const BHK_ORDER: BhkPresetId[] = ["1rk", "1bhk", "2bhk", "3bhk", "4bhk", "5bhk", "custom"];

function formatInr(amount: number): string {
    return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function InstantEstimateCalculator({ embedded = false }: InstantEstimateCalculatorProps) {
    const idPrefix = React.useId();

    const [bhk, setBhk] = React.useState<BhkPresetId>("2bhk");
    const [withTracks, setWithTracks] = React.useState<boolean>(true);
    const [trackType, setTrackType] = React.useState<TrackTypeId>("basic");
    const [withBlinds, setWithBlinds] = React.useState<boolean>(true);
    const [withSheer, setWithSheer] = React.useState<boolean>(true);

    const [customEdited, setCustomEdited] = React.useState<boolean>(false);
    const [customWindows, setCustomWindows] = React.useState<InstantEstimateWindowSpec[]>(() =>
        BHK_PRESETS.custom.curtainWindows.map((w) => ({ ...w }))
    );

    const [kitchenCount, setKitchenCount] = React.useState<number>(BHK_PRESETS["2bhk"].kitchenBlindCount);
    const [kitchenSqft, setKitchenSqft] = React.useState<number>(BLIND_ZONE_DEFAULTS.kitchen.defaultSqft);
    const [bathroomCount, setBathroomCount] = React.useState<number>(BHK_PRESETS["2bhk"].bathroomBlindCount);
    const [bathroomSqft, setBathroomSqft] = React.useState<number>(BLIND_ZONE_DEFAULTS.bathroom.defaultSqft);
    const [stairsCount, setStairsCount] = React.useState<number>(BHK_PRESETS["2bhk"].stairsBlindCount);
    const [stairsSqft, setStairsSqft] = React.useState<number>(BLIND_ZONE_DEFAULTS.stairs.defaultSqft);

    const [priceText, setPriceText] = React.useState<string>(String(DEFAULT_ESTIMATE_RATES.pricePerMeter));
    const [pricePerMeter, setPricePerMeter] = React.useState<number>(DEFAULT_ESTIMATE_RATES.pricePerMeter);

    const [sheerText, setSheerText] = React.useState<string>(String(DEFAULT_ESTIMATE_RATES.sheerPricePerMeter));
    const [sheerRate, setSheerRate] = React.useState<number>(DEFAULT_ESTIMATE_RATES.sheerPricePerMeter);

    // Optional studio hardware/stitching/blind rate overrides
    const [trackRate, setTrackRate] = React.useState<number>(DEFAULT_ESTIMATE_RATES.trackRatePerFoot);
    const [motorRate, setMotorRate] = React.useState<number>(DEFAULT_ESTIMATE_RATES.motorCostPerTrack);
    const [stitchingRate, setStitchingRate] = React.useState<number>(DEFAULT_ESTIMATE_RATES.stitchingPerPanel);
    const [blindRate, setBlindRate] = React.useState<number>(DEFAULT_ESTIMATE_RATES.blindRatePerSqft);
    const [kitchenBlindRate, setKitchenBlindRate] = React.useState<number>(DEFAULT_ESTIMATE_RATES.kitchenBlindRatePerSqft);

    const handleSelectBhk = (nextBhk: BhkPresetId) => {
        const source = BHK_PRESETS[nextBhk] ?? BHK_PRESETS["2bhk"];
        if (nextBhk === "custom" && bhk !== "custom" && !customEdited) {
            const prev = BHK_PRESETS[bhk] ?? BHK_PRESETS["2bhk"];
            setCustomWindows(prev.curtainWindows.map((w) => ({ ...w })));
        } else if (nextBhk !== "custom") {
            setKitchenCount(source.kitchenBlindCount);
            setBathroomCount(source.bathroomBlindCount);
            setStairsCount(source.stairsBlindCount);
        }
        setBhk(nextBhk);
    };

    const addCustomWindow = () => {
        setCustomEdited(true);
        setCustomWindows((prev) => [
            ...prev,
            { label: `Room ${prev.length + 1}`, widthInches: 72, heightInches: 120, panels: 4 },
        ]);
    };

    const updateCustomWindow = (idx: number, field: keyof InstantEstimateWindowSpec, value: string | number) => {
        setCustomEdited(true);
        setCustomWindows((prev) =>
            prev.map((w, i) => {
                if (i !== idx) return w;
                if (field === "label") return { ...w, label: String(value) };
                const numVal = Math.max(0, Number(value) || 0);
                if (field === "widthInches") {
                    return { ...w, widthInches: numVal, panels: suggestCustomPanels(numVal) };
                }
                if (field === "heightInches") {
                    return { ...w, heightInches: numVal };
                }
                return { ...w, panels: Math.max(1, Math.round(numVal)) };
            })
        );
    };

    const duplicateCustomWindow = (idx: number) => {
        setCustomEdited(true);
        setCustomWindows((prev) => {
            const target = prev[idx];
            if (!target) return prev;
            const next = [...prev];
            const baseLabel = target.label.trim() || `Room ${idx + 1}`;
            next.splice(idx + 1, 0, {
                ...target,
                label: `${baseLabel} (Copy)`,
            });
            return next;
        });
    };

    const removeCustomWindow = (idx: number) => {
        setCustomEdited(true);
        setCustomWindows((prev) => prev.filter((_, i) => i !== idx));
    };

    const estimate = React.useMemo(
        () =>
            calculateInstantEstimate({
                bhk,
                withTracks,
                trackType,
                withSheer,
                withBlinds,
                pricePerMeter,
                sheerPricePerMeter: sheerRate,
                trackRatePerFoot: trackRate,
                motorCostPerTrack: motorRate,
                stitchingPerPanel: stitchingRate,
                blindRatePerSqft: blindRate,
                kitchenBlindRatePerSqft: kitchenBlindRate,
                customWindows,
                blindZones: {
                    kitchenCount,
                    kitchenSqft,
                    bathroomCount,
                    bathroomSqft,
                    stairsCount,
                    stairsSqft,
                },
            }),
        [
            bhk,
            withTracks,
            trackType,
            withSheer,
            withBlinds,
            pricePerMeter,
            sheerRate,
            trackRate,
            motorRate,
            stitchingRate,
            blindRate,
            kitchenBlindRate,
            customWindows,
            kitchenCount,
            kitchenSqft,
            bathroomCount,
            bathroomSqft,
            stairsCount,
            stairsSqft,
        ]
    );

    const applyPricePerMeter = (nextRate: number) => {
        const clamped = Math.min(10000, Math.max(50, Math.round(nextRate)));
        setPricePerMeter(clamped);
        setPriceText(String(clamped));
    };

    const handlePriceTextChange = (raw: string) => {
        const digitsOnly = raw.replace(/[^0-9]/g, "");
        setPriceText(digitsOnly);
        const parsed = parseInt(digitsOnly, 10);
        if (Number.isFinite(parsed) && parsed >= 50) {
            setPricePerMeter(Math.min(10000, parsed));
        }
    };

    const handlePriceBlur = () => {
        const parsed = parseInt(priceText, 10);
        if (!Number.isFinite(parsed) || parsed < 50) {
            applyPricePerMeter(DEFAULT_ESTIMATE_RATES.pricePerMeter);
        } else {
            applyPricePerMeter(parsed);
        }
    };

    const applySheerRate = (nextRate: number) => {
        const clamped = Math.min(10000, Math.max(50, Math.round(nextRate)));
        setSheerRate(clamped);
        setSheerText(String(clamped));
    };

    const handleSheerTextChange = (raw: string) => {
        const digitsOnly = raw.replace(/[^0-9]/g, "");
        setSheerText(digitsOnly);
        const parsed = parseInt(digitsOnly, 10);
        if (Number.isFinite(parsed) && parsed >= 50) {
            setSheerRate(Math.min(10000, parsed));
        }
    };

    const handleSheerBlur = () => {
        const parsed = parseInt(sheerText, 10);
        if (!Number.isFinite(parsed) || parsed < 50) {
            applySheerRate(DEFAULT_ESTIMATE_RATES.sheerPricePerMeter);
        } else {
            applySheerRate(parsed);
        }
    };

    const resetAllRates = () => {
        const activePreset = BHK_PRESETS[bhk] ?? BHK_PRESETS["2bhk"];
        applyPricePerMeter(DEFAULT_ESTIMATE_RATES.pricePerMeter);
        applySheerRate(DEFAULT_ESTIMATE_RATES.sheerPricePerMeter);
        setTrackType("basic");
        setTrackRate(DEFAULT_ESTIMATE_RATES.trackRatePerFoot);
        setMotorRate(DEFAULT_ESTIMATE_RATES.motorCostPerTrack);
        setStitchingRate(DEFAULT_ESTIMATE_RATES.stitchingPerPanel);
        setBlindRate(DEFAULT_ESTIMATE_RATES.blindRatePerSqft);
        setKitchenBlindRate(DEFAULT_ESTIMATE_RATES.kitchenBlindRatePerSqft);
        setKitchenCount(activePreset.kitchenBlindCount);
        setKitchenSqft(BLIND_ZONE_DEFAULTS.kitchen.defaultSqft);
        setBathroomCount(activePreset.bathroomBlindCount);
        setBathroomSqft(BLIND_ZONE_DEFAULTS.bathroom.defaultSqft);
        setStairsCount(activePreset.stairsBlindCount);
        setStairsSqft(BLIND_ZONE_DEFAULTS.stairs.defaultSqft);
    };

    const sliderId = `${idPrefix}-price-slider`;
    const priceInputId = `${idPrefix}-price-input`;
    const priceHelpId = `${idPrefix}-price-help`;
    const sheerSliderId = `${idPrefix}-sheer-slider`;
    const sheerInputId = `${idPrefix}-sheer-input`;
    const sheerHelpId = `${idPrefix}-sheer-help`;
    const outputControls = `${sliderId} ${priceInputId} ${sheerSliderId} ${sheerInputId}`;
    const whatsappHref = buildInstantEstimateWhatsAppHref(estimate);

    return (
        <div className="container mx-auto max-w-screen-2xl px-6 md:px-10">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between mb-10 md:mb-12">
                <div className="space-y-3 max-w-2xl">
                    <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.35em] text-[#8B6E4B]">
                        <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                        BHK-Wise Studio Pricing
                    </p>
                    <h2 className="font-serif text-3xl font-medium tracking-tight text-[#1A1816] sm:text-5xl">
                        Get Instant <span className="italic font-normal text-[#6C5840]">BHK Estimate</span>
                    </h2>
                    <p className="text-sm leading-relaxed text-[#5F5850]">
                        Pick your home configuration (1 RK to 5 BHK, or Custom), choose whether you need tracks, blinds, and sheer curtains, and set your fabric budget per metre for main and sheer fabrics.
                    </p>
                </div>
                {embedded && (
                    <Link
                        href="/estimate"
                        className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#1A1816] border-b border-[#1A1816] pb-1 w-fit hover:text-[#8B6E4B] hover:border-[#8B6E4B] transition-colors"
                    >
                        Open Full Calculator
                        <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                )}
            </div>

            <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
                {/* Left: Interactive Selection Controls */}
                <form
                    onSubmit={(e) => e.preventDefault()}
                    aria-label="BHK Wise Instant Estimate Options"
                    className="lg:col-span-7 rounded-2xl border border-[#E6DDD0] bg-white p-6 sm:p-8 shadow-sm space-y-7"
                >
                    {/* 1. Home Configuration: 1 RK, 1 BHK, 2 BHK, 3 BHK, 4 BHK, 5 BHK, Custom */}
                    <fieldset className="space-y-3">
                        <legend className="text-xs font-bold uppercase tracking-[0.2em] text-[#1A1816]">
                            1. Select Home Configuration
                        </legend>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                            {BHK_ORDER.map((id) => {
                                const preset = BHK_PRESETS[id];
                                const active = bhk === id;
                                const radioId = `${idPrefix}-bhk-${id}`;
                                const isCustom = id === "custom";
                                return (
                                    <label
                                        key={id}
                                        htmlFor={radioId}
                                        className={cn(
                                            "relative flex min-h-[72px] cursor-pointer flex-col justify-between rounded-xl border p-3.5 transition-all",
                                            isCustom && "col-span-2 sm:col-span-3",
                                            "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#1A1816]",
                                            active
                                                ? "border-[#1A1816] bg-[#FAF8F5] shadow-sm ring-1 ring-[#1A1816]"
                                                : "border-[#E6DDD0] bg-white hover:border-[#C5B39B]"
                                        )}
                                    >
                                        <input
                                            id={radioId}
                                            type="radio"
                                            name={`${idPrefix}-bhk`}
                                            value={id}
                                            checked={active}
                                            onChange={() => handleSelectBhk(id)}
                                            className="sr-only"
                                        />
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-serif text-lg sm:text-xl font-medium text-[#1A1816]">
                                                {preset.shortLabel}
                                            </span>
                                            <span
                                                aria-hidden="true"
                                                className={cn(
                                                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                                                    active
                                                        ? "border-[#1A1816] bg-[#1A1816] text-[#FAF8F5]"
                                                        : "border-[#CFC3B2] bg-white text-transparent"
                                                )}
                                            >
                                                <Check className="h-3 w-3" />
                                            </span>
                                        </div>
                                        <span className="mt-1 text-[11px] leading-snug text-[#6B6257]">
                                            {preset.summary}
                                        </span>
                                    </label>
                                );
                            })}
                        </div>

                        {bhk === "custom" && (
                            <div className="mt-4 rounded-xl border border-[#DFD5C5] bg-[#FAF8F5] p-4 space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#1A1816]">
                                            Custom Windows &amp; Sizes (Inches)
                                        </p>
                                        <p className="text-[11px] text-[#6B6257]">
                                            Add or remove openings below. Width updates recommended panel count automatically.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={addCustomWindow}
                                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#1A1816] px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#FAF8F5] hover:bg-[#332E2A] transition-colors"
                                    >
                                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                        Add Window
                                    </button>
                                </div>

                                {customWindows.length === 0 ? (
                                    <p className="text-xs text-[#6B6257] italic">
                                        No curtain windows added. Click &ldquo;Add Window&rdquo; above if curtains are needed.
                                    </p>
                                ) : (
                                    <div className="space-y-2.5">
                                        {customWindows.map((win, idx) => (
                                            <div
                                                key={`${idPrefix}-cw-${idx}`}
                                                className="grid grid-cols-12 gap-2 items-end rounded-lg border border-[#E6DDD0] bg-white p-2.5"
                                            >
                                                <div className="col-span-12 sm:col-span-4">
                                                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B6257] mb-1">
                                                        Room / Window
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={win.label}
                                                        onChange={(e) => updateCustomWindow(idx, "label", e.target.value)}
                                                        className="w-full min-h-[38px] rounded-md border border-[#D8CEBE] px-2.5 py-1 text-xs font-medium text-[#1A1816]"
                                                        placeholder="e.g. Living Room"
                                                    />
                                                </div>
                                                <div className="col-span-4 sm:col-span-2">
                                                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B6257] mb-1">
                                                        W (in)
                                                    </label>
                                                    <input
                                                        type="text"
                                                        inputMode="numeric"
                                                        value={win.widthInches}
                                                        onChange={(e) => updateCustomWindow(idx, "widthInches", e.target.value.replace(/[^0-9]/g, ""))}
                                                        className="w-full min-h-[38px] rounded-md border border-[#D8CEBE] px-2 py-1 text-xs font-semibold text-[#1A1816]"
                                                    />
                                                </div>
                                                <div className="col-span-4 sm:col-span-2">
                                                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B6257] mb-1">
                                                        H (in)
                                                    </label>
                                                    <input
                                                        type="text"
                                                        inputMode="numeric"
                                                        value={win.heightInches}
                                                        onChange={(e) => updateCustomWindow(idx, "heightInches", e.target.value.replace(/[^0-9]/g, ""))}
                                                        className="w-full min-h-[38px] rounded-md border border-[#D8CEBE] px-2 py-1 text-xs font-semibold text-[#1A1816]"
                                                    />
                                                </div>
                                                <div className="col-span-4 sm:col-span-2">
                                                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B6257] mb-1">
                                                        Panels
                                                    </label>
                                                    <input
                                                        type="text"
                                                        inputMode="numeric"
                                                        value={win.panels}
                                                        onChange={(e) => updateCustomWindow(idx, "panels", e.target.value.replace(/[^0-9]/g, ""))}
                                                        className="w-full min-h-[38px] rounded-md border border-[#D8CEBE] px-2 py-1 text-xs font-semibold text-[#1A1816]"
                                                    />
                                                </div>
                                                <div className="col-span-12 sm:col-span-2 flex items-center justify-end gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => duplicateCustomWindow(idx)}
                                                        title="Duplicate room"
                                                        aria-label={`Duplicate ${win.label || `Window ${idx + 1}`}`}
                                                        className="inline-flex h-[38px] items-center gap-1.5 rounded-md border border-[#E6DDD0] bg-[#FAF8F5] px-2.5 text-[11px] font-semibold text-[#6B6257] hover:bg-[#EFE7DA] hover:text-[#1A1816] transition-colors"
                                                    >
                                                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                                        <span className="sm:hidden">Duplicate</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => removeCustomWindow(idx)}
                                                        title="Remove room"
                                                        aria-label={`Remove ${win.label || `Window ${idx + 1}`}`}
                                                        className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-md text-[#8B6E4B] hover:bg-red-50 hover:text-red-600 transition-colors"
                                                    >
                                                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}

                            </div>
                        )}
                    </fieldset>

                    {/* 2. Tracks, Blinds, and Sheer Curtains Toggles */}
                    <div className="grid gap-5 sm:grid-cols-3 pt-1 border-t border-[#EFE7DA]">
                        <fieldset className="space-y-2.5 pt-2">
                            <legend className="text-xs font-bold uppercase tracking-[0.18em] text-[#1A1816]">
                                2. Tracks
                            </legend>
                            <div className="grid grid-cols-2 sm:grid-cols-1 gap-2">
                                {[
                                    { value: true, label: "With Tracks", sub: "Silent curtain track" },
                                    { value: false, label: "Without Tracks", sub: "Fabric & stitching only" },
                                ].map((opt) => {
                                    const active = withTracks === opt.value;
                                    const radioId = `${idPrefix}-tracks-${opt.value ? "yes" : "no"}`;
                                    return (
                                        <label
                                            key={opt.label}
                                            htmlFor={radioId}
                                            className={cn(
                                                "flex min-h-[54px] cursor-pointer flex-col justify-center rounded-xl border px-3 py-2 transition-all",
                                                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#1A1816]",
                                                active
                                                    ? "border-[#1A1816] bg-[#FAF8F5] ring-1 ring-[#1A1816]"
                                                    : "border-[#E6DDD0] bg-white hover:border-[#C5B39B]"
                                            )}
                                        >
                                            <input
                                                id={radioId}
                                                type="radio"
                                                name={`${idPrefix}-tracks`}
                                                value={opt.value ? "with" : "without"}
                                                checked={active}
                                                onChange={() => setWithTracks(opt.value)}
                                                className="sr-only"
                                            />
                                            <span className="text-xs sm:text-sm font-semibold text-[#1A1816]">
                                                {opt.label}
                                            </span>
                                            <span className="text-[11px] text-[#6B6257]">{opt.sub}</span>
                                        </label>
                                    );
                                })}
                            </div>
                        </fieldset>

                        <fieldset className="space-y-2.5 pt-2">
                            <legend className="text-xs font-bold uppercase tracking-[0.18em] text-[#1A1816]">
                                3. Blinds
                            </legend>
                            <div className="grid grid-cols-2 sm:grid-cols-1 gap-2">
                                {[
                                    { value: true, label: "With Blinds", sub: `${kitchenCount + bathroomCount + stairsCount} ${(kitchenCount + bathroomCount + stairsCount) === 1 ? "blind" : "blinds"} · ${estimate.blindSqft} sqft` },
                                    { value: false, label: "Without Blinds", sub: "Curtains only" },
                                ].map((opt) => {
                                    const active = withBlinds === opt.value;
                                    const radioId = `${idPrefix}-blinds-${opt.value ? "yes" : "no"}`;
                                    return (
                                        <label
                                            key={opt.label}
                                            htmlFor={radioId}
                                            className={cn(
                                                "flex min-h-[54px] cursor-pointer flex-col justify-center rounded-xl border px-3 py-2 transition-all",
                                                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#1A1816]",
                                                active
                                                    ? "border-[#1A1816] bg-[#FAF8F5] ring-1 ring-[#1A1816]"
                                                    : "border-[#E6DDD0] bg-white hover:border-[#C5B39B]"
                                            )}
                                        >
                                            <input
                                                id={radioId}
                                                type="radio"
                                                name={`${idPrefix}-blinds`}
                                                value={opt.value ? "with" : "without"}
                                                checked={active}
                                                onChange={() => setWithBlinds(opt.value)}
                                                className="sr-only"
                                            />
                                            <span className="text-xs sm:text-sm font-semibold text-[#1A1816]">
                                                {opt.label}
                                            </span>
                                            <span className="text-[11px] text-[#6B6257]">{opt.sub}</span>
                                        </label>
                                    );
                                })}
                            </div>
                        </fieldset>

                        <fieldset className="space-y-2.5 pt-2">
                            <legend className="text-xs font-bold uppercase tracking-[0.18em] text-[#1A1816]">
                                4. Sheer Curtains
                            </legend>
                            <div className="grid grid-cols-2 sm:grid-cols-1 gap-2">
                                {[
                                    { value: true, label: "With Sheer", sub: "Daylight + privacy" },
                                    { value: false, label: "Without Sheer", sub: "Main drapes only" },
                                ].map((opt) => {
                                    const active = withSheer === opt.value;
                                    const radioId = `${idPrefix}-sheer-${opt.value ? "yes" : "no"}`;
                                    return (
                                        <label
                                            key={opt.label}
                                            htmlFor={radioId}
                                            className={cn(
                                                "flex min-h-[54px] cursor-pointer flex-col justify-center rounded-xl border px-3 py-2 transition-all",
                                                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#1A1816]",
                                                active
                                                    ? "border-[#1A1816] bg-[#FAF8F5] ring-1 ring-[#1A1816]"
                                                    : "border-[#E6DDD0] bg-white hover:border-[#C5B39B]"
                                            )}
                                        >
                                            <input
                                                id={radioId}
                                                type="radio"
                                                name={`${idPrefix}-sheer`}
                                                value={opt.value ? "with" : "without"}
                                                checked={active}
                                                onChange={() => setWithSheer(opt.value)}
                                                className="sr-only"
                                            />
                                            <span className="text-xs sm:text-sm font-semibold text-[#1A1816]">
                                                {opt.label}
                                            </span>
                                            <span className="text-[11px] text-[#6B6257]">{opt.sub}</span>
                                        </label>
                                    );
                                })}
                            </div>
                        </fieldset>
                    </div>

                    {/* Track Type Selector (Basic, Heavy, Designer, Motorized) */}
                    {withTracks && (
                        <fieldset className="space-y-2.5 pt-3 border-t border-[#EFE7DA]">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <legend className="text-xs font-bold uppercase tracking-[0.18em] text-[#1A1816]">
                                    Track Type
                                </legend>
                                <span className="text-xs font-semibold text-[#8B6E4B]">
                                    {estimate.trackType.label}
                                </span>
                            </div>
                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                                {TRACK_TYPES.map((opt) => {
                                    const active = trackType === opt.id;
                                    const radioId = `${idPrefix}-tracktype-${opt.id}`;
                                    return (
                                        <label
                                            key={opt.id}
                                            htmlFor={radioId}
                                            className={cn(
                                                "flex min-h-[60px] cursor-pointer flex-col justify-center rounded-xl border px-3 py-2 transition-all",
                                                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#1A1816]",
                                                active
                                                    ? "border-[#1A1816] bg-[#FAF8F5] ring-1 ring-[#1A1816]"
                                                    : "border-[#E6DDD0] bg-white hover:border-[#C5B39B]"
                                            )}
                                        >
                                            <input
                                                id={radioId}
                                                type="radio"
                                                name={`${idPrefix}-tracktype`}
                                                value={opt.id}
                                                checked={active}
                                                onChange={() => {
                                                    setTrackType(opt.id);
                                                    setTrackRate(opt.ratePerFoot);
                                                }}
                                                className="sr-only"
                                            />
                                            <span className="text-xs sm:text-sm font-semibold text-[#1A1816]">
                                                {opt.label}
                                            </span>
                                            <span className="text-[10px] leading-tight text-[#6B6257] mt-0.5">
                                                {opt.note}
                                            </span>
                                        </label>
                                    );
                                })}
                            </div>
                        </fieldset>
                    )}

                    {/* Blind Zones Breakdown (Kitchen, Bathrooms, Stairs) */}
                    {withBlinds && (
                        <fieldset className="space-y-3 pt-3 border-t border-[#EFE7DA]">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <legend className="text-xs font-bold uppercase tracking-[0.18em] text-[#1A1816]">
                                    Blind Zones &amp; Sizes
                                </legend>
                                <span className="text-xs font-semibold text-[#8B6E4B]">
                                    Total: {estimate.blindSqft} sqft
                                </span>
                            </div>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                {[
                                    {
                                        key: "kitchen",
                                        title: "Kitchen Blind",
                                        subtitle: `Est. ${BLIND_ZONE_DEFAULTS.kitchen.rangeLabel}`,
                                        count: kitchenCount,
                                        setCount: setKitchenCount,
                                        sqft: kitchenSqft,
                                        setSqft: setKitchenSqft,
                                    },
                                    {
                                        key: "bathroom",
                                        title: "Bathroom Blinds",
                                        subtitle: `${BLIND_ZONE_DEFAULTS.bathroom.rangeLabel}`,
                                        count: bathroomCount,
                                        setCount: setBathroomCount,
                                        sqft: bathroomSqft,
                                        setSqft: setBathroomSqft,
                                    },
                                    {
                                        key: "stairs",
                                        title: "Staircase Blind",
                                        subtitle: `${BLIND_ZONE_DEFAULTS.stairs.rangeLabel}`,
                                        count: stairsCount,
                                        setCount: setStairsCount,
                                        sqft: stairsSqft,
                                        setSqft: setStairsSqft,
                                    },
                                ].map((zone) => {
                                    const countId = `${idPrefix}-blind-cnt-${zone.key}`;
                                    const sqftId = `${idPrefix}-blind-sqft-${zone.key}`;
                                    return (
                                        <div
                                            key={zone.key}
                                            className="rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] p-3 space-y-2.5"
                                        >
                                            <div>
                                                <p className="text-xs font-bold text-[#1A1816]">{zone.title}</p>
                                                <p className="text-[11px] text-[#6B6257]">{zone.subtitle}</p>
                                            </div>
                                            <div className="grid grid-cols-2 gap-2">
                                                <div>
                                                    <label htmlFor={countId} className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B6257] mb-1">
                                                        Count
                                                    </label>
                                                    <input
                                                        id={countId}
                                                        type="text"
                                                        inputMode="numeric"
                                                        value={zone.count}
                                                        onChange={(e) => {
                                                            const v = parseInt(e.target.value.replace(/[^0-9]/g, "") || "0", 10);
                                                            zone.setCount(Number.isFinite(v) ? Math.max(0, v) : 0);
                                                        }}
                                                        className="w-full min-h-[38px] rounded-md border border-[#D8CEBE] bg-white px-2 py-1 text-xs font-semibold text-[#1A1816]"
                                                    />
                                                </div>
                                                <div>
                                                    <label htmlFor={sqftId} className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B6257] mb-1">
                                                        Sqft / blind
                                                    </label>
                                                    <input
                                                        id={sqftId}
                                                        type="text"
                                                        inputMode="numeric"
                                                        value={zone.sqft}
                                                        onChange={(e) => {
                                                            const v = parseInt(e.target.value.replace(/[^0-9]/g, "") || "0", 10);
                                                            zone.setSqft(Number.isFinite(v) ? Math.max(1, v) : 1);
                                                        }}
                                                        className="w-full min-h-[38px] rounded-md border border-[#D8CEBE] bg-white px-2 py-1 text-xs font-semibold text-[#1A1816]"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </fieldset>
                    )}

                    {/* 5. Main Fabric Budget per mtr */}
                    <div className="space-y-4 pt-3 border-t border-[#EFE7DA]">
                        <div className="flex flex-wrap items-end justify-between gap-3">
                            <div>
                                <label
                                    htmlFor={priceInputId}
                                    className="block text-xs font-bold uppercase tracking-[0.2em] text-[#1A1816]"
                                >
                                    5. Main Fabric Budget (per mtr)
                                </label>
                                <p id={priceHelpId} className="mt-1 text-xs text-[#6B6257]">
                                    Slide or type your budget per metre for main curtains (₹150 – ₹2,500+ / mtr).
                                </p>
                            </div>
                            <div className="flex items-center rounded-lg border border-[#CFC3B2] bg-[#FAF8F5] px-3 focus-within:border-[#1A1816] focus-within:ring-1 focus-within:ring-[#1A1816]">
                                <span className="text-sm font-semibold text-[#6B6257]" aria-hidden="true">₹</span>
                                <input
                                    id={priceInputId}
                                    type="text"
                                    inputMode="numeric"
                                    value={priceText}
                                    onChange={(e) => handlePriceTextChange(e.target.value)}
                                    onBlur={handlePriceBlur}
                                    aria-describedby={priceHelpId}
                                    className="w-20 bg-transparent px-1.5 py-2.5 text-base font-bold text-[#1A1816] outline-none min-h-[48px]"
                                />
                                <span className="text-xs font-medium text-[#6B6257]">/ mtr</span>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor={sliderId} className="sr-only">
                                Adjust main fabric budget per metre slider
                            </label>
                            <input
                                id={sliderId}
                                type="range"
                                min={150}
                                max={2500}
                                step={25}
                                value={Math.min(2500, Math.max(150, pricePerMeter))}
                                onChange={(e) => applyPricePerMeter(Number(e.target.value))}
                                className="h-3 w-full cursor-pointer accent-[#8B6E4B]"
                            />
                            <div className="flex justify-between text-[11px] font-medium text-[#7A6F63]">
                                <span>₹150 / mtr</span>
                                <span>₹1,000 / mtr</span>
                                <span>₹2,500 / mtr</span>
                            </div>
                        </div>

                        {/* Quick Main Fabric Tier Pills */}
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 pt-1">
                            {FABRIC_PRICE_TIERS.map((tier) => {
                                const selected = pricePerMeter === tier.rate;
                                return (
                                    <button
                                        key={tier.label}
                                        type="button"
                                        onClick={() => applyPricePerMeter(tier.rate)}
                                        className={cn(
                                            "flex min-h-[48px] flex-col items-start rounded-xl border px-3.5 py-2 text-left transition-colors",
                                            selected
                                                ? "border-[#8B6E4B] bg-[#FAF5EC] text-[#1A1816]"
                                                : "border-[#E6DDD0] bg-white text-[#4A453F] hover:border-[#C5B39B]"
                                        )}
                                    >
                                        <span className="text-xs font-bold text-[#1A1816]">
                                            {tier.label} · {formatInr(tier.rate)}/m
                                        </span>
                                        <span className="text-[11px] text-[#6B6257]">{tier.note}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* 6. Sheer Fabric Budget per mtr */}
                    <div className="space-y-4 pt-3 border-t border-[#EFE7DA]">
                        {withSheer ? (
                            <>
                                <div className="flex flex-wrap items-end justify-between gap-3">
                                    <div>
                                        <label
                                            htmlFor={sheerInputId}
                                            className="block text-xs font-bold uppercase tracking-[0.2em] text-[#1A1816]"
                                        >
                                            6. Sheer Fabric Budget (per mtr)
                                        </label>
                                        <p id={sheerHelpId} className="mt-1 text-xs text-[#6B6257]">
                                            Slide or type your budget per metre for sheer curtains (₹100 – ₹1,500+ / mtr).
                                        </p>
                                    </div>
                                    <div className="flex items-center rounded-lg border border-[#CFC3B2] bg-[#FAF8F5] px-3 focus-within:border-[#1A1816] focus-within:ring-1 focus-within:ring-[#1A1816]">
                                        <span className="text-sm font-semibold text-[#6B6257]" aria-hidden="true">₹</span>
                                        <input
                                            id={sheerInputId}
                                            type="text"
                                            inputMode="numeric"
                                            value={sheerText}
                                            onChange={(e) => handleSheerTextChange(e.target.value)}
                                            onBlur={handleSheerBlur}
                                            aria-describedby={sheerHelpId}
                                            className="w-20 bg-transparent px-1.5 py-2.5 text-base font-bold text-[#1A1816] outline-none min-h-[48px]"
                                        />
                                        <span className="text-xs font-medium text-[#6B6257]">/ mtr</span>
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <label htmlFor={sheerSliderId} className="sr-only">
                                        Adjust sheer fabric budget per metre slider
                                    </label>
                                    <input
                                        id={sheerSliderId}
                                        type="range"
                                        min={100}
                                        max={1500}
                                        step={25}
                                        value={Math.min(1500, Math.max(100, sheerRate))}
                                        onChange={(e) => applySheerRate(Number(e.target.value))}
                                        className="h-3 w-full cursor-pointer accent-[#8B6E4B]"
                                    />
                                    <div className="flex justify-between text-[11px] font-medium text-[#7A6F63]">
                                        <span>₹100 / mtr</span>
                                        <span>₹600 / mtr</span>
                                        <span>₹1,500 / mtr</span>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 pt-1">
                                    {SHEER_PRICE_TIERS.map((tier) => {
                                        const selected = sheerRate === tier.rate;
                                        return (
                                            <button
                                                key={tier.label}
                                                type="button"
                                                onClick={() => applySheerRate(tier.rate)}
                                                className={cn(
                                                    "flex min-h-[48px] flex-col items-start rounded-xl border px-3.5 py-2 text-left transition-colors",
                                                    selected
                                                        ? "border-[#8B6E4B] bg-[#FAF5EC] text-[#1A1816]"
                                                        : "border-[#E6DDD0] bg-white text-[#4A453F] hover:border-[#C5B39B]"
                                                )}
                                            >
                                                <span className="text-xs font-bold text-[#1A1816]">
                                                    {tier.label} · {formatInr(tier.rate)}/m
                                                </span>
                                                <span className="text-[11px] text-[#6B6257]">{tier.note}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </>
                        ) : (
                            <div className="rounded-xl border border-dashed border-[#DFD5C5] bg-[#FAF8F5] px-4 py-3 text-xs text-[#6B6257]">
                                <span className="font-semibold text-[#1A1816]">Sheer Fabric Budget:</span> Switch &ldquo;Sheer Curtains&rdquo; to <strong>With Sheer</strong> above to set a budget per metre for sheer fabric.
                            </div>
                        )}
                    </div>

                    {/* 7. Tailoring & Stitching */}
                    <fieldset className="space-y-3 pt-3 border-t border-[#EFE7DA]">
                        <legend className="text-xs font-bold uppercase tracking-[0.2em] text-[#1A1816]">
                            7. Stitching / Tailoring
                        </legend>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                            {STITCHING_STYLE_TIERS.map((tier) => {
                                const selected = stitchingRate === tier.rate;
                                const radioId = `${idPrefix}-stitch-${tier.rate}`;
                                return (
                                    <label
                                        key={tier.label}
                                        htmlFor={radioId}
                                        className={cn(
                                            "flex min-h-[54px] cursor-pointer flex-col justify-center rounded-xl border px-3.5 py-2 transition-all",
                                            "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#1A1816]",
                                            selected
                                                ? "border-[#1A1816] bg-[#FAF8F5] ring-1 ring-[#1A1816]"
                                                : "border-[#E6DDD0] bg-white hover:border-[#C5B39B]"
                                        )}
                                    >
                                        <input
                                            id={radioId}
                                            type="radio"
                                            name={`${idPrefix}-stitching`}
                                            value={tier.rate}
                                            checked={selected}
                                            onChange={() => setStitchingRate(tier.rate)}
                                            className="sr-only"
                                        />
                                        <span className="text-xs font-bold text-[#1A1816]">
                                            {tier.label}
                                        </span>
                                        <span className="text-[11px] text-[#6B6257]">{tier.note}</span>
                                    </label>
                                );
                            })}
                        </div>
                    </fieldset>

                    {/* Optional rate adjustment accordion */}
                    <details className="rounded-xl border border-[#EFE7DA] bg-[#FAF8F5] px-4 py-3 text-xs">
                        <summary className="flex cursor-pointer items-center justify-between font-semibold text-[#4A453F] select-none list-none min-h-[32px]">
                            <span className="inline-flex items-center gap-2">
                                <SlidersHorizontal className="h-3.5 w-3.5 text-[#8B6E4B]" aria-hidden="true" />
                                Fine-tune track, stitching &amp; blind rates
                            </span>
                            <span className="text-[11px] uppercase tracking-wider text-[#8B6E4B]">Optional</span>
                        </summary>
                        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5 border-t border-[#E6DDD0] pt-4">
                            {[
                                { label: "Track (₹/ft)", value: trackRate, setter: setTrackRate },
                                ...(trackType === "motorized"
                                    ? [{ label: "Motor (₹/track)", value: motorRate, setter: setMotorRate }]
                                    : []),
                                { label: "Stitching (₹/panel)", value: stitchingRate, setter: setStitchingRate },
                                { label: "Kitchen Blind (₹/sqft)", value: kitchenBlindRate, setter: setKitchenBlindRate },
                                { label: "Bath / Stairs Blind (₹/sqft)", value: blindRate, setter: setBlindRate },
                            ].map((field) => {
                                const fid = `${idPrefix}-${field.label.replace(/\W+/g, "")}`;
                                return (
                                    <div key={field.label} className="space-y-1">
                                        <label htmlFor={fid} className="block text-[11px] font-medium text-[#5F5850]">
                                            {field.label}
                                        </label>
                                        <input
                                            id={fid}
                                            type="text"
                                            inputMode="numeric"
                                            value={field.value}
                                            onChange={(e) => {
                                                const v = parseInt(e.target.value.replace(/[^0-9]/g, "") || "0", 10);
                                                field.setter(Number.isFinite(v) ? v : 0);
                                            }}
                                            className="w-full min-h-[40px] rounded-lg border border-[#D8CEBE] bg-white px-2.5 py-1.5 text-sm font-semibold text-[#1A1816]"
                                        />
                                    </div>
                                );
                            })}
                        </div>
                        <div className="mt-3 flex justify-end">
                            <button
                                type="button"
                                onClick={resetAllRates}
                                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#8B6E4B] hover:text-[#1A1816]"
                            >
                                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                Reset standard studio rates
                            </button>
                        </div>
                    </details>
                </form>

                {/* Right: Live Itemized Estimate Card */}
                <aside className="lg:col-span-5 rounded-2xl border border-[#2C2621] bg-[#1A1816] p-6 sm:p-8 text-[#FAF8F5] shadow-xl space-y-6">
                    <output htmlFor={outputControls} className="block space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-4">
                            <span className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#E8D9C0]">
                                {estimate.preset.shortLabel} Estimate
                            </span>
                            <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-medium text-[#E8D9C0]">
                                {estimate.withTracks ? `${estimate.trackType.label} Tracks` : "No Tracks"} · {estimate.withSheer ? "Sheer" : "No Sheer"} ·{" "}
                                {estimate.withBlinds ? "Blinds" : "No Blinds"}
                            </span>
                        </div>

                        <div>
                            <p className="text-xs uppercase tracking-[0.2em] text-stone-400">
                                Estimated Studio Total
                            </p>
                            <p className="mt-1 font-serif text-4xl font-medium tracking-tight text-white sm:text-5xl">
                                {formatInr(estimate.totalAmount)}
                            </p>
                            <p className="mt-1.5 text-xs text-stone-300">
                                Typical home variation (±10%):{" "}
                                <span className="font-semibold text-[#E8D9C0]">
                                    {formatInr(estimate.rangeLow)} – {formatInr(estimate.rangeHigh)}
                                </span>
                            </p>
                        </div>

                        {/* Included Room Quantities Summary */}
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 rounded-xl border border-white/10 bg-white/5 p-3 text-center">
                            <div>
                                <p className="text-[10px] uppercase tracking-wider text-stone-400">Main Fabric</p>
                                <p className="mt-0.5 text-sm font-semibold text-white">{estimate.mainFabricMeters} mtr</p>
                            </div>
                            <div>
                                <p className="text-[10px] uppercase tracking-wider text-stone-400">Sheer</p>
                                <p className="mt-0.5 text-sm font-semibold text-white">
                                    {estimate.withSheer ? `${estimate.sheerFabricMeters} mtr` : "No"}
                                </p>
                            </div>
                            <div>
                                <p className="text-[10px] uppercase tracking-wider text-stone-400">Tracks</p>
                                <p className="mt-0.5 text-sm font-semibold text-white">
                                    {estimate.withTracks ? `${estimate.totalTrackFeet} ft` : "No"}
                                </p>
                            </div>
                            <div>
                                <p className="text-[10px] uppercase tracking-wider text-stone-400">Blinds</p>
                                <p className="mt-0.5 text-sm font-semibold text-white">
                                    {estimate.withBlinds ? `${estimate.blindSqft} sqft` : "No"}
                                </p>
                            </div>
                        </div>

                        {/* Itemized Breakdown */}
                        <div className="space-y-3 border-t border-white/15 pt-4">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#E8D9C0]">
                                Cost Breakdown ({estimate.curtainWindowCount} {estimate.curtainWindowCount === 1 ? "curtain window" : "curtain windows"})
                            </p>
                            <ul className="space-y-2.5 text-sm">
                                {estimate.lines.map((line) => (
                                    <li key={line.key} className="flex items-start justify-between gap-3">
                                        <div>
                                            <p className="font-medium text-white">{line.label}</p>
                                            <p className="text-xs text-stone-400">{line.detail}</p>
                                        </div>
                                        <span className="font-semibold text-[#E8D9C0] whitespace-nowrap">
                                            {formatInr(line.amount)}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </output>

                    <div className="space-y-2.5 border-t border-white/15 pt-5">
                        <a
                            href={whatsappHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#E8D9C0] px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#1A1816] transition-colors hover:bg-white"
                        >
                            <MessageCircle className="h-4 w-4" aria-hidden="true" />
                            Send Estimate on WhatsApp
                        </a>
                        <Link
                            href="/contact"
                            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-white/25 px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.2em] text-white transition-colors hover:bg-white/10"
                        >
                            Book Site Measurement
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                        <p className="pt-1 text-center text-[11px] leading-relaxed text-stone-400">
                            Based on standard Panipat &amp; NCR window sizes. Final estimate is shared after laser measurement.
                        </p>
                    </div>
                </aside>
            </div>
        </div>
    );
}
