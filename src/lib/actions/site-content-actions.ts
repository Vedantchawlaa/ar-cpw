"use server";

import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/staff-auth";
import type { SiteContent } from "@/lib/site-content";
import {
    getPublicSiteContent,
    resetSiteContentRecord,
    saveSiteContentRecord,
} from "@/lib/services/site-content-service";

function revalidatePublicSitePaths() {
    revalidatePath("/");
    revalidatePath("/collections");
    revalidatePath("/lookbook");
    revalidatePath("/atelier");
    revalidatePath("/estimate");
    revalidatePath("/contact");
    revalidatePath("/settings/website");
}

export async function saveSiteContentAction(input: SiteContent) {
    const session = await getAdminSession();
    if (!session?.user) {
        return { success: false as const, error: "Only administrators can update website content." };
    }

    try {
        const result = await saveSiteContentRecord(input, session.user.id);
        revalidatePublicSitePaths();
        return {
            success: true as const,
            content: result.content,
            updatedAt: result.updatedAt.toISOString(),
        };
    } catch (error) {
        console.error("Failed to save website content:", error);
        return { success: false as const, error: "Could not save website changes." };
    }
}

export async function resetSiteContentAction() {
    const session = await getAdminSession();
    if (!session?.user) {
        return { success: false as const, error: "Only administrators can reset website content." };
    }

    try {
        const result = await resetSiteContentRecord(session.user.id);
        revalidatePublicSitePaths();
        return {
            success: true as const,
            content: result.content,
            updatedAt: result.updatedAt.toISOString(),
        };
    } catch (error) {
        console.error("Failed to reset website content:", error);
        return { success: false as const, error: "Could not reset website content." };
    }
}

export async function getSiteContentAdminMetaAction() {
    const session = await getAdminSession();
    if (!session?.user) {
        return null;
    }
    return getPublicSiteContent();
}
