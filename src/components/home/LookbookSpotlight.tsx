"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import {
    buildWhatsAppHref,
    DEFAULT_SITE_CONTENT,
    type SiteLookbookSectionContent,
} from "@/lib/site-content";

interface LookbookSpotlightProps {
    section?: SiteLookbookSectionContent;
    whatsappNumber?: string;
}

export function LookbookSpotlight({
    section = DEFAULT_SITE_CONTENT.lookbookSection,
    whatsappNumber = DEFAULT_SITE_CONTENT.showroomSection.whatsappNumber,
}: LookbookSpotlightProps) {
    const rooms =
        section.rooms && section.rooms.length > 0
            ? section.rooms
            : DEFAULT_SITE_CONTENT.lookbookSection.rooms;
    const [activeId, setActiveId] = React.useState<string>(rooms[0].id);
    const active = rooms.find((item) => item.id === activeId) ?? rooms[0];
    const baseId = React.useId();

    return (
        <section id="lookbook" className="w-full bg-[#F4EFE8] py-20 md:py-28 border-y border-[#E6DDD0]">
            <div className="container mx-auto max-w-screen-2xl px-6 md:px-10">
                <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between mb-12">
                    <div className="space-y-3 max-w-xl">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-[#8B6E4B]">
                            {section.eyebrow}
                        </p>
                        <h2 className="font-serif text-3xl font-medium tracking-tight text-[#1A1816] sm:text-5xl">
                            {section.heading}{" "}
                            {section.italicAccent && (
                                <span className="italic font-normal text-[#6C5840]">{section.italicAccent}</span>
                            )}
                        </h2>
                    </div>

                    <div
                        role="tablist"
                        aria-label="Room pairings"
                        className="flex flex-wrap gap-2"
                    >
                        {rooms.map((item) => {
                            const selected = item.id === active.id;
                            return (
                                <button
                                    key={item.id}
                                    id={`${baseId}-tab-${item.id}`}
                                    role="tab"
                                    type="button"
                                    aria-selected={selected}
                                    aria-controls={`${baseId}-panel`}
                                    onClick={() => setActiveId(item.id)}
                                    className={`min-h-[40px] rounded-full px-5 py-2 text-xs font-semibold uppercase tracking-[0.16em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1816] ${
                                        selected
                                            ? "bg-[#1A1816] text-[#FAF8F5]"
                                            : "border border-[#D5C9B8] bg-white/80 text-[#4A453F] hover:bg-white hover:text-[#1A1816]"
                                    }`}
                                >
                                    {item.tabLabel}
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div
                    id={`${baseId}-panel`}
                    role="tabpanel"
                    aria-labelledby={`${baseId}-tab-${active.id}`}
                    className="grid gap-10 lg:grid-cols-12 lg:items-center"
                >
                    <div className="lg:col-span-7 overflow-hidden rounded-2xl border border-[#E4DACB] bg-[#EDE5D8] shadow-lg">
                        <div className="aspect-[16/11] w-full overflow-hidden">
                            <img
                                key={active.image}
                                src={active.image}
                                alt={active.imageAlt}
                                loading="lazy"
                                className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                            />
                        </div>
                    </div>

                    <div className="lg:col-span-5 space-y-6 rounded-2xl border border-[#E6DDD0] bg-[#FAF8F5] p-7 md:p-9 shadow-sm">
                        <div className="space-y-2">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8B6E4B]">
                                {active.room}
                            </p>
                            <h3 className="font-serif text-3xl font-medium text-[#1A1816] leading-tight">
                                {active.title}
                            </h3>
                            <p className="text-sm font-medium text-[#4A453F]">{active.subtitle}</p>
                        </div>

                        <p className="text-sm leading-relaxed text-[#5F5850]">
                            {active.description}
                        </p>

                        <div className="space-y-2.5 border-y border-[#E8DFD3] py-4">
                            {active.pairings.map((pair) => (
                                <div key={pair.label} className="flex items-start justify-between gap-4 text-xs">
                                    <span className="font-semibold uppercase tracking-wider text-[#7A6F63] shrink-0">
                                        {pair.label}
                                    </span>
                                    <span className="flex items-center gap-1.5 text-right font-medium text-[#1A1816]">
                                        <Check className="h-3.5 w-3.5 text-[#8B6E4B] shrink-0" />
                                        {pair.value}
                                    </span>
                                </div>
                            ))}
                        </div>

                        <div className="space-y-2">
                            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#7A6F63]">
                                Palette Swatches
                            </p>
                            <div className="flex flex-wrap gap-3">
                                {active.swatches.map((swatch) => (
                                    <div key={swatch.name} className="flex items-center gap-2 rounded-full border border-[#E6DDD0] bg-white px-3 py-1">
                                        <span
                                            className="h-3.5 w-3.5 rounded-full border border-black/15"
                                            style={{ backgroundColor: swatch.hex }}
                                        />
                                        <span className="text-[11px] font-medium text-[#3B3631]">
                                            {swatch.name}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-3 pt-2">
                            <Link
                                href={active.shopHref}
                                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1A1816] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#FAF8F5] transition-colors hover:bg-[#332E2A]"
                            >
                                Shop This Look
                                <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                            <a
                                href={buildWhatsAppHref(
                                    whatsappNumber,
                                    `Hi Chawla Parde Wala, I'd like swatches & pricing for the "${active.title}" look.`,
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#CFC3B2] bg-white px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#1A1816] transition-colors hover:bg-[#F4EFE8]"
                            >
                                Request Swatches
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
