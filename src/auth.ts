import "dotenv/config";
import NextAuth from "next-auth";
import { authConfig } from "./auth.config";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import db from "@/lib/db";
import bcrypt from "bcrypt";
import { writeAuditLog } from "@/lib/services/rbac-service";

async function logAuthServer(message: string) {
    console.log(`[Auth Server Debug] ${message}`);
}

async function getUser(email: string): Promise<any> {
    try {
        await logAuthServer(`getUser called for email: ${email}`);
        const user = await db.user.findUnique({
            where: { email },
        });
        await logAuthServer(`DB query finished for ${email}. User found? ${!!user}`);
        return user;
    } catch (error: any) {
        await logAuthServer(`getUser error for ${email}: ${error.message}`);
        console.error("Failed to fetch user:", error);
        throw new Error("Failed to fetch user.");
    }
}

export const { auth, signIn, signOut, handlers } = NextAuth({
    ...authConfig,
    providers: [
        Credentials({
            async authorize(credentials) {
                await logAuthServer(`Authorize called for: ${credentials?.email}`);
                const parsedCredentials = z
                    .object({ email: z.string().email(), password: z.string().min(6) })
                    .safeParse(credentials);

                if (parsedCredentials.success) {
                    const { email, password } = parsedCredentials.data;
                    await logAuthServer(`Credentials parsed successfully for ${email}`);
                    const user = await getUser(email);
                    if (!user) {
                        await logAuthServer(`User NOT found: ${email}`);
                        console.log("Authorize: User not found");
                        return null;
                    }

                    await logAuthServer(`User found: ${email}, role: ${user.role}`);
                    if (user.status === "SUSPENDED" || user.status === "DEACTIVATED") {
                        await writeAuditLog({
                            userId: user.id,
                            actorEmail: user.email,
                            action: "LOGIN_BLOCKED_INACTIVE",
                            module: "users",
                            recordId: user.id,
                            newValue: { status: user.status },
                        });
                        console.log("Authorize: Account suspended or deactivated");
                        return null;
                    }

                    console.log("Authorize: User found, comparing passwords...");
                    const passwordsMatch = await bcrypt.compare(password, user.password);
                    await logAuthServer(`Password match result for ${email}: ${passwordsMatch}`);

                    if (passwordsMatch) {
                        await db.user.update({
                            where: { id: user.id },
                            data: {
                                lastLoginAt: new Date(),
                                ...(user.status === "INVITED" ? { status: "ACTIVE" } : {}),
                            },
                        }).catch(() => undefined);

                        await writeAuditLog({
                            userId: user.id,
                            actorEmail: user.email,
                            action: "LOGIN_SUCCESS",
                            module: "users",
                            recordId: user.id,
                            newValue: { role: user.role },
                        });

                        await logAuthServer(`SUCCESS: Returning user object for ${email}`);
                        console.log("Authorize: Login successful");
                        return user;
                    }
                    console.log("Authorize: Password mismatch");
                } else {
                    console.log("Authorize: Invalid input fields", (parsedCredentials as any).error?.format());
                }

                await logAuthServer(`FAILURE: Auth failed for ${credentials?.email}`);
                console.log("Invalid credentials");
                return null;
            },
        }),
    ],
});
