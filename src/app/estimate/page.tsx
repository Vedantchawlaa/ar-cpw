import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { InstantEstimateCalculator } from "@/components/estimate/InstantEstimateCalculator";
import { getPublicSiteContent } from "@/lib/services/site-content-service";

export const metadata = {
    title: "BHK-Wise Instant Drapery & Blinds Estimate | Chawla Parde Wala",
    description:
        "Calculate an instant BHK-wise budget (1 RK, 1 BHK, 2 BHK, 3 BHK, 4 BHK, 5 BHK) for main curtains, sheer curtains, tracks, tailoring, and blinds at Chawla Parde Wala.",
};

export default async function InstantEstimatePage() {
    const siteContent = await getPublicSiteContent();
    return (
        <div className="flex min-h-screen flex-col bg-[#FAF8F5] text-[#1A1816]">
            <PublicHeader headerTagline={siteContent.announcement.headerTagline} />

            <main className="flex-1 py-12 md:py-20">
                <div className="container mx-auto max-w-screen-2xl px-6 md:px-10 mb-6">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#6B6257] hover:text-[#1A1816] transition-colors"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Back to Home
                    </Link>
                </div>

                <InstantEstimateCalculator />
            </main>
        </div>
    );
}
