import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        const attachment = await db.attachment.findUnique({
            where: { id },
        });

        if (!attachment) {
            return new NextResponse("File not found", { status: 404 });
        }

        const safeAscii = attachment.filename
            .replace(/[^\x20-\x7E]/g, "_")
            .replace(/["\\\r\n]/g, "_");
        const encodedUtf8 = encodeURIComponent(attachment.filename);

        // Return the binary data with correct headers
        return new NextResponse(new Uint8Array(attachment.data), {
            headers: {
                "Content-Type": attachment.mimeType || "application/octet-stream",
                "Content-Disposition": `inline; filename="${safeAscii}"; filename*=UTF-8''${encodedUtf8}`,
                "Cache-Control": "public, max-age=31536000, immutable",
            },
        });
    } catch (error) {
        console.error("Error serving file:", error);
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}
