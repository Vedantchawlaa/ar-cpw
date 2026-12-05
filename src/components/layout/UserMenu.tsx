"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { signOut, useSession } from "next-auth/react";
import { ShoppingBag, LogOut, ChevronDown, ArrowLeftRight, Store } from "lucide-react";

interface UserMenuProps {
    userName: string;
    userEmail?: string;
    role?: string;
    mode?: "public" | "staff";
}

export function UserMenu({ userName, userEmail, role, mode = "staff" }: UserMenuProps) {
    const [isOpen, setIsOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const { data: session } = useSession();

    const effectiveRole = role ?? (session?.user as { role?: string } | undefined)?.role;
    const isStaff = effectiveRole === "admin" || effectiveRole === "user";
    const staffHref = effectiveRole === "admin" ? "/dashboard" : "/leads";

    useEffect(() => {
        if (!isOpen) return;

        function handlePointerDown(event: PointerEvent) {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }

        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setIsOpen(false);
            }
        }

        document.addEventListener("pointerdown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("pointerdown", handlePointerDown);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isOpen]);

    const userInitials = userName
        .split(' ')
        .map(n => n[0])
        .join('')
        .toUpperCase()
        .substring(0, 2);

    return (
        <div className="relative" ref={menuRef}>
            <button
                type="button"
                aria-expanded={isOpen}
                aria-haspopup="menu"
                onClick={() => setIsOpen(prev => !prev)}
                className="flex items-center gap-2 hover:bg-slate-50 rounded-lg px-3 py-2 transition-colors"
            >
                <div className="h-8 w-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600">
                    <span className="text-xs font-bold">{userInitials}</span>
                </div>
                <span className="text-sm font-medium hidden md:inline-block">{userName}</span>
                <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            {isOpen && (
                <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 bg-white rounded-lg shadow-lg border border-slate-200 py-2 z-[60]"
                >
                    <div className="px-4 py-3 border-b border-slate-100">
                        <p className="text-sm font-medium text-slate-900">{userName}</p>
                        {userEmail && <p className="text-xs text-slate-500 truncate">{userEmail}</p>}
                    </div>

                    <div className="py-1">
                        {isStaff && mode === "public" && (
                            <Link
                                role="menuitem"
                                href={staffHref}
                                onClick={() => setIsOpen(false)}
                                className="flex items-center gap-3 px-4 py-2 text-sm font-semibold text-indigo-600 hover:bg-indigo-50 transition-colors"
                            >
                                <ArrowLeftRight className="h-4 w-4" />
                                Switch to Staff
                            </Link>
                        )}
                        {isStaff && mode === "staff" && (
                            <Link
                                role="menuitem"
                                href="/shop"
                                onClick={() => setIsOpen(false)}
                                className="flex items-center gap-3 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                            >
                                <Store className="h-4 w-4" />
                                Customer View
                            </Link>
                        )}
                        <Link
                            role="menuitem"
                            href="/my-orders"
                            onClick={() => setIsOpen(false)}
                            className="flex items-center gap-3 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                        >
                            <ShoppingBag className="h-4 w-4" />
                            Your Orders
                        </Link>
                    </div>

                    <div className="border-t border-slate-100 pt-1">
                        <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                                setIsOpen(false);
                                signOut({ callbackUrl: "/" });
                            }}
                            className="flex items-center gap-3 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors w-full text-left"
                        >
                            <LogOut className="h-4 w-4" />
                            Logout
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
