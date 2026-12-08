import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getAllShopProducts } from "@/lib/actions/shop-product-actions";
import { getPublicSiteContent } from "@/lib/services/site-content-service";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { HeroShowcaseCarousel } from "@/components/home/HeroShowcaseCarousel";
import { ReelsShowcaseSection } from "@/components/home/ReelsShowcaseSection";
import { PastWorkSection } from "@/components/home/PastWorkSection";
import { formatCurrency } from "@/lib/utils";

interface FeaturedShopProduct {
    id: string;
    name: string;
    rate: number;
    category: string;
    tag: string | null;
    images: string[];
}

export default async function HomePage() {
    const [allShopProducts, siteContent] = await Promise.all([
        getAllShopProducts(),
        getPublicSiteContent(),
    ]);

    const featuredProducts = (allShopProducts as FeaturedShopProduct[]).slice(0, 4);
    const {
        announcement,
        heroSlides,
        highlights,
        reelsSection,
        pastWorkSection,
        featuredSection,
    } = siteContent;

    return (
        <div className="flex min-h-screen flex-col bg-[#FAF8F5] text-[#1A1816]">
            {/* Top Editorial Announcement Strip */}
            {announcement.enabled && (
                <div className="bg-[#1A1816] px-4 py-2 text-center text-[11px] font-medium tracking-[0.2em] uppercase text-[#E8D9C0]">
                    <span>{announcement.badge}</span>
                    {announcement.text && (
                        <span className="hidden sm:inline"> · {announcement.text} · </span>
                    )}
                    {announcement.ctaLabel && (
                        <Link
                            href={announcement.ctaHref}
                            className="ml-2 underline underline-offset-4 hover:text-white transition-colors"
                        >
                            {announcement.ctaLabel}
                        </Link>
                    )}
                </div>
            )}

            <PublicHeader headerTagline={announcement.headerTagline} />

            <main className="flex-1">
                {/* 1. Full-Bleed Editorial Hero Carousel */}
                <HeroShowcaseCarousel slides={heroSlides} />

                {/* 2. Signature Highlights Strip */}
                <section aria-label="Highlights" className="border-b border-[#E6DDD0] bg-white">
                    <div className="container mx-auto grid max-w-screen-2xl grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#EDE5D8] px-4 md:grid-cols-4 md:px-6">
                        {highlights.map((item, idx) => (
                            <div key={`${item.title}-${idx}`} className="px-4 py-5 text-center md:px-6">
                                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#1A1816]">
                                    {item.title}
                                </p>
                                <p className="mt-1 text-xs text-[#6B6257]">{item.sub}</p>
                            </div>
                        ))}
                    </div>
                </section>

                {/* 3. Our Latest Instagram Reels */}
                <ReelsShowcaseSection section={reelsSection} />

                {/* 4. Completed Past Work */}
                <PastWorkSection section={pastWorkSection} />

                {/* 5. Featured Boutique Catalogue (Live DB ShopProducts when populated) */}
                {featuredProducts.length > 0 && (
                    <section className="py-20 md:py-24 bg-[#FAF8F5]">
                        <div className="container mx-auto max-w-screen-2xl px-6 md:px-10">
                            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between mb-12">
                                <div className="space-y-2">
                                    <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-[#8B6E4B]">
                                        {featuredSection.eyebrow}
                                    </p>
                                    <h2 className="font-serif text-3xl font-medium text-[#1A1816] sm:text-5xl">
                                        {featuredSection.heading}{" "}
                                        {featuredSection.italicAccent && (
                                            <span className="italic font-normal text-[#6C5840]">
                                                {featuredSection.italicAccent}
                                            </span>
                                        )}
                                    </h2>
                                </div>
                                <Link
                                    href={featuredSection.ctaHref}
                                    className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#1A1816] border-b border-[#1A1816] pb-1 w-fit hover:text-[#8B6E4B] hover:border-[#8B6E4B] transition-colors"
                                >
                                    {featuredSection.ctaLabel}
                                    <ArrowRight className="h-3.5 w-3.5" />
                                </Link>
                            </div>

                            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                                {featuredProducts.map((product) => {
                                    const img = product.images?.[0] || "/fabrics/linen_white.jpg";
                                    return (
                                        <Link
                                            key={product.id}
                                            href={`/shop/${product.id}`}
                                            className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1816]"
                                        >
                                            <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#E6DDD0] bg-white shadow-sm transition-shadow duration-300 group-hover:shadow-lg">
                                                <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#EDE5D8]">
                                                    <img
                                                        src={img}
                                                        alt={product.name}
                                                        loading="lazy"
                                                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                                                    />
                                                    {product.tag && (
                                                        <span className="absolute left-3 top-3 rounded-full bg-[#1A1816]/85 px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-[#FAF8F5]">
                                                            {product.tag}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex flex-1 flex-col justify-between gap-2 p-5">
                                                    <div>
                                                        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#8B6E4B]">
                                                            {product.category}
                                                        </p>
                                                        <h3 className="mt-1 font-serif text-xl font-medium text-[#1A1816]">
                                                            {product.name}
                                                        </h3>
                                                    </div>
                                                    <div className="flex items-center justify-between pt-2 border-t border-[#F1EAE0]">
                                                        <span className="text-sm font-semibold text-[#1A1816]">
                                                            ₹{formatCurrency(product.rate)}
                                                        </span>
                                                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-widest text-[#6B6257] group-hover:text-[#1A1816]">
                                                            View <ArrowRight className="h-3 w-3" />
                                                        </span>
                                                    </div>
                                                </div>
                                            </article>
                                        </Link>
                                    );
                                })}
                            </div>
                        </div>
                    </section>
                )}
            </main>

            <PublicFooter siteContent={siteContent} />
        </div>
    );
}
