import Link from "next/link";
import {
    ArrowRight,
    ClipboardCheck,
    MapPin,
    MessageCircle,
    Phone,
    Ruler,
    ShieldCheck,
    Smartphone,
    Sparkles,
} from "lucide-react";
import { auth } from "@/auth";
import { getAllShopProducts } from "@/lib/actions/shop-product-actions";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { HeroShowcaseCarousel } from "@/components/home/HeroShowcaseCarousel";
import { LookbookSpotlight } from "@/components/home/LookbookSpotlight";
import { InstantEstimateCalculator } from "@/components/estimate/InstantEstimateCalculator";
import { formatCurrency } from "@/lib/utils";

interface FeaturedShopProduct {
    id: string;
    name: string;
    rate: number;
    category: string;
    tag: string | null;
    images: string[];
}

const CURATED_CATEGORIES = [
    {
        title: "Curtains & Drapes",
        subtitle: "Velvet · Linen · Blackout",
        caption: "Ripple-fold, pinch-pleat, and thermal-lined drapes tailored to floor height.",
        image: "/home/hero-curtains.jpg",
        alt: "Tailored champagne linen ripple-fold curtains in a sunlit living room",
        href: "/shop?category=Curtains",
    },
    {
        title: "Organza & Sheers",
        subtitle: "Soft Voile · Light Filtering",
        caption: "Daylight-diffusing sheers that preserve outside views with gentle daytime privacy.",
        image: "/home/cat-sheer.jpg",
        alt: "Ivory organza sheer drapes layered beside deep mocha velvet curtains",
        href: "/shop?category=Curtains",
    },
    {
        title: "Architectural Blinds",
        subtitle: "Zebra · Roman · Motorized",
        caption: "Dual-shade duplex, honeycomb, and remote-operated blinds cut to exact recesses.",
        image: "/home/hero-blinds.jpg",
        alt: "Taupe dual-shade zebra and Roman blinds filtering sunlight in a bedroom",
        href: "/shop?category=Blinds",
    },
    {
        title: "Upholstery & Lounge",
        subtitle: "Boucle · Textured Weaves · Cushions",
        caption: "Coordinated sofa fabrics, textured weaves, and bespoke piping-finished cushions.",
        image: "/home/cat-upholstery.jpg",
        alt: "Warm oatmeal boucle sofa upholstery paired with sage velvet cushions",
        href: "/shop?category=Accessories",
    },
];

const BESPOKE_STEPS = [
    {
        step: "01",
        title: "On-Site Laser Measurement",
        description:
            "Our Panipat studio team visits your home with curated swatch books to measure every window, recess, and ceiling track span.",
        icon: Ruler,
    },
    {
        step: "02",
        title: "Fabric, Sheer & Track Curation",
        description:
            "Pair main drapes, sheers, blinds, and motorized jumbo silent tracks with instant transparent itemised estimates.",
        icon: Sparkles,
    },
    {
        step: "03",
        title: "Master Atelier Stitching",
        description:
            "Every panel is pattern-matched, buckram-headed, and steam-pleated by our craftsmen before workshop quality checks.",
        icon: ShieldCheck,
    },
    {
        step: "04",
        title: "Live Order Tracking & Fitting",
        description:
            "Link your Estimate ID in My Orders to see workshop readiness photos, fitting date, ETA, and clean final installation.",
        icon: ClipboardCheck,
    },
];

export default async function HomePage() {
    const [session, allShopProducts] = await Promise.all([
        auth(),
        getAllShopProducts(),
    ]);

    const role = (session?.user as { role?: string } | undefined)?.role;
    const isStaff = role === "admin" || role === "user";
    const staffHref = role === "admin" ? "/dashboard" : "/leads";
    const featuredProducts = (allShopProducts as FeaturedShopProduct[]).slice(0, 4);

    return (
        <div className="flex min-h-screen flex-col bg-[#FAF8F5] text-[#1A1816]">
            {/* Top Editorial Announcement Strip */}
            <div className="bg-[#1A1816] px-4 py-2 text-center text-[11px] font-medium tracking-[0.2em] uppercase text-[#E8D9C0]">
                <span>Chawla Parde Wala Studio · Since 1995</span>
                <span className="hidden sm:inline"> · Complimentary Home Measurement in Panipat &amp; NCR · </span>
                <Link
                    href="/my-orders"
                    className="ml-2 underline underline-offset-4 hover:text-white transition-colors"
                >
                    Track Estimate Order
                </Link>
            </div>

            <PublicHeader />

            <main className="flex-1">
                {/* 1. D'Decor-Inspired Full-Bleed Editorial Hero Carousel */}
                <HeroShowcaseCarousel />

                {/* 2. Signature Credentials Strip */}
                <section aria-label="Studio Highlights" className="border-b border-[#E6DDD0] bg-white">
                    <div className="container mx-auto grid max-w-screen-2xl grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#EDE5D8] px-4 md:grid-cols-4 md:px-6">
                        {[
                            { title: "Est. 1995 in Panipat", sub: "Three decades of window artistry" },
                            { title: "Curated Mill Fabrics", sub: "D'Decor, Pure Linen, Velvet & Sheers" },
                            { title: "Motorized Precision", sub: "Silent jumbo tracks & smart blinds" },
                            { title: "Live Progress Photos", sub: "Track every stage in My Orders" },
                        ].map((item) => (
                            <div key={item.title} className="px-4 py-5 text-center md:px-6">
                                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#1A1816]">
                                    {item.title}
                                </p>
                                <p className="mt-1 text-xs text-[#6B6257]">{item.sub}</p>
                            </div>
                        ))}
                    </div>
                </section>

                {/* 3. Curated Collections Portrait Grid */}
                <section id="collections" className="py-20 md:py-28">
                    <div className="container mx-auto max-w-screen-2xl px-6 md:px-10">
                        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between mb-14">
                            <div className="space-y-3 max-w-xl">
                                <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-[#8B6E4B]">
                                    Our Signature Worlds
                                </p>
                                <h2 className="font-serif text-4xl font-medium tracking-tight text-[#1A1816] sm:text-5xl">
                                    Curated <span className="italic font-normal text-[#6C5840]">Collections</span>
                                </h2>
                            </div>
                            <div className="flex flex-col items-start md:items-end gap-3">
                                <p className="max-w-md text-sm leading-relaxed text-[#5F5850] md:text-right">
                                    Fine textiles crafted to drape effortlessly, filter natural sunlight, and unite every room in calm architectural harmony.
                                </p>
                                <Link
                                    href="/shop"
                                    className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#1A1816] border-b border-[#1A1816] pb-1 hover:text-[#8B6E4B] hover:border-[#8B6E4B] transition-colors"
                                >
                                    View Complete Catalogue
                                    <ArrowRight className="h-3.5 w-3.5" />
                                </Link>
                            </div>
                        </div>

                        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                            {CURATED_CATEGORIES.map((category) => (
                                <Link
                                    key={category.title}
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
                                                <h3 className="mt-1 font-serif text-2xl font-medium leading-snug">
                                                    {category.title}
                                                </h3>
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
                    </div>
                </section>

                {/* 4. Interactive Room & Fabric Lookbook */}
                <LookbookSpotlight />

                {/* 5. Get Instant Estimate Calculator */}
                <section id="instant-estimate" className="py-20 md:py-28 bg-[#F4EFE8] border-y border-[#E6DDD0]">
                    <InstantEstimateCalculator embedded />
                </section>

                {/* 6. Bespoke Atelier Journey + Live Order Tracking */}
                <section id="craft" className="py-20 md:py-28 bg-white">
                    <div className="container mx-auto max-w-screen-2xl px-6 md:px-10">
                        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
                            <div className="lg:col-span-5 space-y-6">
                                <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-[#8B6E4B]">
                                    The Atelier Standard
                                </p>
                                <h2 className="font-serif text-4xl font-medium tracking-tight text-[#1A1816] sm:text-5xl leading-[1.08]">
                                    From Swatch Selection to{" "}
                                    <span className="italic font-normal text-[#6C5840]">Final Pleat</span>
                                </h2>
                                <p className="text-sm leading-relaxed text-[#5F5850]">
                                    Great curtains begin long before sewing. Our workshop calculates exact track deductions, wave fullness ratios, and blackout linings—then keeps you updated with real workshop photographs until installation is finished.
                                </p>

                                <div className="overflow-hidden rounded-2xl border border-[#E6DDD0] shadow-md">
                                    <img
                                        src="/home/craft-tailoring.jpg"
                                        alt="Chawla Parde Wala tailoring table with linen swatches, antique brass finials, and ruler"
                                        loading="lazy"
                                        className="aspect-[4/3] w-full object-cover"
                                    />
                                </div>

                                <div className="flex flex-wrap gap-3 pt-1">
                                    <Link
                                        href="/my-orders"
                                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1A1816] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#FAF8F5] transition-colors hover:bg-[#332E2A]"
                                    >
                                        Track Your Estimate
                                        <ArrowRight className="h-3.5 w-3.5" />
                                    </Link>
                                    <Link
                                        href="/ar"
                                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#CFC3B2] bg-[#FAF8F5] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#1A1816] transition-colors hover:bg-[#F4EFE8]"
                                    >
                                        <Smartphone className="h-3.5 w-3.5 text-[#8B6E4B]" />
                                        Try AR Visualizer
                                    </Link>
                                </div>
                            </div>

                            <div className="lg:col-span-7 grid gap-5 sm:grid-cols-2">
                                {BESPOKE_STEPS.map((item) => {
                                    const Icon = item.icon;
                                    return (
                                        <article
                                            key={item.step}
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
                                            <h3 className="font-serif text-2xl font-medium text-[#1A1816]">
                                                {item.title}
                                            </h3>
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

                {/* 6. Featured Boutique Catalogue (Live DB ShopProducts when populated) */}
                {featuredProducts.length > 0 && (
                    <section className="py-20 md:py-24 bg-[#FAF8F5] border-t border-[#E6DDD0]">
                        <div className="container mx-auto max-w-screen-2xl px-6 md:px-10">
                            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between mb-12">
                                <div className="space-y-2">
                                    <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-[#8B6E4B]">
                                        Ready to Order
                                    </p>
                                    <h2 className="font-serif text-3xl font-medium text-[#1A1816] sm:text-5xl">
                                        Boutique <span className="italic font-normal text-[#6C5840]">Highlights</span>
                                    </h2>
                                </div>
                                <Link
                                    href="/shop"
                                    className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#1A1816] border-b border-[#1A1816] pb-1 w-fit hover:text-[#8B6E4B] hover:border-[#8B6E4B] transition-colors"
                                >
                                    Browse All Boutique Items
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

                {/* 7. Private Consultation & Panipat Showroom Banner */}
                <section className="bg-[#1C1917] py-20 md:py-24 text-[#FAF8F5]">
                    <div className="container mx-auto max-w-screen-2xl px-6 md:px-10">
                        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
                            <div className="lg:col-span-7 space-y-5">
                                <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-[#E6D5B8]">
                                    Home Consultation &amp; Showroom
                                </p>
                                <h2 className="font-serif text-4xl font-medium leading-[1.06] sm:text-5xl">
                                    Invite Our Textile Specialists{" "}
                                    <span className="italic font-normal text-[#E8D9C0]">to Your Home</span>
                                </h2>
                                <p className="max-w-xl text-sm leading-relaxed text-stone-300">
                                    Whether furnishing a single bedroom or an entire residence, experience fabric texture against your natural lighting before placing an order—or walk into our Panipat showroom.
                                </p>
                                <div className="flex flex-wrap gap-3 pt-2">
                                    <a
                                        href="https://wa.me/917404618501?text=Hi, I would like to book a Home Consultation with Chawla Parde Wala."
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#E8D9C0] px-7 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#1A1816] transition-colors hover:bg-white"
                                    >
                                        <MessageCircle className="h-4 w-4" />
                                        WhatsApp Consultation
                                    </a>
                                    <a
                                        href="tel:+917404618501"
                                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/30 px-7 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-white transition-colors hover:bg-white/10"
                                    >
                                        <Phone className="h-4 w-4" />
                                        +91 74046-18501
                                    </a>
                                </div>
                            </div>

                            <div className="lg:col-span-5 rounded-2xl border border-white/15 bg-white/5 p-7 md:p-8 space-y-5 backdrop-blur-sm">
                                <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#E6D5B8]">
                                    Flagship Showroom
                                </p>
                                <div className="space-y-3">
                                    <h3 className="font-serif text-2xl font-medium text-white">
                                        Chawla Parde Wala
                                    </h3>
                                    <a
                                        href="https://maps.google.com/?q=Chawla+Parde+Wala"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-start gap-2.5 text-sm text-stone-300 hover:text-white transition-colors"
                                    >
                                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#E6D5B8]" />
                                        <span>
                                            Shop 103, 110 SD College Road, Panipat, Haryana 132103
                                        </span>
                                    </a>
                                    <p className="text-xs text-stone-400">
                                        Open Monday – Sunday · 10:00 AM to 8:30 PM
                                    </p>
                                </div>
                                <div className="border-t border-white/10 pt-4 flex flex-wrap gap-4 text-xs">
                                    <a
                                        href="https://maps.google.com/?q=Chawla+Parde+Wala"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="font-semibold uppercase tracking-widest text-[#E8D9C0] hover:text-white underline underline-offset-4"
                                    >
                                        Open in Google Maps
                                    </a>
                                    <Link
                                        href="/contact"
                                        className="font-semibold uppercase tracking-widest text-stone-300 hover:text-white underline underline-offset-4"
                                    >
                                        Send Inquiry
                                    </Link>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            </main>

            {/* Architectural Footer */}
            <footer className="border-t border-[#E6DDD0] bg-[#F4EFE8] text-[#4A453F]">
                <div className="container mx-auto max-w-screen-2xl px-6 py-14 md:px-10">
                    <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="space-y-3">
                            <Link href="/" className="inline-flex items-center gap-3">
                                <img src="/logo.png" alt="Chawla Parde Wala" className="h-9 w-auto" />
                                <div className="flex flex-col">
                                    <span className="font-bold text-sm tracking-tight leading-none text-[#1A1816]">CHAWLA</span>
                                    <span className="text-[10px] font-medium text-[#7A6F63] tracking-[0.22em]">PARDE WALA</span>
                                </div>
                            </Link>
                            <p className="text-xs leading-relaxed text-[#5F5850] max-w-xs">
                                Architectural drapes, sheers, motorized blinds, and bespoke upholstery tailored in Panipat since 1995.
                            </p>
                        </div>

                        <div className="space-y-3">
                            <h3 className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#1A1816]">
                                Collections
                            </h3>
                            <ul className="space-y-2 text-xs">
                                <li><Link href="/shop?category=Curtains" className="hover:text-[#1A1816] transition-colors">Curtains &amp; Sheers</Link></li>
                                <li><Link href="/shop?category=Blinds" className="hover:text-[#1A1816] transition-colors">Zebra &amp; Roller Blinds</Link></li>
                                <li><Link href="/shop?category=Accessories" className="hover:text-[#1A1816] transition-colors">Tracks &amp; Accessories</Link></li>
                                <li><Link href="/#lookbook" className="hover:text-[#1A1816] transition-colors">Room Lookbook</Link></li>
                            </ul>
                        </div>

                        <div className="space-y-3">
                            <h3 className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#1A1816]">
                                Client Services
                            </h3>
                            <ul className="space-y-2 text-xs">
                                <li><Link href="/estimate" className="hover:text-[#1A1816] transition-colors">Instant Estimate</Link></li>
                                <li><Link href="/my-orders" className="hover:text-[#1A1816] transition-colors">Track Your Order</Link></li>
                                <li><Link href="/ar" className="hover:text-[#1A1816] transition-colors">AR Curtain Visualizer</Link></li>
                                <li><Link href="/blog" className="hover:text-[#1A1816] transition-colors">Design Journal</Link></li>
                                <li><Link href="/contact" className="hover:text-[#1A1816] transition-colors">Contact Studio</Link></li>
                            </ul>
                        </div>

                        <div className="space-y-3">
                            <h3 className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#1A1816]">
                                Showroom
                            </h3>
                            <p className="text-xs leading-relaxed text-[#5F5850]">
                                Shop 103, 110 SD College Road, Panipat, Haryana 132103
                            </p>
                            <p className="text-xs font-medium text-[#1A1816]">+91 74046-18501</p>
                            <div className="pt-1">
                                {session?.user ? (
                                    isStaff ? (
                                        <Link href={staffHref} className="text-xs font-semibold text-[#8B6E4B] hover:text-[#1A1816] transition-colors">
                                            Switch to Staff Portal →
                                        </Link>
                                    ) : (
                                        <Link href="/my-orders" className="text-xs font-semibold text-[#8B6E4B] hover:text-[#1A1816] transition-colors">
                                            View My Orders →
                                        </Link>
                                    )
                                ) : (
                                    <Link href="/login" className="text-xs font-semibold text-[#8B6E4B] hover:text-[#1A1816] transition-colors">
                                        Client / Staff Login →
                                    </Link>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-[#DFD5C5] pt-6 text-[11px] text-[#7A6F63] sm:flex-row">
                        <span>© 2026 Chawla Parde Wala. All Rights Reserved.</span>
                        <div className="flex items-center gap-6">
                            <Link href="/terms" className="hover:text-[#1A1816] transition-colors">Terms</Link>
                            <Link href="/privacy" className="hover:text-[#1A1816] transition-colors">Privacy</Link>
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    );
}
