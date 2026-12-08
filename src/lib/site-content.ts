export interface SiteHeroSlide {
    id: string;
    eyebrow: string;
    headline: string;
    italicAccent: string;
    description: string;
    image: string;
    imageAlt: string;
    primaryCtaLabel: string;
    primaryCtaHref: string;
    secondaryCtaLabel: string;
    secondaryCtaHref: string;
    secondaryCtaExternal?: boolean;
}

export interface SiteHighlightItem {
    title: string;
    sub: string;
}

export interface SiteCollectionCard {
    id: string;
    title: string;
    subtitle: string;
    caption: string;
    image: string;
    alt: string;
    href: string;
}

export interface SiteLookbookPairing {
    label: string;
    value: string;
}

export interface SiteLookbookSwatch {
    name: string;
    hex: string;
}

export interface SiteLookbookRoom {
    id: string;
    tabLabel: string;
    room: string;
    title: string;
    subtitle: string;
    description: string;
    image: string;
    imageAlt: string;
    pairings: SiteLookbookPairing[];
    swatches: SiteLookbookSwatch[];
    shopHref: string;
}

export interface SiteAtelierStep {
    step: string;
    title: string;
    description: string;
}

export interface SiteAnnouncementContent {
    enabled: boolean;
    badge: string;
    text: string;
    ctaLabel: string;
    ctaHref: string;
    headerTagline: string;
}

export interface SiteCollectionsSectionContent {
    eyebrow: string;
    heading: string;
    italicAccent: string;
    description: string;
    ctaLabel: string;
    ctaHref: string;
    items: SiteCollectionCard[];
}

export interface SiteLookbookSectionContent {
    eyebrow: string;
    heading: string;
    italicAccent: string;
    rooms: SiteLookbookRoom[];
}

export interface SiteAtelierSectionContent {
    eyebrow: string;
    heading: string;
    italicAccent: string;
    description: string;
    image: string;
    imageAlt: string;
    ctaLabel: string;
    ctaHref: string;
    steps: SiteAtelierStep[];
}

export interface SiteFeaturedSectionContent {
    eyebrow: string;
    heading: string;
    italicAccent: string;
    ctaLabel: string;
    ctaHref: string;
}

export interface SiteShowroomSectionContent {
    eyebrow: string;
    heading: string;
    italicAccent: string;
    description: string;
    whatsappNumber: string;
    whatsappMessage: string;
    whatsappLabel: string;
    phoneDisplay: string;
    secondaryPhoneDisplay: string;
    showroomBadge: string;
    showroomName: string;
    address: string;
    hours: string;
    mapsUrl: string;
}

export interface SiteReelItem {
    id: string;
    title: string;
    caption: string;
    reelUrl: string;
    videoUrl?: string;
    thumbnail: string;
    thumbnailAlt: string;
}

export interface SiteReelsSectionContent {
    eyebrow: string;
    heading: string;
    italicAccent: string;
    instagramHandle: string;
    instagramUrl: string;
    items: SiteReelItem[];
}

export interface SitePastWorkItem {
    id: string;
    title: string;
    location: string;
    scope: string;
    caption: string;
    image: string;
    alt: string;
    postUrl?: string;
}

export interface SitePastWorkSectionContent {
    eyebrow: string;
    heading: string;
    italicAccent: string;
    description: string;
    items: SitePastWorkItem[];
}

export interface SiteFooterContent {
    tagline: string;
    copyright: string;
}

export interface SiteContent {
    announcement: SiteAnnouncementContent;
    heroSlides: SiteHeroSlide[];
    highlights: SiteHighlightItem[];
    collectionsSection: SiteCollectionsSectionContent;
    lookbookSection: SiteLookbookSectionContent;
    atelierSection: SiteAtelierSectionContent;
    featuredSection: SiteFeaturedSectionContent;
    reelsSection: SiteReelsSectionContent;
    pastWorkSection: SitePastWorkSectionContent;
    showroomSection: SiteShowroomSectionContent;
    footer: SiteFooterContent;
}

export const DEFAULT_SITE_CONTENT: SiteContent = {
    announcement: {
        enabled: true,
        badge: "Chawla Parde Wala · Since 1995",
        text: "On-Site Measurement in Panipat & NCR",
        ctaLabel: "Track Estimate Order",
        ctaHref: "/my-orders",
        headerTagline: "From Mill to your Home within 2 weeks",
    },
    heroSlides: [
        {
            id: "symphony-drapery",
            eyebrow: "Autumn · Winter 2026 Campaign",
            headline: "Drapes Shaped by",
            italicAccent: "Architectural Light.",
            description:
                "Hand-finished linen ripple-folds and sheer organza layers crafted in Panipat for serene, light-filled Indian homes.",
            image: "/home/hero-curtains.jpg",
            imageAlt: "Sunlit luxury living room with champagne linen ripple-fold curtains and ivory sheers",
            primaryCtaLabel: "Explore Curtains",
            primaryCtaHref: "/shop?category=Curtains",
            secondaryCtaLabel: "Book Site Measurement",
            secondaryCtaHref: "https://wa.me/917404618501?text=Hi, I would like to book a site measurement for curtains.",
            secondaryCtaExternal: true,
        },
        {
            id: "precision-blinds",
            eyebrow: "Smart Shade Collection",
            headline: "Precision Control,",
            italicAccent: "Whisper-Quiet Living.",
            description:
                "Motorized zebra, Roman, and blackout roller blinds tailored to exact millimetre tolerances and paired with smart home automation.",
            image: "/home/hero-blinds.jpg",
            imageAlt: "Modern master suite with warm taupe zebra and Roman window blinds filtering golden daylight",
            primaryCtaLabel: "Discover Blinds",
            primaryCtaHref: "/shop?category=Blinds",
            secondaryCtaLabel: "View Room Lookbook",
            secondaryCtaHref: "/lookbook",
            secondaryCtaExternal: false,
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
            primaryCtaLabel: "Track Your Order",
            primaryCtaHref: "/my-orders",
            secondaryCtaLabel: "Visit Showroom",
            secondaryCtaHref: "/contact",
            secondaryCtaExternal: false,
        },
    ],
    highlights: [
        { title: "Est. 1995 in Panipat", sub: "Three decades of window artistry" },
        { title: "Curated Mill Fabrics", sub: "D'Decor, Pure Linen, Velvet & Sheers" },
        { title: "Motorized Precision", sub: "Silent jumbo tracks & smart blinds" },
        { title: "Live Progress Photos", sub: "Track every stage in My Orders" },
    ],
    collectionsSection: {
        eyebrow: "Our Signature Worlds",
        heading: "Curated",
        italicAccent: "Collections",
        description:
            "Fine textiles crafted to drape effortlessly, filter natural sunlight, and unite every room in calm architectural harmony.",
        ctaLabel: "View Complete Catalogue",
        ctaHref: "/shop",
        items: [
            {
                id: "curtains-drapes",
                title: "Curtains & Drapes",
                subtitle: "Velvet · Linen · Blackout",
                caption: "Ripple-fold, pinch-pleat, and thermal-lined drapes tailored to floor height.",
                image: "/home/hero-curtains.jpg",
                alt: "Tailored champagne linen ripple-fold curtains in a sunlit living room",
                href: "/shop?category=Curtains",
            },
            {
                id: "organza-sheers",
                title: "Organza & Sheers",
                subtitle: "Soft Voile · Light Filtering",
                caption: "Daylight-diffusing sheers that preserve outside views with gentle daytime privacy.",
                image: "/home/cat-sheer.jpg",
                alt: "Ivory organza sheer drapes layered beside deep mocha velvet curtains",
                href: "/shop?category=Curtains",
            },
            {
                id: "architectural-blinds",
                title: "Architectural Blinds",
                subtitle: "Zebra · Roman · Motorized",
                caption: "Dual-shade duplex, honeycomb, and remote-operated blinds cut to exact recesses.",
                image: "/home/hero-blinds.jpg",
                alt: "Taupe dual-shade zebra and Roman blinds filtering sunlight in a bedroom",
                href: "/shop?category=Blinds",
            },
            {
                id: "upholstery-lounge",
                title: "Upholstery & Lounge",
                subtitle: "Boucle · Textured Weaves · Cushions",
                caption: "Coordinated sofa fabrics, textured weaves, and bespoke piping-finished cushions.",
                image: "/home/cat-upholstery.jpg",
                alt: "Warm oatmeal boucle sofa upholstery paired with sage velvet cushions",
                href: "/shop?category=Accessories",
            },
        ],
    },
    lookbookSection: {
        eyebrow: "Curated Room Pairings",
        heading: "The Interactive",
        italicAccent: "Lookbook",
        rooms: [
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
        ],
    },
    atelierSection: {
        eyebrow: "The Atelier Standard",
        heading: "From Swatch Selection to",
        italicAccent: "Final Pleat",
        description:
            "Great curtains begin long before sewing. Our workshop calculates exact track deductions, wave fullness ratios, and blackout linings—then keeps you updated with real workshop photographs until installation is finished.",
        image: "/home/craft-tailoring.jpg",
        imageAlt: "Chawla Parde Wala tailoring table with linen swatches, antique brass finials, and ruler",
        ctaLabel: "Track Your Estimate",
        ctaHref: "/my-orders",
        steps: [
            {
                step: "01",
                title: "On-Site Laser Measurement",
                description:
                    "Our Panipat team visits your home with curated swatch books to measure every window, recess, and ceiling track span.",
            },
            {
                step: "02",
                title: "Fabric, Sheer & Track Curation",
                description:
                    "Pair main drapes, sheers, blinds, and motorized jumbo silent tracks with instant transparent itemised estimates.",
            },
            {
                step: "03",
                title: "Master Atelier Stitching",
                description:
                    "Every panel is pattern-matched, buckram-headed, and steam-pleated by our craftsmen before workshop quality checks.",
            },
            {
                step: "04",
                title: "Live Order Tracking & Fitting",
                description:
                    "Link your Estimate ID in My Orders to see workshop readiness photos, fitting date, ETA, and clean final installation.",
            },
        ],
    },
    featuredSection: {
        eyebrow: "Ready to Order",
        heading: "Boutique",
        italicAccent: "Highlights",
        ctaLabel: "Browse All Boutique Items",
        ctaHref: "/shop",
    },
    reelsSection: {
        eyebrow: "On Instagram",
        heading: "Our Latest",
        italicAccent: "Reels",
        instagramHandle: "@chawlapardewala",
        instagramUrl: "https://www.instagram.com/chawlapardewala/reels/",
        items: [
            {
                id: "reel-ripple-drapes",
                title: "Ripple-Fold Linen Transformations",
                caption: "Floor-to-ceiling champagne drapes gliding on jumbo silent tracks.",
                reelUrl: "https://www.instagram.com/chawlapardewala/reels/",
                thumbnail: "/home/hero-curtains.jpg",
                thumbnailAlt: "Layered ripple-fold champagne linen curtains in sunlit living room",
            },
            {
                id: "reel-motorized-blinds",
                title: "Motorized Blinds in Action",
                caption: "One-tap daylight control for bedrooms and glazed terraces.",
                reelUrl: "https://www.instagram.com/chawlapardewala/reels/",
                thumbnail: "/home/hero-blinds.jpg",
                thumbnailAlt: "Motorized zebra and Roman window blinds installed in bedroom",
            },
            {
                id: "reel-sheer-layering",
                title: "Double-Layer Curtain & Sheer Flow",
                caption: "Daytime privacy with soft organza voile paired beside rich blackouts.",
                reelUrl: "https://www.instagram.com/chawlapardewala/reels/",
                thumbnail: "/home/cat-sheer.jpg",
                thumbnailAlt: "Double-layer ivory sheer paired beside deep velvet curtains",
            },
            {
                id: "reel-atelier-finish",
                title: "Inside the Panipat Workshop",
                caption: "Precision pleating, buckram heading, and final iron press before dispatch.",
                reelUrl: "https://www.instagram.com/chawlapardewala/reels/",
                thumbnail: "/home/craft-tailoring.jpg",
                thumbnailAlt: "Drapery workshop table with fabric swatches and brass hardware",
            },
        ],
    },
    pastWorkSection: {
        eyebrow: "Completed Installations",
        heading: "Recent",
        italicAccent: "Past Work",
        description:
            "Real residences fitted across Panipat, Karnal, Sonipat, and Delhi NCR with custom laser measurement, silent tracks, and tailored drapery.",
        items: [
            {
                id: "work-before-after",
                title: "Before & After Home Transformation",
                location: "Panipat Showcase",
                scope: "Before & After · @chawlapardewala",
                caption: "See how bare windows transform with tailored curtains, tracks, and finished pleating.",
                image: "/home/hero-curtains.jpg",
                alt: "Before and after curtain installation by Chawla Parde Wala",
                postUrl: "https://www.instagram.com/chawlapardewala/p/DfCQDanpb8Z/",
            },
            {
                id: "work-model-town",
                title: "Double-Height Living Room Drapery",
                location: "Model Town, Panipat",
                scope: "14 Curtains · Jumbo Silent Tracks",
                caption: "120-inch champagne linen drapes layered with ivory organza sheers across corner French windows.",
                image: "/home/hero-curtains.jpg",
                alt: "Completed double-height living room curtain installation in Model Town Panipat",
            },
            {
                id: "work-master-suite",
                title: "Smart Zebra & Roman Shade Suite",
                location: "Sector 11, Panipat",
                scope: "Motorized Blinds · App & Remote",
                caption: "Zero-gap window recess installation with whisper-quiet remote blinds for effortless sleep privacy.",
                image: "/home/hero-blinds.jpg",
                alt: "Completed motorized zebra blind installation in Panipat bedroom",
            },
            {
                id: "work-ncr-duplex",
                title: "Velvet Blackout & Sheer Pairing",
                location: "Delhi NCR Duplex",
                scope: "26 Panels · Pinch Pleat Tailoring",
                caption: "Custom 3-bedroom package blending espresso thermal drapes with breathable woven day sheers.",
                image: "/home/cat-sheer.jpg",
                alt: "Completed velvet and sheer layered bedroom installation in NCR duplex",
            },
        ],
    },
    showroomSection: {
        eyebrow: "Home Consultation & Showroom",
        heading: "Invite Our Textile Specialists",
        italicAccent: "to Your Home",
        description:
            "Whether furnishing a single bedroom or an entire residence, experience fabric texture against your natural lighting before placing an order—or walk into our Panipat showroom.",
        whatsappNumber: "917404618501",
        whatsappMessage: "Hi, I would like to book a Home Consultation with Chawla Parde Wala.",
        whatsappLabel: "WhatsApp Consultation",
        phoneDisplay: "+91 74046-18501",
        secondaryPhoneDisplay: "+91 98120-18501",
        showroomBadge: "Flagship Showroom",
        showroomName: "Chawla Parde Wala",
        address: "Shop 103, 110 SD College Road, Panipat, Haryana 132103",
        hours: "Open Monday – Sunday · 10:00 AM to 8:30 PM",
        mapsUrl: "https://maps.google.com/?q=Chawla+Parde+Wala",
    },
    footer: {
        tagline:
            "Architectural drapes, sheers, motorized blinds, and bespoke upholstery tailored in Panipat since 1995.",
        copyright: "© 2026 Chawla Parde Wala. All Rights Reserved.",
    },
};

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown, fallback: string): string {
    if (typeof value !== "string") return fallback;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : fallback;
}

function asString(value: unknown, fallback: string): string {
    if (typeof value !== "string") return fallback;
    return value.trim();
}

export function sanitizeSiteUrl(value: unknown, fallback: string): string {
    if (typeof value !== "string") return fallback;
    const trimmed = value.trim();
    if (!trimmed) return fallback;
    if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
        return trimmed;
    }
    const lower = trimmed.toLowerCase();
    if (
        lower.startsWith("https://") ||
        lower.startsWith("http://") ||
        lower.startsWith("tel:") ||
        lower.startsWith("mailto:")
    ) {
        return trimmed;
    }
    return fallback;
}

export function sanitizeImageUrl(value: unknown, fallback: string): string {
    if (typeof value !== "string") return fallback;
    const trimmed = value.trim();
    if (!trimmed) return fallback;
    if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
        return trimmed;
    }
    const lower = trimmed.toLowerCase();
    if (lower.startsWith("https://") || lower.startsWith("http://")) {
        return trimmed;
    }
    return fallback;
}

export function sanitizeHexColor(value: unknown, fallback = "#CBB89D"): string {
    if (typeof value !== "string") return fallback;
    const trimmed = value.trim();
    return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed) ? trimmed : fallback;
}

export function normalizePhoneDigits(value: unknown, fallback = "917404618501"): string {
    if (typeof value !== "string") return fallback;
    const digits = value.replace(/\D+/g, "");
    return digits.length >= 7 ? digits : fallback;
}

export function buildPhoneHref(phoneDisplay: string): string {
    const cleaned = phoneDisplay.trim().replace(/[^+\d]/g, "");
    return cleaned ? `tel:${cleaned}` : "tel:+917404618501";
}

export function buildWhatsAppHref(whatsappNumber: string, message: string): string {
    const digits = normalizePhoneDigits(whatsappNumber);
    const encoded = encodeURIComponent(message.trim() || DEFAULT_SITE_CONTENT.showroomSection.whatsappMessage);
    return `https://wa.me/${digits}?text=${encoded}`;
}

/** Extracts an embeddable Instagram Reel/Post iframe URL when given a specific /reel/ or /p/ URL. */
export function parseInstagramEmbedUrl(url: string): string | null {
    if (typeof url !== "string") return null;
    const match = url.trim().match(/^https?:\/\/(?:www\.)?instagram\.com\/(?:[^/]+\/)?(reel|reels|p)\/([A-Za-z0-9_-]+)/i);
    if (!match) return null;
    const kind = match[1].toLowerCase() === "p" ? "p" : "reel";
    return `https://www.instagram.com/${kind}/${match[2]}/embed/`;
}

function normalizeHeroSlides(raw: unknown): SiteHeroSlide[] {
    if (!Array.isArray(raw) || raw.length === 0) {
        return DEFAULT_SITE_CONTENT.heroSlides.map((s) => ({ ...s }));
    }
    const slides = raw
        .filter(isRecord)
        .map((item, idx): SiteHeroSlide => {
            const def = DEFAULT_SITE_CONTENT.heroSlides[idx] ?? DEFAULT_SITE_CONTENT.heroSlides[0];
            const secondaryHref = sanitizeSiteUrl(item.secondaryCtaHref, def.secondaryCtaHref);
            const isExternal =
                typeof item.secondaryCtaExternal === "boolean"
                    ? item.secondaryCtaExternal
                    : /^https?:\/\//i.test(secondaryHref);
            return {
                id: asNonEmptyString(item.id, `slide-${idx + 1}`),
                eyebrow: asNonEmptyString(item.eyebrow, def.eyebrow),
                headline: asNonEmptyString(item.headline, def.headline),
                italicAccent: asString(item.italicAccent, def.italicAccent),
                description: asNonEmptyString(item.description, def.description),
                image: sanitizeImageUrl(item.image, def.image),
                imageAlt: asNonEmptyString(item.imageAlt, def.imageAlt),
                primaryCtaLabel: asNonEmptyString(item.primaryCtaLabel, def.primaryCtaLabel),
                primaryCtaHref: sanitizeSiteUrl(item.primaryCtaHref, def.primaryCtaHref),
                secondaryCtaLabel: asNonEmptyString(item.secondaryCtaLabel, def.secondaryCtaLabel),
                secondaryCtaHref: secondaryHref,
                secondaryCtaExternal: isExternal,
            };
        });
    return slides.length > 0 ? slides : DEFAULT_SITE_CONTENT.heroSlides.map((s) => ({ ...s }));
}

function normalizeHighlights(raw: unknown): SiteHighlightItem[] {
    if (!Array.isArray(raw) || raw.length === 0) {
        return DEFAULT_SITE_CONTENT.highlights.map((h) => ({ ...h }));
    }
    const items = raw
        .filter(isRecord)
        .map((item, idx): SiteHighlightItem => {
            const def = DEFAULT_SITE_CONTENT.highlights[idx] ?? DEFAULT_SITE_CONTENT.highlights[0];
            return {
                title: asNonEmptyString(item.title, def.title),
                sub: asNonEmptyString(item.sub, def.sub),
            };
        });
    return items.length > 0 ? items : DEFAULT_SITE_CONTENT.highlights.map((h) => ({ ...h }));
}

function normalizeCollections(raw: unknown): SiteCollectionsSectionContent {
    const def = DEFAULT_SITE_CONTENT.collectionsSection;
    if (!isRecord(raw)) {
        return { ...def, items: def.items.map((c) => ({ ...c })) };
    }
    const rawItems = Array.isArray(raw.items) && raw.items.length > 0 ? raw.items : def.items;
    const items = rawItems
        .filter(isRecord)
        .map((item, idx): SiteCollectionCard => {
            const d = def.items[idx] ?? def.items[0];
            return {
                id: asNonEmptyString(item.id, `collection-${idx + 1}`),
                title: asNonEmptyString(item.title, d.title),
                subtitle: asNonEmptyString(item.subtitle, d.subtitle),
                caption: asNonEmptyString(item.caption, d.caption),
                image: sanitizeImageUrl(item.image, d.image),
                alt: asNonEmptyString(item.alt, d.alt),
                href: sanitizeSiteUrl(item.href, d.href),
            };
        });
    return {
        eyebrow: asNonEmptyString(raw.eyebrow, def.eyebrow),
        heading: asNonEmptyString(raw.heading, def.heading),
        italicAccent: asString(raw.italicAccent, def.italicAccent),
        description: asNonEmptyString(raw.description, def.description),
        ctaLabel: asNonEmptyString(raw.ctaLabel, def.ctaLabel),
        ctaHref: sanitizeSiteUrl(raw.ctaHref, def.ctaHref),
        items: items.length > 0 ? items : def.items.map((c) => ({ ...c })),
    };
}

function normalizeLookbook(raw: unknown): SiteLookbookSectionContent {
    const def = DEFAULT_SITE_CONTENT.lookbookSection;
    if (!isRecord(raw)) {
        return {
            ...def,
            rooms: def.rooms.map((r) => ({
                ...r,
                pairings: r.pairings.map((p) => ({ ...p })),
                swatches: r.swatches.map((s) => ({ ...s })),
            })),
        };
    }
    const rawRooms = Array.isArray(raw.rooms) && raw.rooms.length > 0 ? raw.rooms : def.rooms;
    const rooms = rawRooms
        .filter(isRecord)
        .map((room, idx): SiteLookbookRoom => {
            const d = def.rooms[idx] ?? def.rooms[0];
            const pairings = Array.isArray(room.pairings)
                ? room.pairings
                    .filter(isRecord)
                    .map((p, pIdx) => ({
                        label: asNonEmptyString(p.label, d.pairings[pIdx]?.label ?? "Detail"),
                        value: asNonEmptyString(p.value, d.pairings[pIdx]?.value ?? ""),
                    }))
                    .filter((p) => p.value.length > 0)
                : d.pairings.map((p) => ({ ...p }));
            const swatches = Array.isArray(room.swatches)
                ? room.swatches
                    .filter(isRecord)
                    .map((s, sIdx) => ({
                        name: asNonEmptyString(s.name, d.swatches[sIdx]?.name ?? "Tone"),
                        hex: sanitizeHexColor(s.hex, d.swatches[sIdx]?.hex ?? "#CBB89D"),
                    }))
                : d.swatches.map((s) => ({ ...s }));
            return {
                id: asNonEmptyString(room.id, `room-${idx + 1}`),
                tabLabel: asNonEmptyString(room.tabLabel, d.tabLabel),
                room: asNonEmptyString(room.room, d.room),
                title: asNonEmptyString(room.title, d.title),
                subtitle: asNonEmptyString(room.subtitle, d.subtitle),
                description: asNonEmptyString(room.description, d.description),
                image: sanitizeImageUrl(room.image, d.image),
                imageAlt: asNonEmptyString(room.imageAlt, d.imageAlt),
                pairings: pairings.length > 0 ? pairings : d.pairings.map((p) => ({ ...p })),
                swatches: swatches.length > 0 ? swatches : d.swatches.map((s) => ({ ...s })),
                shopHref: sanitizeSiteUrl(room.shopHref, d.shopHref),
            };
        });
    return {
        eyebrow: asNonEmptyString(raw.eyebrow, def.eyebrow),
        heading: asNonEmptyString(raw.heading, def.heading),
        italicAccent: asString(raw.italicAccent, def.italicAccent),
        rooms: rooms.length > 0 ? rooms : def.rooms,
    };
}

function normalizeAtelier(raw: unknown): SiteAtelierSectionContent {
    const def = DEFAULT_SITE_CONTENT.atelierSection;
    if (!isRecord(raw)) {
        return { ...def, steps: def.steps.map((s) => ({ ...s })) };
    }
    const rawSteps = Array.isArray(raw.steps) && raw.steps.length > 0 ? raw.steps : def.steps;
    const steps = rawSteps
        .filter(isRecord)
        .map((s, idx): SiteAtelierStep => {
            const d = def.steps[idx] ?? def.steps[0];
            return {
                step: asNonEmptyString(s.step, String(idx + 1).padStart(2, "0")),
                title: asNonEmptyString(s.title, d.title),
                description: asNonEmptyString(s.description, d.description),
            };
        });
    return {
        eyebrow: asNonEmptyString(raw.eyebrow, def.eyebrow),
        heading: asNonEmptyString(raw.heading, def.heading),
        italicAccent: asString(raw.italicAccent, def.italicAccent),
        description: asNonEmptyString(raw.description, def.description),
        image: sanitizeImageUrl(raw.image, def.image),
        imageAlt: asNonEmptyString(raw.imageAlt, def.imageAlt),
        ctaLabel: asNonEmptyString(raw.ctaLabel, def.ctaLabel),
        ctaHref: sanitizeSiteUrl(raw.ctaHref, def.ctaHref),
        steps: steps.length > 0 ? steps : def.steps.map((s) => ({ ...s })),
    };
}

function normalizeReels(raw: unknown): SiteReelsSectionContent {
    const def = DEFAULT_SITE_CONTENT.reelsSection;
    if (!isRecord(raw)) {
        return { ...def, items: def.items.map((r) => ({ ...r })) };
    }
    const rawItems = Array.isArray(raw.items) && raw.items.length > 0 ? raw.items : def.items;
    const items = rawItems
        .filter(isRecord)
        .map((item, idx): SiteReelItem => {
            const d = def.items[idx] ?? def.items[0];
            const rawVideo = typeof item.videoUrl === "string" ? item.videoUrl.trim() : "";
            const videoUrl = rawVideo ? sanitizeImageUrl(rawVideo, "") : "";
            return {
                id: asNonEmptyString(item.id, `reel-${idx + 1}`),
                title: asNonEmptyString(item.title, d.title),
                caption: asNonEmptyString(item.caption, d.caption),
                reelUrl: sanitizeSiteUrl(item.reelUrl, def.instagramUrl),
                ...(videoUrl ? { videoUrl } : {}),
                thumbnail: sanitizeImageUrl(item.thumbnail, d.thumbnail),
                thumbnailAlt: asNonEmptyString(item.thumbnailAlt, d.thumbnailAlt),
            };
        });
    return {
        eyebrow: asNonEmptyString(raw.eyebrow, def.eyebrow),
        heading: asNonEmptyString(raw.heading, def.heading),
        italicAccent: asString(raw.italicAccent, def.italicAccent),
        instagramHandle: asNonEmptyString(raw.instagramHandle, def.instagramHandle),
        instagramUrl: sanitizeSiteUrl(raw.instagramUrl, def.instagramUrl),
        items: items.length > 0 ? items : def.items.map((r) => ({ ...r })),
    };
}

function normalizePastWork(raw: unknown): SitePastWorkSectionContent {
    const def = DEFAULT_SITE_CONTENT.pastWorkSection;
    if (!isRecord(raw)) {
        return { ...def, items: def.items.map((p) => ({ ...p })) };
    }
    const rawItems = Array.isArray(raw.items) && raw.items.length > 0 ? raw.items : def.items;
    const items = rawItems
        .filter(isRecord)
        .map((item, idx): SitePastWorkItem => {
            const d = def.items[idx] ?? def.items[0];
            const rawPostUrl = typeof item.postUrl === "string" ? item.postUrl.trim() : undefined;
            const postUrl =
                rawPostUrl !== undefined
                    ? rawPostUrl
                        ? sanitizeSiteUrl(rawPostUrl, "")
                        : ""
                    : d.postUrl ?? "";
            return {
                id: asNonEmptyString(item.id, `work-${idx + 1}`),
                title: asNonEmptyString(item.title, d.title),
                location: asNonEmptyString(item.location, d.location),
                scope: asNonEmptyString(item.scope, d.scope),
                caption: asNonEmptyString(item.caption, d.caption),
                image: sanitizeImageUrl(item.image, d.image),
                alt: asNonEmptyString(item.alt, d.alt),
                ...(postUrl ? { postUrl } : {}),
            };
        });
    return {
        eyebrow: asNonEmptyString(raw.eyebrow, def.eyebrow),
        heading: asNonEmptyString(raw.heading, def.heading),
        italicAccent: asString(raw.italicAccent, def.italicAccent),
        description: asNonEmptyString(raw.description, def.description),
        items: items.length > 0 ? items : def.items.map((p) => ({ ...p })),
    };
}

export function normalizeSiteContent(raw: unknown): SiteContent {
    const root = isRecord(raw) ? raw : {};
    const rawAnnouncement = isRecord(root.announcement) ? root.announcement : {};
    const defAnn = DEFAULT_SITE_CONTENT.announcement;
    const rawFeatured = isRecord(root.featuredSection) ? root.featuredSection : {};
    const defFeat = DEFAULT_SITE_CONTENT.featuredSection;
    const rawShowroom = isRecord(root.showroomSection) ? root.showroomSection : {};
    const defShow = DEFAULT_SITE_CONTENT.showroomSection;
    const rawFooter = isRecord(root.footer) ? root.footer : {};
    const defFoot = DEFAULT_SITE_CONTENT.footer;

    return {
        announcement: {
            enabled: typeof rawAnnouncement.enabled === "boolean" ? rawAnnouncement.enabled : defAnn.enabled,
            badge: asNonEmptyString(rawAnnouncement.badge, defAnn.badge),
            text: asNonEmptyString(rawAnnouncement.text, defAnn.text),
            ctaLabel: asString(rawAnnouncement.ctaLabel, defAnn.ctaLabel),
            ctaHref: sanitizeSiteUrl(rawAnnouncement.ctaHref, defAnn.ctaHref),
            headerTagline: asString(rawAnnouncement.headerTagline, defAnn.headerTagline),
        },
        heroSlides: normalizeHeroSlides(root.heroSlides),
        highlights: normalizeHighlights(root.highlights),
        collectionsSection: normalizeCollections(root.collectionsSection),
        lookbookSection: normalizeLookbook(root.lookbookSection),
        atelierSection: normalizeAtelier(root.atelierSection),
        featuredSection: {
            eyebrow: asNonEmptyString(rawFeatured.eyebrow, defFeat.eyebrow),
            heading: asNonEmptyString(rawFeatured.heading, defFeat.heading),
            italicAccent: asString(rawFeatured.italicAccent, defFeat.italicAccent),
            ctaLabel: asNonEmptyString(rawFeatured.ctaLabel, defFeat.ctaLabel),
            ctaHref: sanitizeSiteUrl(rawFeatured.ctaHref, defFeat.ctaHref),
        },
        reelsSection: normalizeReels(root.reelsSection),
        pastWorkSection: normalizePastWork(root.pastWorkSection),
        showroomSection: {
            eyebrow: asNonEmptyString(rawShowroom.eyebrow, defShow.eyebrow),
            heading: asNonEmptyString(rawShowroom.heading, defShow.heading),
            italicAccent: asString(rawShowroom.italicAccent, defShow.italicAccent),
            description: asNonEmptyString(rawShowroom.description, defShow.description),
            whatsappNumber: normalizePhoneDigits(rawShowroom.whatsappNumber, defShow.whatsappNumber),
            whatsappMessage: asNonEmptyString(rawShowroom.whatsappMessage, defShow.whatsappMessage),
            whatsappLabel: asNonEmptyString(rawShowroom.whatsappLabel, defShow.whatsappLabel),
            phoneDisplay: asNonEmptyString(rawShowroom.phoneDisplay, defShow.phoneDisplay),
            secondaryPhoneDisplay: asString(rawShowroom.secondaryPhoneDisplay, defShow.secondaryPhoneDisplay),
            showroomBadge: asNonEmptyString(rawShowroom.showroomBadge, defShow.showroomBadge),
            showroomName: asNonEmptyString(rawShowroom.showroomName, defShow.showroomName),
            address: asNonEmptyString(rawShowroom.address, defShow.address),
            hours: asNonEmptyString(rawShowroom.hours, defShow.hours),
            mapsUrl: sanitizeSiteUrl(rawShowroom.mapsUrl, defShow.mapsUrl),
        },
        footer: {
            tagline: asNonEmptyString(rawFooter.tagline, defFoot.tagline),
            copyright: asNonEmptyString(rawFooter.copyright, defFoot.copyright),
        },
    };
}
