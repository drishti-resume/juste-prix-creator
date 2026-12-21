import { revalidatePath } from "next/cache";
import { requireAdmin, serviceClient } from "@/lib/supabase/server";
import { median } from "@/lib/pricing/engine";
import { inr } from "@/lib/format";
export const dynamic = "force-dynamic";

export default async function Bench() {
  await requireAdmin();
  const { data } = await serviceClient().from("benchmark_deals").select("*").order("created_at", { ascending: false }).limit(500);
  const rows = data ?? [];
  const seg = Object.entries(rows.filter((r) => r.eligibility_status === "eligible").reduce<Record<string, number[]>>((a, r) => {
    const k = `${r.creator_niche} | ${r.follower_bracket} | ${r.deliverable_type}`; (a[k] ??= []).push(Number(r.calculated_cpm)); return a; }, {}));
  async function toggle(f: FormData) { "use server"; await requireAdmin();
    await serviceClient().from("benchmark_deals").update({ eligibility_status: f.get("to"), exclusion_reason: f.get("to") === "excluded" ? "Excluded by admin" : null }).eq("id", String(f.get("id"))); revalidatePath("/admin/benchmarks"); }
  async function add(f: FormData) { "use server"; await requireAdmin();
    const g = (k: string) => String(f.get(k) ?? "");
    await serviceClient().from("benchmark_deals").insert({ creator_niche: g("niche"), follower_bracket: g("fb"), organic_performance_bracket: g("pb"), deliverable_type: g("dt") || "reel",
      usage_rights: g("ur") || "none", exclusivity: g("ex") || "none", actual_fee: Number(g("fee")), paid_reel_views: Number(g("views")), organic_median_views: Number(g("org")) || null,
      source_type: g("src") || "admin_import", eligibility_status: "eligible" }); revalidatePath("/admin/benchmarks"); }
  const F = ({ n, p }: { n: string; p: string }) => <input name={n} placeholder={p} className="input" required={["niche", "fb", "pb", "fee", "views"].includes(n)} />;
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-semibold text-green-deep">Commercial database</h1><a className="btn-ghost" href="/admin/export">Export CSV</a></div>
      <div className="card"><h2 className="mb-2 font-semibold">Segment benchmarks (eligible only)</h2>
        {seg.map(([k, v]) => <p key={k} className="text-sm">{k}: median {inr(median(v))} CPM, n = {v.length}</p>)}{!seg.length && <p className="text-sm text-mute">No eligible benchmark records yet. Pricing will show "not enough data" until you add real completed deals.</p>}</div>
      <form action={add} className="card grid gap-2 sm:grid-cols-4"><h2 className="font-semibold sm:col-span-4">Add a benchmark record</h2>
        <F n="niche" p="Niche (e.g. Finance)" /><F n="fb" p="Follower bracket (e.g. 50K-100K)" /><F n="pb" p="Performance bracket (e.g. 10K-50K views)" /><F n="dt" p="Deliverable (reel)" />
        <F n="ur" p="Usage rights (none)" /><F n="ex" p="Exclusivity (none)" /><F n="fee" p="Actual fee ₹" /><F n="views" p="Paid reel views" /><F n="org" p="Organic median views (optional)" />
        <select name="src" className="input"><option value="admin_import">Admin import</option><option value="creator">Creator</option><option value="agency">Agency</option></select><button className="btn sm:col-span-4">Add record</button></form>
      <div className="card overflow-x-auto p-0"><table className="w-full text-left text-sm"><thead className="bg-green-soft text-xs"><tr>{["Niche", "Followers", "Perf.", "Fee", "Views", "CPM", "Source", "Evidence", "Status", ""].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id} className="border-t border-black/5"><td className="px-3 py-2">{r.creator_niche}</td><td className="px-3 py-2">{r.follower_bracket}</td><td className="px-3 py-2">{r.organic_performance_bracket}</td>
          <td className="px-3 py-2">{inr(Number(r.actual_fee))}</td><td className="px-3 py-2">{r.paid_reel_views}</td><td className="px-3 py-2">{inr(Number(r.calculated_cpm))}</td><td className="px-3 py-2">{r.source_type}</td><td className="px-3 py-2">{r.evidence_status}</td><td className="px-3 py-2">{r.eligibility_status}</td>
          <td className="px-3 py-2"><form action={toggle}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="to" value={r.eligibility_status === "eligible" ? "excluded" : "eligible"} /><button className="text-green underline">{r.eligibility_status === "eligible" ? "Exclude" : "Mark eligible"}</button></form></td></tr>)}</tbody></table></div>
    </div>
  );
}
