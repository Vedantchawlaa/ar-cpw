import Link from "next/link";
import { MapPin, MessageCircle, Phone } from "lucide-react";
import { auth } from "@/auth";
import { getPublicSiteContent } from "@/lib/services/site-content-service";
import { buildPhoneHref, buildWhatsAppHref, type SiteContent } from "@/lib/site-content";

interface PublicFooterProps {
    siteContent?: SiteContent;
    includeConsultation?: boolean;
}

export async function PublicFooter({
    siteContent: propSiteContent,
    includeConsultation = true,
}: PublicFooterProps) {
    const [session, siteContent] = await Promise.all([
        auth(),
        propSiteContent ? Promise.resolve(propSiteContent) : getPublicSiteContent(),
    ]);

    const role = (session?.user as { role?: string } | undefined)?.role;
    const isStaff = role === "admin" || role === "user";
    const staffHref = role === "admin" ? "/dashboard" : "/leads";

    const { showroomSection, footer } = siteContent;
    const whatsappHref = buildWhatsAppHref(showroomSection.whatsappNumber, showroomSection.whatsappMessage);
    const phoneHref = buildPhoneHref(showroomSection.phoneDisplay);

    return (
        <>
            {includeConsultation && (
                <section className="bg-[#1C1917] py-20 md:py-24 text-[#FAF8F5]">
                    <div className="container mx-auto max-w-screen-2xl px-6 md:px-10">
                        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
                            <div className="lg:col-span-7 space-y-5">
                                <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-[#E6D5B8]">
                                    {showroomSection.eyebrow}
                                </p>
                                <h2 className="font-serif text-4xl font-medium leading-[1.06] sm:text-5xl">
                                    {showroomSection.heading}{" "}
                                    {showroomSection.italicAccent && (
                                        <span className="italic font-normal text-[#E8D9C0]">
                                            {showroomSection.italicAccent}
                                        </span>
                                    )}
                                </h2>
                                <p className="max-w-xl text-sm leading-relaxed text-stone-300">
                                    {showroomSection.description}
                                </p>
                                <div className="flex flex-wrap gap-3 pt-2">
                                    <a
                                        href={whatsappHref}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#E8D9C0] px-7 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#1A1816] transition-colors hover:bg-white"
                                    >
                                        <MessageCircle className="h-4 w-4" />
                                        {showroomSection.whatsappLabel}
                                    </a>
                                    <a
                                        href={phoneHref}
                                        className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/30 px-7 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-white transition-colors hover:bg-white/10"
                                    >
                                        <Phone className="h-4 w-4" />
                                        {showroomSection.phoneDisplay}
                                    </a>
                                </div>
                            </div>

                            <div className="lg:col-span-5 rounded-2xl border border-white/15 bg-white/5 p-7 md:p-8 space-y-5 backdrop-blur-sm">
                                <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#E6D5B8]">
                                    {showroomSection.showroomBadge}
                                </p>
                                <div className="space-y-3">
                                    <h3 className="font-serif text-2xl font-medium text-white">
                                        {showroomSection.showroomName}
                                    </h3>
                                    <a
                                        href={showroomSection.mapsUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-start gap-2.5 text-sm text-stone-300 hover:text-white transition-colors"
                                    >
                                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#E6D5B8]" />
                                        <span>{showroomSection.address}</span>
                                    </a>
                                    <p className="text-xs text-stone-400">{showroomSection.hours}</p>
                                </div>
                                <div className="border-t border-white/10 pt-4 flex flex-wrap gap-4 text-xs">
                                    <a
                                        href={showroomSection.mapsUrl}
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
            )}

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
                                {footer.tagline}
                            </p>
                        </div>

                        <div className="space-y-3">
                            <h3 className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#1A1816]">
                                Explore
                            </h3>
                            <ul className="space-y-2 text-xs">
                                <li><Link href="/collections" className="hover:text-[#1A1816] transition-colors">Collections</Link></li>
                                <li><Link href="/fabric-library" className="hover:text-[#1A1816] transition-colors">Fabric Library</Link></li>
                                <li><Link href="/lookbook" className="hover:text-[#1A1816] transition-colors">Room Lookbook</Link></li>
                                <li><Link href="/atelier" className="hover:text-[#1A1816] transition-colors">Atelier Craft</Link></li>
                                <li><Link href="/shop" className="hover:text-[#1A1816] transition-colors">Boutique Shop</Link></li>
                            </ul>
                        </div>

                        <div className="space-y-3">
                            <h3 className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#1A1816]">
                                Client Services
                            </h3>
                            <ul className="space-y-2 text-xs">
                                <li><Link href="/estimate" className="hover:text-[#1A1816] transition-colors">Instant Estimate</Link></li>
                                <li><Link href="/my-orders" className="hover:text-[#1A1816] transition-colors">Track Your Order</Link></li>
                                <li><Link href="/blog" className="hover:text-[#1A1816] transition-colors">Design Journal</Link></li>
                                <li><Link href="/contact" className="hover:text-[#1A1816] transition-colors">Contact Us</Link></li>
                            </ul>
                        </div>

                        <div className="space-y-3">
                            <h3 className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#1A1816]">
                                Showroom
                            </h3>
                            <p className="text-xs leading-relaxed text-[#5F5850]">
                                {showroomSection.address}
                            </p>
                            <p className="text-xs font-medium text-[#1A1816]">{showroomSection.phoneDisplay}</p>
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
                        <span>{footer.copyright}</span>
                        <div className="flex items-center gap-6">
                            <Link href="/terms" className="hover:text-[#1A1816] transition-colors">Terms</Link>
                            <Link href="/privacy" className="hover:text-[#1A1816] transition-colors">Privacy</Link>
                        </div>
                    </div>
                </div>
            </footer>
        </>
    );
}
