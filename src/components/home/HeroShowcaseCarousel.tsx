"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";

interface HeroSlide {
    id: string;
    eyebrow: string;
    headline: string;
    italicAccent: string;
    description: string;
    image: string;
    imageAlt: string;
    primaryCta: { label: string; href: string };
    secondaryCta: { label: string; href: string; external?: boolean };
    markerLabel: string;
}

const SLIDES: HeroSlide[] = [
    {
        id: "symphony-drapery",
        eyebrow: "Autumn · Winter 2026 Campaign",
        headline: "Drapes Shaped by",
        italicAccent: "Architectural Light.",
        description:
            "Hand-finished linen ripple-folds and sheer organza layers crafted in Panipat for serene, light-filled Indian homes.",
        image: "/home/hero-curtains.jpg",
        imageAlt: "Sunlit luxury living room with champagne linen ripple-fold curtains and ivory sheers",
        primaryCta: { label: "Explore Curtains", href: "/shop?category=Curtains" },
        secondaryCta: {
            label: "Book Free Site Measurement",
            href: "https://wa.me/917404618501?text=Hi, I would like to book a free site measurement for curtains.",
            external: true,
        },
        markerLabel: "Go to slide 1: Drapes Shaped by Architectural Light",
    },
    {
        id: "precision-blinds",
        eyebrow: "Smart Shade Studio",
        headline: "Precision Control,",
        italicAccent: "Whisper-Quiet Living.",
        description:
            "Motorized zebra, Roman, and blackout roller blinds tailored to exact millimetre tolerances and paired with smart home automation.",
        image: "/home/hero-blinds.jpg",
        imageAlt: "Modern master suite with warm taupe zebra and Roman window blinds filtering golden daylight",
        primaryCta: { label: "Discover Blinds", href: "/shop?category=Blinds" },
        secondaryCta: { label: "View Room Lookbook", href: "/#lookbook" },
        markerLabel: "Go to slide 2: Precision Control Blinds",
    },
    {
        id: "atelier-heritage",
        eyebrow: "Chawla Atelier · Est. 1995",
        headline: "Thirty Years of",
        italicAccent: "Master Tailoring.",
        description:
            "From D'Décor-grade textiles and velvet upholstery to custom jumbo tracks and doorstep installation across Panipat and NCR.",
        image: "/home/craft-tailoring.jpg",
        imageAlt: "Bespoke drapery atelier table with linen, silk, and velvet swatches beside brass hardware",
        primaryCta: { label: "Track Your Order", href: "/my-orders" },
        secondaryCta: { label: "Visit Showroom", href: "/contact" },
        markerLabel: "Go to slide 3: Master Tailoring Atelier",
    },
];

export function HeroShowcaseCarousel() {
    const trackRef = React.useRef<HTMLDivElement>(null);
    const [activeIndex, setActiveIndex] = React.useState(0);
    const [announcement, setAnnouncement] = React.useState("");
    const activeIndexRef = React.useRef(0);
    const pendingTargetRef = React.useRef<number | null>(null);
    const lastSettledRef = React.useRef(0);
    const userInitiatedRef = React.useRef(false);

    const scrollToSlide = React.useCallback((index: number, fromUser = true) => {
        const track = trackRef.current;
        if (!track) return;
        const wrapped = ((index % SLIDES.length) + SLIDES.length) % SLIDES.length;
        userInitiatedRef.current = fromUser;
        pendingTargetRef.current = wrapped;
        activeIndexRef.current = wrapped;
        setActiveIndex(wrapped);
        track.scrollTo({
            left: wrapped * track.clientWidth,
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        });
    }, []);

    React.useEffect(() => {
        const track = trackRef.current;
        if (!track) return;

        let rafId = 0;
        let fallbackTimer: number | null = null;

        const handleSettle = () => {
            const width = track.clientWidth || 1;
            const settled = Math.max(0, Math.min(SLIDES.length - 1, Math.round(track.scrollLeft / width)));
            pendingTargetRef.current = null;
            if (settled !== activeIndexRef.current) {
                activeIndexRef.current = settled;
                setActiveIndex(settled);
            }
            if (userInitiatedRef.current && settled !== lastSettledRef.current) {
                lastSettledRef.current = settled;
                setAnnouncement(`Slide ${settled + 1} of ${SLIDES.length}: ${SLIDES[settled].headline} ${SLIDES[settled].italicAccent}`);
            } else {
                lastSettledRef.current = settled;
            }
            userInitiatedRef.current = false;
        };

        const supportsScrollEnd = "onscrollend" in track;

        const handleScroll = () => {
            if (pendingTargetRef.current === null) {
                if (rafId) return;
                rafId = window.requestAnimationFrame(() => {
                    rafId = 0;
                    const width = track.clientWidth || 1;
                    const nearest = Math.max(0, Math.min(SLIDES.length - 1, Math.round(track.scrollLeft / width)));
                    if (nearest !== activeIndexRef.current) {
                        activeIndexRef.current = nearest;
                        setActiveIndex(nearest);
                    }
                });
            }
            if (!supportsScrollEnd) {
                if (fallbackTimer) window.clearTimeout(fallbackTimer);
                fallbackTimer = window.setTimeout(handleSettle, 160);
            }
        };

        track.addEventListener("scroll", handleScroll, { passive: true });
        track.addEventListener("scrollend", handleSettle);
        return () => {
            track.removeEventListener("scroll", handleScroll);
            track.removeEventListener("scrollend", handleSettle);
            if (rafId) window.cancelAnimationFrame(rafId);
            if (fallbackTimer) window.clearTimeout(fallbackTimer);
        };
    }, []);

    return (
        <section
            aria-roledescription="carousel"
            aria-label="Chawla Parde Wala Featured Campaigns"
            className="relative w-full bg-[#1C1917] text-white overflow-hidden"
        >
            {/* Previous / Next Controls placed before the track in DOM order */}
            <div className="pointer-events-none absolute inset-x-0 top-1/2 z-20 flex -translate-y-1/2 items-center justify-between px-3 md:px-6">
                <button
                    type="button"
                    aria-label="Previous campaign slide"
                    onClick={() => scrollToSlide((pendingTargetRef.current ?? activeIndex) - 1, true)}
                    className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-black/35 text-white backdrop-blur-md transition-colors hover:bg-black/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white touch-manipulation"
                >
                    <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                    type="button"
                    aria-label="Next campaign slide"
                    onClick={() => scrollToSlide((pendingTargetRef.current ?? activeIndex) + 1, true)}
                    className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-black/35 text-white backdrop-blur-md transition-colors hover:bg-black/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white touch-manipulation"
                >
                    <ChevronRight className="h-5 w-5" />
                </button>
            </div>

            <div
                ref={trackRef}
                tabIndex={0}
                role="group"
                aria-label="Campaign slides"
                className="cpw-carousel-track focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-200"
            >
                {SLIDES.map((slide, idx) => (
                    <article
                        key={slide.id}
                        role="group"
                        aria-roledescription="slide"
                        aria-label={`${idx + 1} of ${SLIDES.length}`}
                        className="relative min-h-[540px] h-[76vh] max-h-[780px] w-full shrink-0"
                    >
                        <img
                            src={slide.image}
                            alt={slide.imageAlt}
                            width={1600}
                            height={900}
                            fetchPriority={idx === 0 ? "high" : "low"}
                            loading={idx === 0 ? undefined : "lazy"}
                            className="absolute inset-0 h-full w-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-r from-[#1A1714]/85 via-[#1A1714]/45 to-transparent" />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#1A1714]/70 via-transparent to-[#1A1714]/20" />

                        <div className="relative z-10 container mx-auto flex h-full max-w-screen-2xl items-end px-6 pb-20 pt-24 md:items-center md:px-14 md:pb-24">
                            <div className="max-w-2xl space-y-5">
                                <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-[#E6D5B8]">
                                    {slide.eyebrow}
                                </p>
                                <h1 className="font-serif text-4xl font-medium leading-[1.02] tracking-tight text-white sm:text-6xl lg:text-7xl">
                                    {slide.headline}{" "}
                                    <span className="block italic font-normal text-[#E8D9C0]">
                                        {slide.italicAccent}
                                    </span>
                                </h1>
                                <p className="max-w-lg text-sm leading-relaxed text-stone-200 sm:text-base">
                                    {slide.description}
                                </p>
                                <div className="flex flex-wrap items-center gap-3 pt-2">
                                    <Link
                                        href={slide.primaryCta.href}
                                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#F6F1EA] px-7 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#1A1816] transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                                    >
                                        {slide.primaryCta.label}
                                        <ArrowRight className="h-3.5 w-3.5" />
                                    </Link>
                                    {slide.secondaryCta.external ? (
                                        <a
                                            href={slide.secondaryCta.href}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/45 bg-black/25 px-7 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-white backdrop-blur-sm transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                                        >
                                            {slide.secondaryCta.label}
                                        </a>
                                    ) : (
                                        <Link
                                            href={slide.secondaryCta.href}
                                            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/45 bg-black/25 px-7 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-white backdrop-blur-sm transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                                        >
                                            {slide.secondaryCta.label}
                                        </Link>
                                    )}
                                </div>
                            </div>
                        </div>
                    </article>
                ))}
            </div>

            <p className="sr-only" role="status" aria-live="polite">
                {announcement}
            </p>

            {/* Bottom slide markers */}
            <div className="absolute inset-x-0 bottom-6 z-20 container mx-auto flex max-w-screen-2xl items-center justify-center md:justify-start px-6 md:px-14">
                <nav aria-label="Choose a slide" className="flex items-center gap-2">
                    {SLIDES.map((slide, idx) => {
                        const isActive = activeIndex === idx;
                        return (
                            <button
                                key={slide.id}
                                type="button"
                                aria-current={isActive ? "true" : undefined}
                                aria-label={slide.markerLabel}
                                onClick={() => scrollToSlide(idx, true)}
                                className="group flex h-8 items-center px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-full touch-manipulation"
                            >
                                <span
                                    className={`block h-1.5 rounded-full transition-all duration-300 ${
                                        isActive
                                            ? "w-9 bg-[#E8D9C0]"
                                            : "w-2.5 bg-white/45 group-hover:bg-white/75"
                                    }`}
                                />
                            </button>
                        );
                    })}
                </nav>
            </div>
        </section>
    );
}
