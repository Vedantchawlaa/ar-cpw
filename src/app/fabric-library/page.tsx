import { PublicHeader } from "@/components/layout/PublicHeader";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { FabricLibrary } from "@/components/fabrics/FabricLibrary";
import { getPublicSiteContent } from "@/lib/services/site-content-service";
import { CATALOGUE_FABRICS, groupFabricsByCollection } from "@/lib/fabric-catalogue";

export const metadata = {
    title: "Fabric Library | Chawla Parde Wala",
    description:
        "Browse our curtain fabric swatches: embroidered sheers, textured weaves and blackout fabrics, shade by shade.",
};

export default async function FabricLibraryPage({
    searchParams,
}: {
    searchParams: Promise<{ collection?: string; type?: string }>;
}) {
    const [siteContent, params] = await Promise.all([getPublicSiteContent(), searchParams]);
    const groups = groupFabricsByCollection(CATALOGUE_FABRICS);

    return (
        <div className="flex min-h-screen flex-col bg-[#FAF8F5] text-[#1A1816]">
            <PublicHeader headerTagline={siteContent.announcement.headerTagline} />
            <main className="flex-1">
                <FabricLibrary
                    groups={groups}
                    initialCollection={params.collection}
                    initialType={params.type}
                    whatsappNumber={siteContent.showroomSection.whatsappNumber}
                />
            </main>
            <PublicFooter siteContent={siteContent} />
        </div>
    );
}
