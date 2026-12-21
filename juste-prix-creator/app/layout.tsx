import "./globals.css";
import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import Link from "next/link";
const poppins = Poppins({ subsets: ["latin"], weight: ["300", "400", "500", "600", "700"], variable: "--font-poppins" });
export const metadata: Metadata = { title: "Juste Prix", description: "The right price for the right creator and the right brand." };
const nav = [["/", "Overview"], ["/calculate", "Calculate My Commercial"], ["/affinity", "Brand Affinity Checker"], ["/how-pricing-works", "How Pricing Works"]];
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en"><body className={`${poppins.variable} font-sans`}>
      <header className="border-b border-black/10 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <Link href="/" className="text-lg font-semibold text-green">Juste <span className="text-pink-accent">Prix</span></Link>
          <nav className="flex flex-wrap gap-5 text-sm">{nav.map(([h, l]) => <Link key={h} href={h} className="text-mute hover:text-green">{l}</Link>)}</nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-10">{children}</main>
    </body></html>
  );
}
