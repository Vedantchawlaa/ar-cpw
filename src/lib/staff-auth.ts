import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { hasPermission, type PermissionScope } from "@/lib/rbac";
import { getUserAccessContext, type UserAccessContext } from "@/lib/services/rbac-service";

/** Returns the session only for authenticated staff/admin accounts (`admin` or `user`). */
export async function getStaffSession() {
    const session = await auth();
    if (!session?.user) return null;
    const role = (session.user as { role?: string }).role;
    if (role !== "admin" && role !== "user") return null;
    return session;
}

/** Resolves full database-backed multi-role RBAC context for the current staff user. */
export async function getStaffAccessContext(): Promise<UserAccessContext | null> {
    const session = await getStaffSession();
    if (!session?.user?.id) return null;
    const access = await getUserAccessContext(session.user.id);
    if (!access || (access.status !== "ACTIVE" && access.status !== "INVITED")) return null;
    return access;
}

/** Verifies staff session AND explicit RBAC permission at minimum scope. */
export async function requirePermissionSession(
    permissionKey: string,
    minimumScope: Exclude<PermissionScope, "NONE"> = "OWN",
): Promise<UserAccessContext | null> {
    const access = await getStaffAccessContext();
    if (!access) return null;
    if (!hasPermission(access, permissionKey, minimumScope)) return null;
    return access;
}

/** Returns the session only for authenticated admin accounts (`role === "admin"` or active SA role). */
export async function getAdminSession() {
    const session = await auth();
    if (!session?.user?.id) return null;
    const role = (session.user as { role?: string }).role;
    if (role === "admin") return session;
    const access = await getUserAccessContext(session.user.id);
    if (access?.isSuperAdmin) return session;
    return null;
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
