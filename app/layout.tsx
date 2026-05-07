import type { Metadata } from "next";
import { BarChart3, BrainCircuit, Building2, ClipboardList, Database, FileSearch, LineChart, Upload } from "lucide-react";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Analyst Accuracy Dashboard",
  description: "Track sell-side price targets, sources, and 12-month hit rates across major technology stocks."
};

const navItems = [
  { href: "/", label: "Overview", icon: BarChart3 },
  { href: "/intelligence", label: "Intelligence", icon: BrainCircuit },
  { href: "/timeline", label: "Timeline", icon: LineChart },
  { href: "/coverage", label: "Coverage", icon: ClipboardList },
  { href: "/analysts", label: "Analysts", icon: FileSearch },
  { href: "/firms", label: "Firms", icon: Building2 },
  { href: "/sources", label: "Sources", icon: Database },
  { href: "/import", label: "Import", icon: Upload }
];

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <div className="min-h-screen bg-paper text-frost">
          <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-line bg-obsidian px-5 py-6 lg:block">
            <div className="mb-8">
              <p className="text-xs font-semibold uppercase text-stone">Research Dashboard</p>
              <h1 className="mt-2 text-xl font-semibold text-white">Analyst Accuracy</h1>
            </div>
            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex items-center gap-3 rounded-none px-0 py-4 text-sm font-medium text-frost transition hover:text-white"
                  >
                    <Icon className="h-4 w-4 text-silver" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </aside>
          <main className="lg:pl-64">
            <div className="mx-auto max-w-[1216px] px-4 py-6 sm:px-6 lg:px-8">{children}</div>
          </main>
        </div>
      </body>
    </html>
  );
}
