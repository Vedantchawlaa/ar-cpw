import Link from "next/link";
import { ArrowRight, ArrowUpRight, MapPin } from "lucide-react";
import {
    parseInstagramEmbedUrl,
    type SitePastWorkSectionContent,
} from "@/lib/site-content";

interface PastWorkSectionProps {
    section: SitePastWorkSectionContent;
}

export function PastWorkSection({ section }: PastWorkSectionProps) {
    return (
        <section id="past-work" className="py-20 md:py-24 bg-[#F4EFE8] border-t border-[#E6DDD0]">
            <div className="container mx-auto max-w-screen-2xl px-6 md:px-10">
                <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between mb-12">
                    <div className="space-y-2.5 max-w-xl">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-[#8B6E4B]">
                            {section.eyebrow}
                        </p>
                        <h2 className="font-serif text-3xl font-medium tracking-tight text-[#1A1816] sm:text-5xl">
                            {section.heading}{" "}
                            {section.italicAccent && (
                                <span className="italic font-normal text-[#6C5840]">
                                    {section.italicAccent}
                                </span>
                            )}
                        </h2>
                    </div>

                    <div className="flex flex-col items-start md:items-end gap-3">
                        <p className="max-w-md text-sm leading-relaxed text-[#5F5850] md:text-right">
                            {section.description}
                        </p>
                        <Link
                            href="/estimate"
                            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#1A1816] border-b border-[#1A1816] pb-1 hover:text-[#8B6E4B] hover:border-[#8B6E4B] transition-colors"
                        >
                            Plan a Similar Space
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                    </div>
                </div>

                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                    {section.items.map((project) => {
                        const embedUrl = project.postUrl ? parseInstagramEmbedUrl(project.postUrl) : null;

                        return (
                            <article
                                key={project.id}
                                className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#E6DDD0] bg-white shadow-sm transition-shadow duration-300 hover:shadow-xl"
                            >
                                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EAE2D6]">
                                    {embedUrl ? (
                                        <iframe
                                            src={embedUrl}
                                            title={project.title}
                                            loading="lazy"
                                            allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                                            className="h-full w-full border-0 bg-white"
                                        />
                                    ) : (
                                        <img
                                            src={project.image}
                                            alt={project.alt}
                                            loading="lazy"
                                            className="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
                                        />
                                    )}
                                    <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#1A1816]/85 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#FAF8F5]">
                                        <MapPin className="h-3 w-3 text-[#E8D9C0]" aria-hidden="true" />
                                        {project.location}
                                    </span>
                                </div>

                                <div className="flex flex-1 flex-col justify-between gap-3 p-5">
                                    <div>
                                        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8B6E4B]">
                                            {project.scope}
                                        </p>
                                        <h3 className="mt-1 font-serif text-xl font-medium text-[#1A1816] leading-snug">
                                            {project.title}
                                        </h3>
                                    </div>
                                    <div className="space-y-2">
                                        <p className="text-xs leading-relaxed text-[#5F5850]">
                                            {project.caption}
                                        </p>
                                        {project.postUrl && (
                                            <a
                                                href={project.postUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8B6E4B] hover:text-[#1A1816]"
                                            >
                                                View Before &amp; After Post
                                                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                                            </a>
                                        )}
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
