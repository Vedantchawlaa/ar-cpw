"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";

interface LookbookItem {
    id: string;
    tabLabel: string;
    room: string;
    title: string;
    subtitle: string;
    description: string;
    image: string;
    imageAlt: string;
    pairings: { label: string; value: string }[];
    swatches: { name: string; hex: string }[];
    shopHref: string;
}

const LOOKBOOK: LookbookItem[] = [
    {
        id: "living",
        tabLabel: "Living Room",
        room: "The Signature Lounge",
        title: "Champagne Linen & Soft Sheer",
        subtitle: "Effortless daylight diffusion with structured ripple-fold pleats.",
        description:
            "Designed for expansive living rooms, our woven Belgium-feel linen pairs with airy ivory sheer fabric on silent double-track channels for hotel-grade drape flow.",
        image: "/home/hero-curtains.jpg",
        imageAlt: "Living room draped in layered champagne linen ripple-fold curtains and ivory sheer fabric",
        pairings: [
            { label: "Main Drape", value: "Ripple Fold Linen · Warm Sand" },
            { label: "Sheer Layer", value: "Textured Organza · Ivory Glow" },
            { label: "Hardware", value: "Ceiling-Mount Jumbo Silent Track" },
        ],
        swatches: [
            { name: "Champagne Sand", hex: "#CBB89D" },
            { name: "Porcelain Ivory", hex: "#F1ECE3" },
            { name: "Warm Limestone", hex: "#9E9281" },
        ],
        shopHref: "/shop?category=Curtains",
    },
    {
        id: "bedroom",
        tabLabel: "Master Suite",
        room: "Quiet Rest Architecture",
        title: "Espresso Velvet & Mocha Sheer",
        subtitle: "Deep acoustic warmth, room-darkening stillness, and tactile luxury.",
        description:
            "Rich pile velvet drapes lined with subtle blackout backing frame tall bedroom windows while crisp sheer weaves maintain daytime privacy without losing garden views.",
        image: "/home/cat-sheer.jpg",
        imageAlt: "Master bedroom window framed in espresso velvet curtains layered with ivory sheer drapes",
        pairings: [
            { label: "Main Drape", value: "Pinch Pleat Velvet · Smoked Espresso" },
            { label: "Sheer Layer", value: "Crisp Voile Sheer · Soft Cream" },
            { label: "Finish", value: "Floor-Kissing Tailored Hem" },
        ],
        swatches: [
            { name: "Smoked Espresso", hex: "#3A2D24" },
            { name: "Silk Parchment", hex: "#EFE8DC" },
            { name: "Burnished Brass", hex: "#A88959" },
        ],
        shopHref: "/shop?category=Curtains",
    },
    {
        id: "blinds",
        tabLabel: "Study & Terrace",
        room: "Filtered Light Geometry",
        title: "Architectural Zebra & Roman Shades",
        subtitle: "Switch seamlessly between diffused daylight and evening privacy.",
        description:
            "Precision-cut dual-band zebra blinds and soft Roman shades bring crisp architectural lines to bedrooms, studies, and glazed balconies—available in manual or Alexa/app motorized drives.",
        image: "/home/hero-blinds.jpg",
        imageAlt: "Bedroom and study outfitted with warm taupe dual-shade blinds filtering morning sun",
        pairings: [
            { label: "Shade Style", value: "Duplex Zebra & Roman Fold" },
            { label: "Control", value: "Cordless / Remote / Smart Motor" },
            { label: "Fabric Feel", value: "Anti-Static Woven Polyester" },
        ],
        swatches: [
            { name: "Taupe Weave", hex: "#B0A291" },
            { name: "Stone Oat", hex: "#D6CBB9" },
            { name: "Charcoal Bronze", hex: "#49433E" },
        ],
        shopHref: "/shop?category=Blinds",
    },
    {
        id: "upholstery",
        tabLabel: "Sofa & Lounge",
        room: "Coordinated Upholstery",
        title: "Oatmeal Boucle & Sage Accents",
        subtitle: "Curtain and sofa fabrics curated under one roof.",
        description:
            "Bring visual harmony across your room by pairing high-rub-count woven upholstery textures with matching accent cushions and tailored window drapes.",
        image: "/home/cat-upholstery.jpg",
        imageAlt: "Tailored lounge sofa in oatmeal textured linen with sage velvet cushions",
        pairings: [
            { label: "Primary Fabric", value: "Heavy Boucle Weave · Oatmeal" },
            { label: "Contrast Cushions", value: "Matte Velvet · Eucalyptus Sage" },
            { label: "Durability", value: "High Abrasion Living-Grade" },
        ],
        swatches: [
            { name: "Oatmeal Boucle", hex: "#D5C8B6" },
            { name: "Eucalyptus Sage", hex: "#768270" },
            { name: "Walnut", hex: "#5C4B3B" },
        ],
        shopHref: "/shop?category=Accessories",
    },
];

export function LookbookSpotlight() {
    const [activeId, setActiveId] = React.useState<string>(LOOKBOOK[0].id);
    const active = LOOKBOOK.find((item) => item.id === activeId) ?? LOOKBOOK[0];
    const baseId = React.useId();

    return (
        <section id="lookbook" className="w-full bg-[#F4EFE8] py-20 md:py-28 border-y border-[#E6DDD0]">
            <div className="container mx-auto max-w-screen-2xl px-6 md:px-10">
                <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between mb-12">
                    <div className="space-y-3 max-w-xl">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-[#8B6E4B]">
                            Curated Room Pairings
                        </p>
                        <h2 className="font-serif text-3xl font-medium tracking-tight text-[#1A1816] sm:text-5xl">
                            The Interactive <span className="italic font-normal text-[#6C5840]">Lookbook</span>
                        </h2>
                    </div>

                    <div
                        role="tablist"
                        aria-label="Room pairings"
                        className="flex flex-wrap gap-2"
                    >
                        {LOOKBOOK.map((item) => {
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
                                href={`https://wa.me/917404618501?text=${encodeURIComponent(`Hi Chawla Parde Wala, I'd like swatches & pricing for the "${active.title}" look.`)}`}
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
