import { NextRequest, NextResponse } from "next/server";
import { saveAttachment } from "@/lib/services/file-service";
import { requireStaffApiSession } from "@/lib/staff-auth";

export async function POST(request: NextRequest) {
    const authCheck = await requireStaffApiSession();
    if (!authCheck.ok) return authCheck.response;

    try {
        const data = await request.formData();
        const file: File | null = data.get("file") as unknown as File;

        if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) {
            return NextResponse.json({ success: false, error: "No valid file uploaded" }, { status: 400 });
        }

        // Save to database instead of filesystem
        const attachment = await saveAttachment(file);

        // Return URL to the serving API
        return NextResponse.json({
            success: true,
            url: attachment.url
        });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Unknown error";
        console.error("Error saving file to database:", error);
        return NextResponse.json({
            success: false,
            error: "Failed to save file",
            details: message
        }, { status: 500 });
    }
}
