import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
    DEFAULT_SITE_CONTENT,
    normalizeSiteContent,
    type SiteContent,
} from "@/lib/site-content";

const SITE_CONTENT_ID = "default";

function getSiteContentDelegate() {
    return (prisma as unknown as { siteContent?: typeof prisma.siteContent }).siteContent;
}

/** Loads the public website CMS content, falling back safely to defaults. */
export async function getPublicSiteContent(): Promise<SiteContent> {
    try {
        const delegate = getSiteContentDelegate();
        if (delegate) {
            const record = await delegate.findUnique({
                where: { id: SITE_CONTENT_ID },
            });
            if (!record) return DEFAULT_SITE_CONTENT;
            return normalizeSiteContent(record.data);
        }

        // Seamless fallback when an existing dev server holds a pre-generate global PrismaClient.
        const rows = await prisma.$queryRaw<Array<{ data: unknown }>>`
            SELECT "data" FROM "public"."SiteContent" WHERE "id" = ${SITE_CONTENT_ID} LIMIT 1
        `;
        if (!rows.length) return DEFAULT_SITE_CONTENT;
        return normalizeSiteContent(rows[0].data);
    } catch (error) {
        console.error("Failed to fetch site content:", error);
        return DEFAULT_SITE_CONTENT;
    }
}

/** Saves normalized website content under the singleton `"default"` record. */
export async function saveSiteContentRecord(
    input: unknown,
    updatedById?: string,
): Promise<{ content: SiteContent; updatedAt: Date }> {
    const content = normalizeSiteContent(input);
    const delegate = getSiteContentDelegate();

    if (delegate) {
        const jsonPayload = JSON.parse(JSON.stringify(content)) as Prisma.InputJsonValue;
        const saved = await delegate.upsert({
            where: { id: SITE_CONTENT_ID },
            create: {
                id: SITE_CONTENT_ID,
                data: jsonPayload,
                updatedById: updatedById ?? null,
            },
            update: {
                data: jsonPayload,
                updatedById: updatedById ?? null,
            },
        });
        return { content, updatedAt: saved.updatedAt };
    }

    const serialized = JSON.stringify(content);
    const rows = await prisma.$queryRaw<Array<{ updatedAt: Date | string }>>`
        INSERT INTO "public"."SiteContent" ("id", "data", "updatedById", "updatedAt")
        VALUES (${SITE_CONTENT_ID}, ${serialized}::jsonb, ${updatedById ?? null}, NOW())
        ON CONFLICT ("id") DO UPDATE
          SET "data" = EXCLUDED."data",
              "updatedById" = EXCLUDED."updatedById",
              "updatedAt" = NOW()
        RETURNING "updatedAt"
    `;
    const rawDate = rows[0]?.updatedAt;
    return {
        content,
        updatedAt: rawDate instanceof Date ? rawDate : new Date(rawDate ?? Date.now()),
    };
}

/** Restores website content to `DEFAULT_SITE_CONTENT`. */
export async function resetSiteContentRecord(
    updatedById?: string,
): Promise<{ content: SiteContent; updatedAt: Date }> {
    return saveSiteContentRecord(DEFAULT_SITE_CONTENT, updatedById);
}
