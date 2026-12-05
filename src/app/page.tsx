import Image from "next/image";
import Link from "next/link";
import { ArrowLeftRight, MapPin, MessageCircle, Phone, Wrench } from "lucide-react";
import { auth } from "@/auth";
import { Button } from "@/components/ui/Button";
import { MaintenanceCurtains } from "@/components/layout/MaintenanceCurtains";
import { UserMenu } from "@/components/layout/UserMenu";

export default async function MaintenancePage() {
  const session = await auth();
  const role = (session?.user as { role?: string } | undefined)?.role;
  const isStaff = role === "admin" || role === "user";
  const staffHref = role === "admin" ? "/dashboard" : "/leads";

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="relative z-50 w-full border-b border-slate-200/80 bg-white/80 backdrop-blur">
        <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-6">
          <Link href="/" className="flex items-center gap-3">
            <Image src="/logo.png" alt="Chawla Parde Wala" width={36} height={36} className="h-9 w-auto" />
            <div className="flex flex-col">
              <span className="font-bold text-base leading-none tracking-tight">CHAWLA</span>
              <span className="text-[10px] font-medium text-slate-500 tracking-[0.2em]">PARDE WALA</span>
            </div>
          </Link>

          {session?.user ? (
            <div className="flex items-center gap-2">
              {isStaff && (
                <Link href={staffHref}>
                  <Button variant="outline" size="sm" className="gap-1.5 border-indigo-200 text-indigo-700 hover:bg-indigo-50 text-xs font-semibold">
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
            <Link
              href="/login"
              className="text-xs font-semibold uppercase tracking-wider text-slate-600 hover:text-slate-900 transition-colors"
            >
              Login
            </Link>
          )}
        </div>
      </header>

      <main className="flex flex-1 flex-col">
        <MaintenanceCurtains>
          <div className="w-full rounded-2xl border border-slate-200 bg-white p-8 md:p-12 text-center shadow-sm space-y-6">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 border border-amber-200">
              <Wrench className="h-7 w-7" />
            </div>

            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-amber-600">
                Scheduled Maintenance
              </p>
              <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl text-slate-900">
                Website Under Maintenance
              </h1>
              <p className="text-slate-600 text-base leading-relaxed">
                We&apos;re currently performing updates to improve your experience. We&apos;ll be back online shortly.
                In the meantime, feel free to reach our showroom directly.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Button asChild size="lg" className="w-full sm:w-auto rounded-full bg-slate-900 hover:bg-slate-800">
                <a
                  href="https://wa.me/917404618501?text=Hi, I would like to connect with Chawla Parde Wala."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2"
                >
                  <MessageCircle className="h-4 w-4" />
                  Chat on WhatsApp
                </a>
              </Button>
              <Button asChild variant="outline" size="lg" className="w-full sm:w-auto rounded-full">
                <a href="tel:+917404618501" className="flex items-center justify-center gap-2">
                  <Phone className="h-4 w-4" />
                  +91 74046-18501
                </a>
              </Button>
            </div>

            <div className="border-t border-slate-100 pt-5 text-xs text-slate-500 flex items-center justify-center">
              <a
                href="https://maps.google.com/?q=Chawla+Parde+Wala"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-slate-900 hover:underline transition-colors"
              >
                <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span>Shop 103, 110 SD College Road, Panipat, Haryana 132103</span>
              </a>
            </div>
          </div>
        </MaintenanceCurtains>
      </main>

      <footer className="border-t border-slate-200/80 bg-white py-5">
        <div className="container mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 px-4 md:px-6 text-xs text-slate-500">
          <span>© 2026 Chawla Parde Wala. All Rights Reserved.</span>
          <div className="flex items-center gap-6">
            {session?.user ? (
              isStaff ? (
                <Link href={staffHref} className="font-medium text-indigo-600 hover:text-indigo-700 transition-colors">
                  Switch to Staff
                </Link>
              ) : (
                <Link href="/my-orders" className="hover:text-slate-900 transition-colors">
                  My Orders
                </Link>
              )
            ) : (
              <Link href="/login" className="hover:text-slate-900 transition-colors">
                Login
              </Link>
            )}
            <Link href="/terms" className="hover:text-slate-900 transition-colors">
              Terms
            </Link>
            <Link href="/privacy" className="hover:text-slate-900 transition-colors">
              Privacy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
