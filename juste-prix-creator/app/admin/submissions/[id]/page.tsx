import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, serviceClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";

export default async function Detail({ params }: { params: { id: string } }) {
  await requireAdmin();
  const db = serviceClient();
  const [s, reels, hist, camp, calc] = await Promise.all([
    db.from("creator_submissions").select("*").eq("id", params.id).single(), db.from("reel_performance").select("*").eq("submission_id", params.id),
    db.from("commercial_history").select("*").eq("submission_id", params.id), db.from("campaign_requests").select("*").eq("submission_id", params.id).maybeSingle(),
    db.from("pricing_calculations").select("*").eq("submission_id", params.id).maybeSingle(),
  ]);
  async function del() { "use server"; await requireAdmin(); await serviceClient().from("creator_submissions").delete().eq("id", params.id); revalidatePath("/admin"); redirect("/admin"); }
  async function promote(f: FormData) {
    "use server"; await requireAdmin();
    const d = await serviceClient().from("commercial_history").select("*").eq("id", String(f.get("id"))).single(); const x = d.data;
    if (!x || x.completion_status !== "completed" || !x.paid_reel_views || x.actual_fee <= 0 || x.deliverables === "barter" || x.deliverables === "bundle") return;
    const sub = (await serviceClient().from("creator_submissions").select("*").eq("id", params.id).single()).data!;
    const { followerBracket, performanceBracket, median } = await import("@/lib/pricing/engine");
    const rr = (await serviceClient().from("reel_performance").select("views,reel_type").eq("submission_id", params.id)).data ?? [];
    const rrm = median(rr.filter((r) => r.reel_type.startsWith("recent_organic")).map((r) => r.views)) ?? 0;
    await serviceClient().from("benchmark_deals").insert({ creator_niche: sub.primary_niche, follower_bracket: followerBracket(sub.follower_count), organic_performance_bracket: performanceBracket(rrm),
      deliverable_type: "reel", usage_rights: x.usage_rights, exclusivity: x.exclusivity ?? "none", actual_fee: x.actual_fee, paid_reel_views: x.paid_reel_views,
      evidence_status: x.evidence_status, source_type: "creator_submission", eligibility_status: "excluded", exclusion_reason: "Pending admin review" });
    revalidatePath("/admin/benchmarks");
  }
  const Json = ({ t, v }: { t: string; v: unknown }) => <div className="card"><h2 className="mb-2 font-semibold">{t}</h2><pre className="overflow-x-auto text-xs">{JSON.stringify(v, null, 2)}</pre></div>;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-green-deep">@{s.data?.instagram_handle}</h1>
      <Json t="Creator" v={s.data} /><Json t="Reels" v={reels.data} /><Json t="Campaign" v={camp.data} />
      <div className="card"><h2 className="mb-2 font-semibold">Paid history</h2>
        {(hist.data ?? []).map((h) => <form key={h.id} action={promote} className="flex items-center justify-between border-b border-black/5 py-2 text-sm"><span>{h.brand_name}: ₹{h.actual_fee}, {h.paid_reel_views ?? "no"} views, {h.completion_status}, {h.evidence_status}</span><input type="hidden" name="id" value={h.id} /><button className="text-green underline">Add to benchmark review queue</button></form>)}
        {!hist.data?.length && <p className="text-sm text-mute">No paid history submitted.</p>}</div>
      <Json t="Calculation (with formula version and input snapshot)" v={calc.data} />
      <form action={del}><button className="btn-ghost text-pink-accent">Delete this submission</button></form>
    </div>
  );
}
