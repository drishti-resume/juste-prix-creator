import Link from "next/link";
import { requireAdmin, serviceClient } from "@/lib/supabase/server";
import { followerBracket, median } from "@/lib/pricing/engine";
import { inr } from "@/lib/format";

export const dynamic = "force-dynamic";
const tally = (xs: (string | null | undefined)[]) => Object.entries(xs.reduce<Record<string, number>>((a, x) => ((a[x || "-"] = (a[x || "-"] || 0) + 1), a), {})).sort((a, b) => b[1] - a[1]);
const Stat = ({ k, v }: { k: string; v: string | number }) => <div className="card"><p className="text-xs text-mute">{k}</p><p className="text-2xl font-semibold text-green">{v}</p></div>;
const List = ({ title, rows }: { title: string; rows: [string, number][] }) => <div className="card"><h3 className="mb-2 text-sm font-semibold">{title}</h3>{rows.slice(0, 8).map(([k, v]) => <div key={k} className="flex justify-between text-sm"><span>{k}</span><span className="text-mute">{v}</span></div>)}{!rows.length && <p className="text-sm text-mute">No data yet.</p>}</div>;

export default async function Admin({ searchParams }: { searchParams: { q?: string; niche?: string; path?: string } }) {
  await requireAdmin();
  const db = serviceClient();
  const [subs, calcs, hist, camps, bench] = await Promise.all([
    db.from("creator_submissions").select("*").order("submitted_at", { ascending: false }).limit(1000),
    db.from("pricing_calculations").select("*"), db.from("commercial_history").select("submission_id"),
    db.from("campaign_requests").select("*"), db.from("benchmark_deals").select("eligibility_status"),
  ]);
  const S = subs.data ?? [], C = new Map((calcs.data ?? []).map((c) => [c.submission_id, c])), K = new Map((camps.data ?? []).map((c) => [c.submission_id, c]));
  const withDeals = new Set((hist.data ?? []).map((h) => h.submission_id));
  const recs = (calcs.data ?? []).map((c) => Number(c.recommended_price)).filter((n) => n > 0);
  const rows = S.filter((s) => (!searchParams.q || s.instagram_handle.toLowerCase().includes(searchParams.q.toLowerCase())) &&
    (!searchParams.niche || s.primary_niche === searchParams.niche) && (!searchParams.path || C.get(s.id)?.pricing_pathway === searchParams.path));
  const b = bench.data ?? [];
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <Stat k="Calculations" v={S.length} /><Stat k="Unique handles" v={new Set(S.map((s) => s.instagram_handle.toLowerCase())).size} />
        <Stat k="With paid history" v={S.filter((s) => withDeals.has(s.id)).length} /><Stat k="Without paid history" v={S.filter((s) => !withDeals.has(s.id)).length} />
        <Stat k="Avg recommended" v={recs.length ? inr(recs.reduce((a, b) => a + b, 0) / recs.length) : "-"} /><Stat k="Median recommended" v={recs.length ? inr(median(recs)) : "-"} />
        <Stat k="Benchmark records" v={b.length} /><Stat k="Eligible / excluded" v={`${b.filter((x) => x.eligibility_status === "eligible").length} / ${b.filter((x) => x.eligibility_status === "excluded").length}`} />
      </div>
      <div className="grid gap-3 md:grid-cols-4">
        <List title="Niches" rows={tally(S.map((s) => s.primary_niche))} /><List title="Follower brackets" rows={tally(S.map((s) => followerBracket(s.follower_count)))} />
        <List title="Pricing pathways" rows={tally((calcs.data ?? []).map((c) => c.pricing_pathway))} /><List title="Brand categories" rows={tally((camps.data ?? []).map((c) => c.brand_category))} />
      </div>
      <form className="flex flex-wrap gap-2"><input name="q" defaultValue={searchParams.q} placeholder="Search handle" className="input max-w-xs" />
        <input name="niche" defaultValue={searchParams.niche} placeholder="Niche (exact)" className="input max-w-xs" />
        <select name="path" defaultValue={searchParams.path ?? ""} className="input max-w-[10rem]"><option value="">Any pathway</option><option>A</option><option>B</option><option>C</option></select><button className="btn">Filter</button></form>
      <div className="card overflow-x-auto p-0"><table className="w-full text-left text-sm">
        <thead className="bg-green-soft text-xs"><tr>{["Submitted", "Handle", "Followers", "Niche", "Brand", "Affinity", "Path", "Commercial", "Confidence", ""].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
        <tbody>{rows.map((s) => { const c = C.get(s.id), k = K.get(s.id); return (
          <tr key={s.id} className="border-t border-black/5"><td className="px-3 py-2">{new Date(s.submitted_at).toLocaleString("en-IN")}</td><td className="px-3 py-2">@{s.instagram_handle}</td>
            <td className="px-3 py-2">{s.follower_count.toLocaleString("en-IN")}</td><td className="px-3 py-2">{s.primary_niche}</td><td className="px-3 py-2">{k?.brand_name}</td>
            <td className="px-3 py-2">{c?.affinity_score} ({c?.affinity_classification})</td><td className="px-3 py-2">{c?.pricing_pathway}</td>
            <td className="px-3 py-2">{c?.recommended_price ? inr(Number(c.recommended_price)) : "Insufficient data"}</td><td className="px-3 py-2">{c?.confidence_level}</td>
            <td className="px-3 py-2"><Link className="text-green underline" href={`/admin/submissions/${s.id}`}>Open</Link></td></tr>); })}
          {!rows.length && <tr><td colSpan={10} className="px-3 py-6 text-center text-mute">No submissions match.</td></tr>}</tbody></table></div>
    </div>
  );
}
