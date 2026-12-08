import { NextResponse } from "next/server";
import { auth } from "@/auth";

/** Returns the session only for authenticated staff/admin accounts (`admin` or `user`). */
export async function getStaffSession() {
    const session = await auth();
    if (!session?.user) return null;
    const role = (session.user as { role?: string }).role;
    if (role !== "admin" && role !== "user") return null;
    return session;
}

/** Returns the session only for authenticated admin accounts (`role === "admin"`). */
export async function getAdminSession() {
    const session = await auth();
    if (!session?.user) return null;
    const role = (session.user as { role?: string }).role;
    if (role !== "admin") return null;
    return session;
}

/** Verifies an API request belongs to an authenticated staff/admin account. */
export async function requireStaffApiSession() {
    const session = await auth();
    if (!session?.user) {
        return {
            ok: false as const,
            response: NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 }),
        };
    }
    const role = (session.user as { role?: string }).role;
    if (role !== "admin" && role !== "user") {
        return {
            ok: false as const,
            response: NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 }),
        };
    }
    return { ok: true as const, session };
}
