import type { NextAuthConfig } from "next-auth";

export const authConfig = {
    trustHost: true,
    pages: {
        signIn: "/login",
    },
    callbacks: {
        authorized({ auth, request: { nextUrl } }) {
            const isLoggedIn = !!auth?.user;
            const role = (auth?.user as any)?.role;

            const p = nextUrl.pathname;
            const under = (base: string) => p === base || p.startsWith(base + "/");
            const isOnAdminRoute =
                under("/dashboard") ||
                under("/sales") ||
                under("/staff") ||
                under("/attendance") ||
                under("/hr") ||
                under("/vendors") ||
                under("/stock") ||
                under("/transactions") ||
                under("/settings/users") ||
                under("/settings/website");
            const isOnProtectedRoute =
                isOnAdminRoute ||
                under("/leads") ||
                under("/measurements") ||
                under("/quotations") ||
                under("/reminders") ||
                under("/planner") ||
                under("/products") ||
                under("/orders") ||
                under("/processing-orders") ||
                under("/settings") ||
                under("/sales-funnel");

            if (isOnAdminRoute) {
                if (isLoggedIn && role === "admin") return true;
                // Redirect non-admins to a safe place
                if (isLoggedIn) return Response.redirect(new URL(role === "customer" ? "/shop" : "/leads", nextUrl));
                return false;
            }

            if (isOnProtectedRoute) {
                // Allow only staff/admin (never unauthenticated visitors or customers)
                if (isLoggedIn) {
                    if (role === "customer") return Response.redirect(new URL("/shop", nextUrl));
                    return true;
                }
                return false;
            }

            if (under("/my-orders")) {
                return isLoggedIn;
            }

            if (isLoggedIn && nextUrl.pathname === "/login") {
                const callbackUrl = nextUrl.searchParams.get("callbackUrl");
                if (callbackUrl && callbackUrl.startsWith("/") && !callbackUrl.startsWith("//") && callbackUrl !== "/login") {
                    return Response.redirect(new URL(callbackUrl, nextUrl));
                }
                return Response.redirect(new URL("/shop", nextUrl));
            }
            return true;
        },
        async jwt({ token, user }) {
            if (user) {
                token.id = user.id;
                token.role = (user as any).role;
                // console.log("JWT Callback - Set ID:", token.id);
            }
            return token;
        },
        async session({ session, token }) {
            if (session.user) {
                session.user.id = (token.id as string) || (token.sub as string);
                (session.user as any).role = token.role;
                // console.log("Session Callback - Set User ID:", session.user.id);
            }
            return session;
        },
    },
    providers: [], // Add providers with an empty array for now
} satisfies NextAuthConfig;
