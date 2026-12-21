import type { PricingResult } from "@/lib/pricing/engine";
import { inr, num } from "@/lib/format";
import { AffinityScale } from "./AffinityPanel";

const Row = ({ k, v }: { k: string; v: string }) => <div className="flex justify-between gap-4 border-b border-black/5 py-2 text-sm"><span className="text-mute">{k}</span><span className="font-medium">{v}</span></div>;
const conf: Record<string, string> = { High: "bg-green text-white", Medium: "bg-green-soft text-green-deep", Low: "bg-pink-soft text-pink-accent" };

export default function Results({ r, persisted, notice, onReset }: { r: PricingResult; persisted: boolean; notice?: string; onReset: () => void }) {
  return (
    <div className="space-y-5">
      {!persisted && <p className="rounded-xl border border-pink-accent/40 bg-pink-soft p-3 text-sm">{notice ?? "This calculation was not saved."}</p>}
      <div className="card bg-green-soft">
        <p className="text-sm text-mute">{r.recommended !== null && r.pathway === "A" && !r.personal.reliable ? "Suggested commercial" : "Recommended commercial"}</p>
        <p className="text-5xl font-semibold text-green-deep">{r.recommended !== null ? inr(r.recommended) : "Not enough data yet"}</p>
        <span className={`mt-3 inline-block rounded-full px-3 py-1 text-xs font-medium ${conf[r.confidence] ?? "bg-black/5"}`}>Confidence: {r.confidence}</span>
        {r.recommended !== null && r.pathway === "A" && !r.personal.reliable && <p className="mt-3 text-sm">Note: this is a suggested number based on only {r.personal.eligibleCount} paid deal(s). Use it as a starting point and add more completed deals for a firmer estimate.</p>}
        {r.recommended === null && <p className="mt-3 text-sm">We don't have enough comparable completed deals for your profile to give a reliable number, and we won't guess one.</p>}
        {r.indicativeRange && <p className="mt-3 text-sm">Indicative range (low confidence): <b>{inr(r.indicativeRange.low)}{r.indicativeRange.high ? ` – ${inr(r.indicativeRange.high)}` : ""}</b>. {r.indicativeRange.note}</p>}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="card"><p className="text-sm text-mute">Minimum acceptable price</p><p className="text-2xl font-semibold">{r.minimumPrice !== null ? inr(r.minimumPrice) : "Not provided"}</p><p className="mt-1 text-xs text-mute">Your personal floor, not a measured market price.</p></div>
        <div className="card"><p className="text-sm text-mute">Premium negotiation quote</p><p className="text-2xl font-semibold">{r.premium !== null ? inr(r.premium) : "No evidence-based anchor"}</p><p className="mt-1 text-xs text-mute">{r.premium !== null ? `Upper-range comparable CPM (${r.market.sampleSize} deals) plus additions.` : "We need more upper-range comparable deals to set one."}</p></div>
      </div>
      <div className="card">
        <h2 className="mb-2 font-semibold">Why this is your suggested commercial</h2>
        <p className="mb-3 text-sm text-mute">Pathway {r.pathway}. {r.pathwayReasons.join(" ")}</p>
        <Row k="Recent reel median (last 3)" v={`${num(r.baseline.recentReelMedian)} views`} />
        <Row k="Best reel vs median" v={r.best.ratio ? `${r.best.ratio}× (${num(r.best.bestReelViews)} views)` : "-"} />
        <Row k="Expected sponsored views" v={num(r.expectedViews)} />
        <Row k="Applicable CPM" v={r.applicableCpm !== null ? `${inr(r.applicableCpm)} per 1,000 views` : "-"} />
        <Row k="CPM source" v={`${r.cpmSource}${r.pathway === "A" ? ` (${r.personal.eligibleCount} deals, ${r.personal.evidenceStatus.replace("_", " ")})` : r.pathway === "B" ? ` (${r.market.sampleSize} deals)` : ""}`} />
        <Row k="Base reel fee" v={inr(r.baseFee)} />
        {r.additions.items.map((i) => <Row key={i.label} k={`+ ${i.label}`} v={inr(i.amount)} />)}
        <Row k="Campaign additions total" v={inr(r.additions.total)} />
        <Row k="Personal CPM / Market CPM" v={`${inr(r.personal.medianCpm)} / ${inr(r.market.medianCpm)}`} />
        {r.personal.excluded.length > 0 && <p className="mt-3 text-xs text-mute">Excluded deals: {r.personal.excluded.map((e) => `${e.brand} (${e.reason})`).join("; ")}</p>}
      </div>
      <div className="card bg-pink-soft"><h2 className="mb-3 font-semibold">Brand affinity</h2><AffinityScale score={r.affinity.score} classification={r.affinity.classification} />
        <div className="mt-4 space-y-1 text-xs text-mute">{r.affinity.components.map((c) => <p key={c.key}>{c.label}: {c.score}/100 × {c.weight * 100}% = {c.contribution}</p>)}</div></div>
      {r.missing.length > 0 && <div className="card"><h2 className="mb-2 font-semibold">Missing information</h2><ul className="list-disc space-y-1 pl-5 text-sm text-mute">{r.missing.map((m) => <li key={m}>{m}</li>)}</ul></div>}
      <div className="card"><h2 className="mb-2 font-semibold">Assumptions</h2><ul className="list-disc space-y-1 pl-5 text-sm text-mute">{r.assumptions.map((m) => <li key={m}>{m}</li>)}</ul><p className="mt-3 text-xs text-mute">Formula version {r.formulaVersion}</p></div>
      <button className="btn" onClick={onReset}>Start a fresh calculation</button>
    </div>
  );
}
