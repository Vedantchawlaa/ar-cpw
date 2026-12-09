import Link from "next/link";
import { Globe, ArrowRight, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { auth } from "@/auth";

export default async function SettingsPage() {
    const session = await auth();
    const isAdmin = (session?.user as { role?: string } | undefined)?.role === "admin";

    return (
        <>
            <div className="flex items-center">
                <h1 className="text-lg font-semibold md:text-2xl">Settings</h1>
            </div>
            <div className="grid gap-6">
                {isAdmin && (
                    <div className="grid gap-6 md:grid-cols-2">
                        <Card className="border-indigo-200 bg-indigo-50/30">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <ShieldCheck className="h-5 w-5 text-indigo-600" />
                                    Roles &amp; Permissions Dashboard
                                </CardTitle>
                                <CardDescription>
                                    Manage the 12 CRM roles, module permissions, cost redaction, approval limits, workers, and audit log.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Link
                                    href="/settings/permissions"
                                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
                                >
                                    Open Permissions Dashboard
                                    <ArrowRight className="h-4 w-4" />
                                </Link>
                            </CardContent>
                        </Card>

                        <Card className="border-indigo-200 bg-indigo-50/30">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Globe className="h-5 w-5 text-indigo-600" />
                                    Public Website Content
                                </CardTitle>
                                <CardDescription>
                                    Update homepage banners, photos, collections, lookbook rooms, atelier steps, and showroom contact details directly.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Link
                                    href="/settings/website"
                                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
                                >
                                    Open Website Content Manager
                                    <ArrowRight className="h-4 w-4" />
                                </Link>
                            </CardContent>
                        </Card>
                    </div>
                )}
                <Card>
                    <CardHeader>
                        <CardTitle>General Settings</CardTitle>
                        <CardDescription>
                            Manage your store settings and preferences.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="flex flex-col gap-4">
                            <p className="text-sm text-muted-foreground">Placeholder for general settings.</p>
                            <Button>Save Changes</Button>
                        </div>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle>Integrations</CardTitle>
                        <CardDescription>
                            Connect with third-party apps.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="flex flex-col gap-4">
                            {/* TODO: AR Measurement App Integration */}
                            <p className="text-sm text-muted-foreground">Placeholder for AR Measurement App integration.</p>
                            <Button variant="outline">Connect AR App</Button>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </>
    );
}
