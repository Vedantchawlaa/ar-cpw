"use client";

import * as React from "react";
import { ArrowUpRight, Instagram, Play, Volume2, VolumeX } from "lucide-react";
import {
    parseInstagramEmbedUrl,
    type SiteReelItem,
    type SiteReelsSectionContent,
} from "@/lib/site-content";

interface ReelsShowcaseSectionProps {
    section: SiteReelsSectionContent;
}

function PlayableReelVideoCard({
    item,
    instagramHandle,
}: {
    item: SiteReelItem;
    instagramHandle: string;
}) {
    const videoRef = React.useRef<HTMLVideoElement>(null);
    const [playing, setPlaying] = React.useState(false);
    const [muted, setMuted] = React.useState(true);

    const togglePlay = () => {
        const video = videoRef.current;
        if (!video) return;
        if (video.paused) {
            void video.play();
        } else {
            video.pause();
        }
    };

    const toggleMute = (e: React.MouseEvent) => {
        e.stopPropagation();
        const video = videoRef.current;
        if (!video) return;
        video.muted = !muted;
        setMuted(!muted);
    };

    return (
        <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#E6DDD0] bg-white shadow-sm">
            <div className="relative aspect-[9/13] w-full overflow-hidden bg-[#1C1917]">
                <video
                    ref={videoRef}
                    src={item.videoUrl}
                    poster={item.thumbnail}
                    muted={muted}
                    controls={playing}
                    loop
                    playsInline
                    preload="metadata"
                    onPlay={() => setPlaying(true)}
                    onPause={() => setPlaying(false)}
                    onEnded={() => setPlaying(false)}
                    onClick={playing ? undefined : togglePlay}
                    className="h-full w-full cursor-pointer object-cover"
                />

                {!playing && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-[#1A1714]/85 via-[#1A1714]/30 to-transparent" />
                )}

                <div className="pointer-events-none absolute left-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1 text-[10px] font-semibold tracking-wider text-white backdrop-blur-sm">
                    <Instagram className="h-3 w-3 text-[#E8D9C0]" aria-hidden="true" />
                    {instagramHandle}
                </div>

                {!playing && (
                    <>
                        <button
                            type="button"
                            onClick={toggleMute}
                            aria-label={muted ? "Unmute reel" : "Mute reel"}
                            className="absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm hover:bg-black/75"
                        >
                            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                        </button>

                        <button
                            type="button"
                            onClick={togglePlay}
                            aria-label={`Play ${item.title}`}
                            className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/50 bg-black/45 text-white backdrop-blur-md transition-transform hover:scale-110"
                        >
                            <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />
                        </button>

                        <div className="pointer-events-none absolute inset-x-0 bottom-0 p-5 text-white">
                            <h3 className="font-serif text-xl font-medium leading-snug">{item.title}</h3>
                            <p className="mt-1.5 text-xs leading-relaxed text-stone-200 line-clamp-2">
                                {item.caption}
                            </p>
                        </div>
                    </>
                )}
            </div>
        </article>
    );
}

export function ReelsShowcaseSection({ section }: ReelsShowcaseSectionProps) {
    return (
        <section id="reels" className="py-20 md:py-24 bg-[#FAF8F5] border-t border-[#E6DDD0]">
            <div className="container mx-auto max-w-screen-2xl px-6 md:px-10">
                <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between mb-12">
                    <div className="space-y-2.5">
                        <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.35em] text-[#8B6E4B]">
                            <Instagram className="h-3.5 w-3.5" aria-hidden="true" />
                            {section.eyebrow}
                        </p>
                        <h2 className="font-serif text-3xl font-medium text-[#1A1816] sm:text-5xl">
                            {section.heading}{" "}
                            {section.italicAccent && (
                                <span className="italic font-normal text-[#6C5840]">
                                    {section.italicAccent}
                                </span>
                            )}
                        </h2>
                    </div>

                    <a
                        href={section.instagramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[42px] w-fit items-center gap-2 rounded-full border border-[#CFC3B2] bg-white px-5 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#1A1816] transition-colors hover:bg-[#1A1816] hover:text-white hover:border-[#1A1816]"
                    >
                        <Instagram className="h-3.5 w-3.5" aria-hidden="true" />
                        Watch on {section.instagramHandle}
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                </div>

                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                    {section.items.map((item) => {
                        if (item.videoUrl) {
                            return (
                                <PlayableReelVideoCard
                                    key={item.id}
                                    item={item}
                                    instagramHandle={section.instagramHandle}
                                />
                            );
                        }

                        const embedUrl = parseInstagramEmbedUrl(item.reelUrl);
                        if (embedUrl) {
                            return (
                                <article
                                    key={item.id}
                                    className="flex flex-col overflow-hidden rounded-2xl border border-[#E6DDD0] bg-white shadow-sm"
                                >
                                    <div className="aspect-[9/14] w-full bg-[#1C1917] overflow-hidden">
                                        <iframe
                                            src={embedUrl}
                                            title={item.title}
                                            loading="lazy"
                                            allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                                            className="h-full w-full border-0"
                                        />
                                    </div>
                                    <div className="flex flex-1 flex-col justify-between gap-2 p-4">
                                        <div>
                                            <h3 className="font-serif text-lg font-medium text-[#1A1816] leading-snug">
                                                {item.title}
                                            </h3>
                                            <p className="mt-1 text-xs leading-relaxed text-[#5F5850]">
                                                {item.caption}
                                            </p>
                                        </div>
                                        <a
                                            href={item.reelUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 pt-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8B6E4B] hover:text-[#1A1816]"
                                        >
                                            Open Reel
                                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                                        </a>
                                    </div>
                                </article>
                            );
                        }

                        return (
                            <a
                                key={item.id}
                                href={item.reelUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1816]"
                            >
                                <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#E6DDD0] bg-white shadow-sm transition-shadow duration-300 group-hover:shadow-xl">
                                    <div className="relative aspect-[9/13] w-full overflow-hidden bg-[#1C1917]">
                                        <img
                                            src={item.thumbnail}
                                            alt={item.thumbnailAlt}
                                            loading="lazy"
                                            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105 opacity-90"
                                        />
                                        <div className="absolute inset-0 bg-gradient-to-t from-[#1A1714]/85 via-[#1A1714]/20 to-black/25" />

                                        <div className="absolute left-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1 text-[10px] font-semibold tracking-wider text-white backdrop-blur-sm">
                                            <Instagram className="h-3 w-3 text-[#E8D9C0]" aria-hidden="true" />
                                            {section.instagramHandle}
                                        </div>

                                        <div className="absolute inset-x-0 bottom-0 p-5 text-white space-y-2.5">
                                            <h3 className="font-serif text-xl font-medium leading-snug">
                                                {item.title}
                                            </h3>
                                            <p className="text-xs leading-relaxed text-stone-200 line-clamp-2">
                                                {item.caption}
                                            </p>
                                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#E8D9C0] group-hover:text-white">
                                                Watch on Instagram
                                                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                                            </span>
                                        </div>
                                    </div>
                                </article>
                            </a>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
