"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowLeftRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { HamburgerMenu } from "@/components/shop/HamburgerMenu";
import { UserMenu } from "@/components/layout/UserMenu";
import { DEFAULT_SITE_CONTENT } from "@/lib/site-content";
import { cn } from "@/lib/utils";

interface PublicHeaderProps {
    headerTagline?: string;
}

export function PublicHeader({
    headerTagline = DEFAULT_SITE_CONTENT.announcement.headerTagline,
}: PublicHeaderProps) {
    const pathname = usePathname();
    const { data: session } = useSession();
    const role = (session?.user as { role?: string } | undefined)?.role;
    const isStaff = role === "admin" || role === "user";
    const staffHref = role === "admin" ? "/dashboard" : "/leads";

    const navItems = [
        { href: "/collections", label: "Collections" },
        { href: "/fabric-library", label: "Fabrics" },
        { href: "/lookbook", label: "Lookbook" },
        { href: "/estimate", label: "Estimate" },
        { href: "/shop", label: "Shop" },
        { href: "/blog", label: "Journal" },
        { href: "/atelier", label: "Atelier" },
        { href: "/contact", label: "Contact" },
    ];

    return (
        <header className="sticky top-0 z-50 w-full border-b border-stone-200/80 bg-[#FAF8F5]/90 backdrop-blur-md">
            <div className="container mx-auto flex h-16 max-w-screen-2xl items-center px-4 md:px-6">
                <Link className="flex items-center gap-3 group shrink-0" href="/">
                    <img src="/logo.png" alt="Chawla Parde Wala Logo" className="h-10 w-auto transition-transform group-hover:scale-105" />
                    <div className="flex flex-col text-left">
                        <span className="font-bold text-sm tracking-tight leading-none text-[#1A1816] uppercase">CHAWLA</span>
                        <span className="text-[10px] font-medium text-[#7A6F63] tracking-[0.22em] uppercase">PARDE WALA</span>
                    </div>
                </Link>

                <nav className="hidden lg:flex ml-12 gap-7 items-center" aria-label="Primary">
                    {navItems.map((item) => {
                        const isActive = pathname === item.href;
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={cn(
                                    "text-xs font-semibold transition-colors uppercase tracking-[0.18em] border-b-2 py-1 whitespace-nowrap",
                                    isActive
                                        ? "text-[#1A1816] border-[#8B6E4B]"
                                        : "text-[#5F5850] border-transparent hover:text-[#1A1816] hover:border-[#D5C9B8]"
                                )}
                            >
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>

                <div className="ml-auto flex items-center gap-3">
                    {session?.user ? (
                        <div className="flex items-center gap-2">
                            {isStaff && (
                                <Link href={staffHref} className="hidden md:inline-flex">
                                    <Button variant="outline" size="sm" className="gap-1.5 border-indigo-200 text-indigo-700 hover:bg-indigo-50 font-semibold text-xs">
                                        <ArrowLeftRight className="h-3.5 w-3.5" />
                                        Switch to Staff
                                    </Button>
                                </Link>
                            )}
                            <UserMenu
                                userName={session.user.name || "User"}
                                userEmail={session.user.email || undefined}
                                role={role}
                                mode="public"
                            />
                        </div>
                    ) : (
                        <div className="hidden md:flex items-center gap-4">
                            <Link href="/login">
                                <Button variant="ghost" size="sm" className="font-bold uppercase tracking-widest text-xs text-slate-600 hover:text-slate-900">
                                    Login
                                </Button>
                            </Link>
                        </div>
                    )}
                    <HamburgerMenu />
                </div>
            </div>
            {headerTagline && (
                <div className="border-t border-stone-200/70 bg-[#F4EFE8]/95 px-4 py-1.5 text-center text-[10px] sm:text-[11px] font-semibold tracking-[0.22em] uppercase text-[#6C5840]">
                    {headerTagline}
                </div>
            )}
        </header>
    );
}
