import { requireAdmin, serviceClient } from "@/lib/supabase/server";
import { DEFAULT_CONFIG, FORMULA_VERSION, AFFINITY_WEIGHTS } from "@/lib/pricing/engine";
export const dynamic = "force-dynamic";
export default async function Formula() {
  await requireAdmin();
  const { data } = await serviceClient().from("formula_versions").select("*").order("created_at", { ascending: false });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-green-deep">Formula controls</h1>
      <div className="card text-sm"><p>Code version: <b>{FORMULA_VERSION}</b></p>
        <p className="mt-2 text-mute">Pathway A: ≥{DEFAULT_CONFIG.minPersonalDeals} eligible personal deals. Pathway B: ≥{DEFAULT_CONFIG.minMarketSample} comparable market deals and ≥{DEFAULT_CONFIG.minFactorSample} paired paid/organic records. Otherwise C. Premium anchor: P{DEFAULT_CONFIG.premiumPercentile * 100} CPM with ≥{DEFAULT_CONFIG.minPremiumSample} deals.</p>
        <p className="mt-2 text-mute">Affinity: {AFFINITY_WEIGHTS.map((w) => `${w.label} ${w.weight * 100}%`).join("; ")}. No price adjustment.</p>
        <p className="mt-2 text-mute">To change thresholds or add evidence-backed addition rules, insert a new row into <code>formula_versions</code> with a new version and bump <code>FORMULA_VERSION</code>. Past calculations keep their own version and input snapshot.</p></div>
      {(data ?? []).map((v) => <div key={v.version} className="card"><h2 className="font-semibold">v{v.version}</h2><pre className="text-xs">{JSON.stringify(v.config, null, 2)}</pre><p className="text-xs text-mute">{v.notes}</p></div>)}
    </div>
  );
}
