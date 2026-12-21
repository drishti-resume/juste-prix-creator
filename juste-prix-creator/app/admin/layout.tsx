import Link from "next/link";
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="space-y-6"><nav className="flex flex-wrap gap-5 rounded-xl bg-green-deep px-5 py-3 text-sm text-white">
    {[["/admin", "Overview & submissions"], ["/admin/benchmarks", "Commercial database"], ["/admin/formula", "Formula controls"]].map(([h, l]) => <Link key={h} href={h}>{l}</Link>)}</nav>{children}</div>;
}
