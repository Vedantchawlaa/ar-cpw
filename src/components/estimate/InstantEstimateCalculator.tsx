"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check, Calculator, MessageCircle, RotateCcw, SlidersHorizontal } from "lucide-react";
import {
    BHK_PRESETS,
    type BhkPresetId,
    buildInstantEstimateWhatsAppHref,
    calculateInstantEstimate,
    DEFAULT_ESTIMATE_RATES,
    FABRIC_PRICE_TIERS,
} from "@/lib/instant-estimate";
import { cn } from "@/lib/utils";

interface InstantEstimateCalculatorProps {
    embedded?: boolean;
}

const BHK_ORDER: BhkPresetId[] = ["1bhk", "2bhk", "3bhk"];

function formatInr(amount: number): string {
    return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function InstantEstimateCalculator({ embedded = false }: InstantEstimateCalculatorProps) {
    const idPrefix = React.useId();

    const [bhk, setBhk] = React.useState<BhkPresetId>("2bhk");
    const [withSheer, setWithSheer] = React.useState<boolean>(true);
    const [withBlinds, setWithBlinds] = React.useState<boolean>(true);
    const [priceText, setPriceText] = React.useState<string>(String(DEFAULT_ESTIMATE_RATES.pricePerMeter));
    const [pricePerMeter, setPricePerMeter] = React.useState<number>(DEFAULT_ESTIMATE_RATES.pricePerMeter);

    // Optional studio rate overrides
    const [sheerRate, setSheerRate] = React.useState<number>(DEFAULT_ESTIMATE_RATES.sheerPricePerMeter);
    const [trackRate, setTrackRate] = React.useState<number>(DEFAULT_ESTIMATE_RATES.trackRatePerFoot);
    const [stitchingRate, setStitchingRate] = React.useState<number>(DEFAULT_ESTIMATE_RATES.stitchingPerPanel);
    const [blindRate, setBlindRate] = React.useState<number>(DEFAULT_ESTIMATE_RATES.blindRatePerSqft);

    const estimate = React.useMemo(
        () =>
            calculateInstantEstimate({
                bhk,
                withSheer,
                withBlinds,
                pricePerMeter,
                sheerPricePerMeter: sheerRate,
                trackRatePerFoot: trackRate,
                stitchingPerPanel: stitchingRate,
                blindRatePerSqft: blindRate,
            }),
        [bhk, withSheer, withBlinds, pricePerMeter, sheerRate, trackRate, stitchingRate, blindRate]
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

    const resetAllRates = () => {
        applyPricePerMeter(DEFAULT_ESTIMATE_RATES.pricePerMeter);
        setSheerRate(DEFAULT_ESTIMATE_RATES.sheerPricePerMeter);
        setTrackRate(DEFAULT_ESTIMATE_RATES.trackRatePerFoot);
        setStitchingRate(DEFAULT_ESTIMATE_RATES.stitchingPerPanel);
        setBlindRate(DEFAULT_ESTIMATE_RATES.blindRatePerSqft);
    };

    const sliderId = `${idPrefix}-price-slider`;
    const priceInputId = `${idPrefix}-price-input`;
    const priceHelpId = `${idPrefix}-price-help`;
    const outputControls = `${sliderId} ${priceInputId}`;
    const whatsappHref = buildInstantEstimateWhatsAppHref(estimate);

    return (
        <div className="container mx-auto max-w-screen-2xl px-6 md:px-10">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between mb-10 md:mb-12">
                <div className="space-y-3 max-w-2xl">
                    <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.35em] text-[#8B6E4B]">
                        <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                        Transparent Studio Pricing
                    </p>
                    <h2 className="font-serif text-3xl font-medium tracking-tight text-[#1A1816] sm:text-5xl">
                        Get Instant <span className="italic font-normal text-[#6C5840]">Estimate</span>
                    </h2>
                    <p className="text-sm leading-relaxed text-[#5F5850]">
                        Select your apartment size, sheer &amp; blind preferences, and fabric budget per metre to preview an itemized budget before our complimentary Panipat &amp; NCR site visit.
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
                    aria-label="Instant Home Estimate Options"
                    className="lg:col-span-7 rounded-2xl border border-[#E6DDD0] bg-white p-6 sm:p-8 shadow-sm space-y-7"
                >
                    {/* 1. Home Configuration: 1 BHK / 2 BHK / 3 BHK */}
                    <fieldset className="space-y-3">
                        <legend className="text-xs font-bold uppercase tracking-[0.2em] text-[#1A1816]">
                            1. Select Home Size
                        </legend>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            {BHK_ORDER.map((id) => {
                                const preset = BHK_PRESETS[id];
                                const active = bhk === id;
                                const radioId = `${idPrefix}-bhk-${id}`;
                                return (
                                    <label
                                        key={id}
                                        htmlFor={radioId}
                                        className={cn(
                                            "relative flex min-h-[74px] cursor-pointer flex-col justify-between rounded-xl border p-4 transition-all",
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
                                            onChange={() => setBhk(id)}
                                            className="sr-only"
                                        />
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-serif text-xl font-medium text-[#1A1816]">
                                                {preset.shortLabel}
                                            </span>
                                            <span
                                                aria-hidden="true"
                                                className={cn(
                                                    "flex h-5 w-5 items-center justify-center rounded-full border transition-colors",
                                                    active
                                                        ? "border-[#1A1816] bg-[#1A1816] text-[#FAF8F5]"
                                                        : "border-[#CFC3B2] bg-white text-transparent"
                                                )}
                                            >
                                                <Check className="h-3 w-3" />
                                            </span>
                                        </div>
                                        <span className="mt-1 text-xs text-[#6B6257]">
                                            {preset.summary}
                                        </span>
                                    </label>
                                );
                            })}
                        </div>
                    </fieldset>

                    {/* 2 & 3. Sheer and Blinds */}
                    <div className="grid gap-6 sm:grid-cols-2">
                        <fieldset className="space-y-3">
                            <legend className="text-xs font-bold uppercase tracking-[0.2em] text-[#1A1816]">
                                2. Sheer Layer
                            </legend>
                            <div className="grid grid-cols-2 gap-2.5">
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
                                                "flex min-h-[60px] cursor-pointer flex-col justify-center rounded-xl border px-3.5 py-2.5 transition-all",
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
                                            <span className="text-sm font-semibold text-[#1A1816]">
                                                {opt.label}
                                            </span>
                                            <span className="text-[11px] text-[#6B6257]">
                                                {opt.sub}
                                            </span>
                                        </label>
                                    );
                                })}
                            </div>
                        </fieldset>

                        <fieldset className="space-y-3">
                            <legend className="text-xs font-bold uppercase tracking-[0.2em] text-[#1A1816]">
                                3. Window Blinds
                            </legend>
                            <div className="grid grid-cols-2 gap-2.5">
                                {[
                                    { value: true, label: "With Blinds", sub: `${estimate.preset.blindCount} ${estimate.preset.blindCount === 1 ? "window" : "windows"}` },
                                    { value: false, label: "Without Blinds", sub: "Curtains only" },
                                ].map((opt) => {
                                    const active = withBlinds === opt.value;
                                    const radioId = `${idPrefix}-blinds-${opt.value ? "yes" : "no"}`;
                                    return (
                                        <label
                                            key={opt.label}
                                            htmlFor={radioId}
                                            className={cn(
                                                "flex min-h-[60px] cursor-pointer flex-col justify-center rounded-xl border px-3.5 py-2.5 transition-all",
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
                                            <span className="text-sm font-semibold text-[#1A1816]">
                                                {opt.label}
                                            </span>
                                            <span className="text-[11px] text-[#6B6257]">
                                                {opt.sub}
                                            </span>
                                        </label>
                                    );
                                })}
                            </div>
                        </fieldset>
                    </div>

                    {/* 4. Price per mtr */}
                    <div className="space-y-4 pt-2 border-t border-[#EFE7DA]">
                        <div className="flex flex-wrap items-end justify-between gap-3">
                            <div>
                                <label
                                    htmlFor={priceInputId}
                                    className="block text-xs font-bold uppercase tracking-[0.2em] text-[#1A1816]"
                                >
                                    4. Main Fabric Price per mtr
                                </label>
                                <p id={priceHelpId} className="mt-1 text-xs text-[#6B6257]">
                                    Slide or enter exact fabric price per metre (₹150 – ₹2,500+ / mtr).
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
                                Adjust main fabric price per metre slider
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

                        {/* Quick Tier Pills */}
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

                    {/* Optional rate adjustment accordion */}
                    <details className="rounded-xl border border-[#EFE7DA] bg-[#FAF8F5] px-4 py-3 text-xs">
                        <summary className="flex cursor-pointer items-center justify-between font-semibold text-[#4A453F] select-none list-none min-h-[32px]">
                            <span className="inline-flex items-center gap-2">
                                <SlidersHorizontal className="h-3.5 w-3.5 text-[#8B6E4B]" aria-hidden="true" />
                                Fine-tune sheer, track, stitching &amp; blind rates
                            </span>
                            <span className="text-[11px] uppercase tracking-wider text-[#8B6E4B]">Optional</span>
                        </summary>
                        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 border-t border-[#E6DDD0] pt-4">
                            {[
                                { label: "Sheer (₹/mtr)", value: sheerRate, setter: setSheerRate },
                                { label: "Track (₹/ft)", value: trackRate, setter: setTrackRate },
                                { label: "Stitching (₹/panel)", value: stitchingRate, setter: setStitchingRate },
                                { label: "Blinds (₹/sqft)", value: blindRate, setter: setBlindRate },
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
                                Instant Estimate
                            </span>
                            <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-medium text-[#E8D9C0]">
                                {estimate.preset.shortLabel} · {estimate.withSheer ? "With Sheer" : "No Sheer"} ·{" "}
                                {estimate.withBlinds ? "With Blinds" : "No Blinds"}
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
                        <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-white/5 p-3 text-center">
                            <div>
                                <p className="text-[10px] uppercase tracking-wider text-stone-400">Main Fabric</p>
                                <p className="mt-0.5 text-sm font-semibold text-white">{estimate.mainFabricMeters} mtr</p>
                            </div>
                            <div>
                                <p className="text-[10px] uppercase tracking-wider text-stone-400">
                                    {estimate.withSheer ? "Sheer Fabric" : "Sheer"}
                                </p>
                                <p className="mt-0.5 text-sm font-semibold text-white">
                                    {estimate.withSheer ? `${estimate.sheerFabricMeters} mtr` : "Not added"}
                                </p>
                            </div>
                            <div>
                                <p className="text-[10px] uppercase tracking-wider text-stone-400">
                                    {estimate.withBlinds ? "Blind Area" : "Blinds"}
                                </p>
                                <p className="mt-0.5 text-sm font-semibold text-white">
                                    {estimate.withBlinds ? `${estimate.blindSqft} sqft` : "Not added"}
                                </p>
                            </div>
                        </div>

                        {/* Itemized Breakdown */}
                        <div className="space-y-3 border-t border-white/15 pt-4">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#E8D9C0]">
                                Cost Breakdown ({estimate.curtainWindowCount} curtain windows)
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
                            Book Free Site Measurement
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
