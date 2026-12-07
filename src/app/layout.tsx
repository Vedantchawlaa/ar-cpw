import type { Metadata } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { Toaster } from "sonner";

const inter = Inter({ subsets: ["latin"] });
const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
});

export const metadata: Metadata = {
  title: "Chawla Parde Wala | Bespoke Curtains, Blinds & Upholstery",
  description: "Chawla Parde Wala crafts bespoke curtains, sheer drapes, motorized blinds, and architectural soft furnishings in Panipat since 1995.",
};

import { RealtimeObserver } from "@/components/layout/RealtimeObserver";
import AuthProvider from "@/components/providers/AuthProvider";

import { auth } from "@/auth";
import { AIChatbot } from "@/components/shop/AIChatbot";

import { DeadlineReminder } from "@/components/reminders/DeadlineReminder";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let session = null;
  try {
    session = await auth();
  } catch (error) {
    console.error("Auth session fetch failed in layout:", error);
  }
  return (
    <html lang="en" className={cormorant.variable} suppressHydrationWarning={true}>
      <body className={cn(inter.className, "bg-slate-50")}>
        <AuthProvider session={session}>
          <RealtimeObserver />
          <DeadlineReminder />
          {children}
          <AIChatbot />
          <Toaster position="top-right" richColors />
        </AuthProvider>
      </body>
    </html>
  );
}
