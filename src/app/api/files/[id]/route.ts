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

        const totalBytes = attachment.data.byteLength;
        const baseHeaders = {
            "Content-Type": attachment.mimeType || "application/octet-stream",
            "Content-Disposition": `inline; filename="${safeAscii}"; filename*=UTF-8''${encodedUtf8}`,
            "Accept-Ranges": "bytes",
            "Cache-Control": "public, max-age=31536000, immutable",
        };

        const rangeHeader = request.headers.get("range");
        if (rangeHeader && totalBytes > 0) {
            const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
            if (match) {
                const start = match[1] ? Number(match[1]) : 0;
                const requestedEnd = match[2] ? Number(match[2]) : totalBytes - 1;
                const end = Math.min(totalBytes - 1, requestedEnd);

                if (start >= 0 && start <= end && start < totalBytes) {
                    const chunk = new Uint8Array(attachment.data.subarray(start, end + 1));
                    return new NextResponse(chunk, {
                        status: 206,
                        headers: {
                            ...baseHeaders,
                            "Content-Range": `bytes ${start}-${end}/${totalBytes}`,
                            "Content-Length": String(chunk.byteLength),
                        },
                    });
                }
            }
        }

        return new NextResponse(new Uint8Array(attachment.data), {
            headers: {
                ...baseHeaders,
                "Content-Length": String(totalBytes),
            },
        });
    } catch (error) {
        console.error("Error serving file:", error);
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}
