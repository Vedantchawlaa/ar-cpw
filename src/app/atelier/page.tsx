import Link from "next/link";
import {
    ArrowRight,
    ClipboardCheck,
    Ruler,
    ShieldCheck,
    Sparkles,
} from "lucide-react";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { getPublicSiteContent } from "@/lib/services/site-content-service";

export const metadata = {
    title: "Bespoke Atelier & Tailoring Process | Chawla Parde Wala",
    description:
        "From on-site laser measurement and fabric curation to master atelier stitching and live workshop progress tracking.",
};

const ATELIER_ICONS = [Ruler, Sparkles, ShieldCheck, ClipboardCheck] as const;

export default async function AtelierPage() {
    const siteContent = await getPublicSiteContent();
    const { atelierSection, announcement } = siteContent;

    return (
        <div className="flex min-h-screen flex-col bg-[#FAF8F5] text-[#1A1816]">
            <PublicHeader headerTagline={announcement.headerTagline} />

            <main className="flex-1 bg-white">
                <section className="py-16 md:py-24">
                    <div className="container mx-auto max-w-screen-2xl px-6 md:px-10">
                        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
                            <div className="lg:col-span-5 space-y-6">
                                <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-[#8B6E4B]">
                                    {atelierSection.eyebrow}
                                </p>
                                <h1 className="font-serif text-4xl font-medium tracking-tight text-[#1A1816] sm:text-5xl leading-[1.08]">
                                    {atelierSection.heading}{" "}
                                    {atelierSection.italicAccent && (
                                        <span className="italic font-normal text-[#6C5840]">
                                            {atelierSection.italicAccent}
                                        </span>
                                    )}
                                </h1>
                                <p className="text-sm leading-relaxed text-[#5F5850]">
                                    {atelierSection.description}
                                </p>

                                <div className="overflow-hidden rounded-2xl border border-[#E6DDD0] shadow-md">
                                    <img
                                        src={atelierSection.image}
                                        alt={atelierSection.imageAlt}
                                        className="aspect-[4/3] w-full object-cover"
                                    />
                                </div>

                                <div className="flex flex-wrap gap-3 pt-1">
                                    <Link
                                        href={atelierSection.ctaHref}
                                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1A1816] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#FAF8F5] transition-colors hover:bg-[#332E2A]"
                                    >
                                        {atelierSection.ctaLabel}
                                        <ArrowRight className="h-3.5 w-3.5" />
                                    </Link>
                                    <Link
                                        href="/estimate"
                                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#CFC3B2] bg-[#FAF8F5] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#1A1816] hover:bg-[#F4EFE8]"
                                    >
                                        Plan Budget
                                    </Link>
                                </div>
                            </div>

                            <div className="lg:col-span-7 grid gap-5 sm:grid-cols-2">
                                {atelierSection.steps.map((item, idx) => {
                                    const Icon = ATELIER_ICONS[idx % ATELIER_ICONS.length];
                                    return (
                                        <article
                                            key={`${item.step}-${idx}`}
                                            className="rounded-2xl border border-[#E6DDD0] bg-[#FAF8F5] p-7 space-y-4 transition-colors hover:border-[#C5B39B]"
                                        >
                                            <div className="flex items-center justify-between">
                                                <span className="font-serif text-3xl font-medium text-[#8B6E4B]">
                                                    {item.step}
                                                </span>
                                                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E2D6C5] bg-white text-[#1A1816]">
                                                    <Icon className="h-4 w-4" />
                                                </div>
                                            </div>
                                            <h2 className="font-serif text-2xl font-medium text-[#1A1816]">
                                                {item.title}
                                            </h2>
                                            <p className="text-sm leading-relaxed text-[#5F5850]">
                                                {item.description}
                                            </p>
                                        </article>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </section>
            </main>

            <PublicFooter siteContent={siteContent} />
        </div>
    );
}
