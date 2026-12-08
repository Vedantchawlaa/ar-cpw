import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { getPublicSiteContent } from "@/lib/services/site-content-service";

export const metadata = {
    title: "Curated Collections | Chawla Parde Wala",
    description:
        "Explore tailored curtains, organza sheers, motorized blinds, and bespoke upholstery curated by Chawla Parde Wala.",
};

export default async function CollectionsPage() {
    const siteContent = await getPublicSiteContent();
    const { collectionsSection, announcement } = siteContent;

    return (
        <div className="flex min-h-screen flex-col bg-[#FAF8F5] text-[#1A1816]">
            <PublicHeader headerTagline={announcement.headerTagline} />

            <main className="flex-1">
                <section className="py-16 md:py-24">
                    <div className="container mx-auto max-w-screen-2xl px-6 md:px-10">
                        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between mb-14 border-b border-[#E6DDD0] pb-10">
                            <div className="space-y-3 max-w-xl">
                                <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-[#8B6E4B]">
                                    {collectionsSection.eyebrow}
                                </p>
                                <h1 className="font-serif text-4xl font-medium tracking-tight text-[#1A1816] sm:text-6xl">
                                    {collectionsSection.heading}{" "}
                                    {collectionsSection.italicAccent && (
                                        <span className="italic font-normal text-[#6C5840]">
                                            {collectionsSection.italicAccent}
                                        </span>
                                    )}
                                </h1>
                            </div>
                            <div className="flex flex-col items-start md:items-end gap-3">
                                <p className="max-w-md text-sm leading-relaxed text-[#5F5850] md:text-right">
                                    {collectionsSection.description}
                                </p>
                                <Link
                                    href={collectionsSection.ctaHref}
                                    className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#1A1816] border-b border-[#1A1816] pb-1 hover:text-[#8B6E4B] hover:border-[#8B6E4B] transition-colors"
                                >
                                    {collectionsSection.ctaLabel}
                                    <ArrowRight className="h-3.5 w-3.5" />
                                </Link>
                            </div>
                        </div>

                        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                            {collectionsSection.items.map((category) => (
                                <Link
                                    key={category.id}
                                    href={category.href}
                                    className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1816]"
                                >
                                    <article className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-[#E6DDD0] bg-white shadow-sm transition-shadow duration-300 group-hover:shadow-xl">
                                        <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#EAE2D6]">
                                            <img
                                                src={category.image}
                                                alt={category.alt}
                                                loading="lazy"
                                                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                                            />
                                            <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#1A1714]/85 via-[#1A1714]/35 to-transparent" />
                                            <div className="absolute inset-x-0 bottom-0 p-6 text-white">
                                                <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[#E8D9C0]">
                                                    {category.subtitle}
                                                </p>
                                                <h2 className="mt-1 font-serif text-2xl font-medium leading-snug">
                                                    {category.title}
                                                </h2>
                                            </div>
                                        </div>
                                        <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                                            <p className="text-xs leading-relaxed text-[#5F5850]">
                                                {category.caption}
                                            </p>
                                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#1A1816] group-hover:text-[#8B6E4B] transition-colors">
                                                Explore Range
                                                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                                            </span>
                                        </div>
                                    </article>
                                </Link>
                            ))}
                        </div>

                        <div className="mt-14 flex flex-wrap items-center justify-center gap-4">
                            <Link
                                href="/lookbook"
                                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#CFC3B2] bg-white px-7 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#1A1816] hover:bg-[#F4EFE8] transition-colors"
                            >
                                View Room Lookbook
                                <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                            <Link
                                href="/estimate"
                                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1A1816] px-7 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#FAF8F5] hover:bg-[#332E2A] transition-colors"
                            >
                                Calculate Home Estimate
                                <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                        </div>
                    </div>
                </section>
            </main>

            <PublicFooter siteContent={siteContent} />
        </div>
    );
}
