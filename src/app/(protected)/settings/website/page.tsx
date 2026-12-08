import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/staff-auth";
import { getPublicSiteContent } from "@/lib/services/site-content-service";
import { WebsiteContentEditor } from "@/components/settings/WebsiteContentEditor";

export const dynamic = "force-dynamic";

export default async function AdminWebsiteContentPage() {
    const session = await getAdminSession();
    if (!session) {
        redirect("/leads");
    }

    const initialContent = await getPublicSiteContent();

    return <WebsiteContentEditor initialContent={initialContent} />;
}
