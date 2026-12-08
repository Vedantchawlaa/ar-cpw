import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { LookbookSpotlight } from "@/components/home/LookbookSpotlight";
import { getPublicSiteContent } from "@/lib/services/site-content-service";

export const metadata = {
    title: "Interactive Room Lookbook | Chawla Parde Wala",
    description:
        "Browse curated room-by-room drapery, sheer, blind, and upholstery pairings with color swatches from Chawla Parde Wala.",
};

export default async function LookbookPage() {
    const siteContent = await getPublicSiteContent();
    const { lookbookSection, showroomSection, announcement } = siteContent;

    return (
        <div className="flex min-h-screen flex-col bg-[#FAF8F5] text-[#1A1816]">
            <PublicHeader headerTagline={announcement.headerTagline} />

            <main className="flex-1">
                <LookbookSpotlight
                    section={lookbookSection}
                    whatsappNumber={showroomSection.whatsappNumber}
                />

                <section className="py-16 bg-white border-b border-[#E6DDD0]">
                    <div className="container mx-auto max-w-screen-2xl px-6 md:px-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                        <div className="space-y-1.5">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#8B6E4B]">
                                Tailored to Your Dimensions
                            </p>
                            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#1A1816]">
                                Ready to plan fabrics and tracks room by room?
                            </h2>
                        </div>
                        <div className="flex flex-wrap gap-3">
                            <Link
                                href="/collections"
                                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#CFC3B2] bg-[#FAF8F5] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#1A1816] hover:bg-[#F4EFE8]"
                            >
                                Explore Collections
                            </Link>
                            <Link
                                href="/estimate"
                                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1A1816] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#FAF8F5] hover:bg-[#332E2A]"
                            >
                                Instant BHK Estimate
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
