"use client";
import { useState } from "react";
import AffinityPanel, { EMPTY_AFFINITY } from "@/components/AffinityPanel";
import Results from "@/components/Results";
import { NICHES } from "@/lib/format";
import type { PricingResult } from "@/lib/pricing/engine";

const STEPS = ["Creator", "Last 3 reels", "Best reel", "Past deals", "Campaign", "Minimum fee", "Calculate"];
const emptyReel = () => ({ views: "", reached: "", likes: "", comments: "", shares: "", saves: "" });
const emptyDeal = () => ({ brandName: "", brandCategory: "", actualFee: "", paidReelViews: "", deliverables: "reel_only", usageRights: "none", exclusivity: "none", status: "completed", hasScreenshot: false });
const fresh = () => ({
  creator: { handle: "", followers: "", primaryNiche: "", secondaryNiche: "", language: "", geography: "", broadcastMembers: "" },
  reels: [emptyReel(), emptyReel(), emptyReel()], best: emptyReel(), bestSame: false, deals: [] as ReturnType<typeof emptyDeal>[],
  campaign: { brandName: "", brandCategory: "", description: "", deliverableType: "reel", extraReels: "0", extraStories: "0", extraPosts: "0", usageRights: "none", exclusivity: "none", production: "standard", productionNotes: "", duration: "" },
  affinity: EMPTY_AFFINITY, minimum: "", consent: false,
});
type S = ReturnType<typeof fresh>;
const REEL_FIELDS: [keyof ReturnType<typeof emptyReel>, string, boolean][] = [["views", "Views", true], ["reached", "Accounts reached (if available)", false], ["likes", "Likes", true], ["comments", "Comments", true], ["shares", "Shares", true], ["saves", "Saves", true]];
const num = (v: string) => (v === "" ? null : Number(v));

function Field({ label, tip, children }: { label: string; tip?: string; children: React.ReactNode }) {
  return <div><label className="label" title={tip}>{label}{tip && <span className="ml-1 cursor-help text-green" title={tip}>ⓘ</span>}</label>{children}</div>;
}
function ReelForm({ r, onChange }: { r: ReturnType<typeof emptyReel>; onChange: (r: ReturnType<typeof emptyReel>) => void }) {
  return <div className="grid gap-3 sm:grid-cols-3">{REEL_FIELDS.map(([k, l, req]) => (
    <Field key={k} label={`${l}${req ? " *" : ""}`}><input className="input" type="number" min={0} value={r[k]} onChange={(e) => onChange({ ...r, [k]: e.target.value })} /></Field>))}</div>;
}
const reelOk = (r: ReturnType<typeof emptyReel>) => REEL_FIELDS.filter(([, , q]) => q).every(([k]) => r[k] !== "" && Number(r[k]) >= 0);
const toReel = (r: ReturnType<typeof emptyReel>) => ({ views: Number(r.views), reached: num(r.reached), likes: Number(r.likes), comments: Number(r.comments), shares: Number(r.shares), saves: Number(r.saves) });

export default function Calculate() {
  const [s, setS] = useState<S>(fresh());
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [out, setOut] = useState<{ result: PricingResult; persisted: boolean; notice?: string } | null>(null);
  const c = s.creator, cp = s.campaign;

  const valid = [
    c.handle.trim() && Number(c.followers) > 0 && c.primaryNiche && c.language.trim(),
    s.reels.every(reelOk),
    s.bestSame || reelOk(s.best),
    s.deals.every((d) => d.brandName && d.brandCategory && d.actualFee !== "" && Number(d.actualFee) >= 0),
    cp.brandName.trim() && cp.brandCategory.trim() && cp.description.trim() && cp.productionNotes.trim() && cp.duration.trim(),
    true,
    s.consent,
  ][step];

  async function submit() {
    setBusy(true); setErr("");
    const best = s.bestSame ? "same" : null;
    const res = await fetch("/api/calculate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
      creator: { ...c, followers: Number(c.followers), broadcastMembers: num(c.broadcastMembers) },
      recentReels: s.reels.map(toReel), bestIsSameAsRecent: s.bestSame,
      bestReel: best ? toReel([...s.reels].sort((a, b) => Number(b.views) - Number(a.views))[0]) : toReel(s.best),
      deals: s.deals.map((d) => ({ ...d, actualFee: Number(d.actualFee), paidReelViews: num(d.paidReelViews) })),
      campaign: { ...cp, extraReels: Number(cp.extraReels), extraStories: Number(cp.extraStories), extraPosts: Number(cp.extraPosts) },
      affinity: s.affinity, creatorMinimum: num(s.minimum) }) });
    const j = await res.json(); setBusy(false);
    if (!res.ok) return setErr(j.error ?? "Something went wrong. Check your entries and try again.");
    setOut(j);
  }
  const reset = () => { setS(fresh()); setStep(0); setOut(null); };
  if (out) return <Results r={out.result} persisted={out.persisted} notice={out.notice} onReset={reset} />;

  const setC = (k: string, v: string) => setS({ ...s, creator: { ...c, [k]: v } });
  const setCp = (k: string, v: string) => setS({ ...s, campaign: { ...cp, [k]: v } });
  const sel = (v: string, onChange: (v: string) => void, opts: [string, string][]) => <select className="input" value={v} onChange={(e) => onChange(e.target.value)}>{opts.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select>;
  const USAGE: [string, string][] = [["none", "None (organic post only)"], ["organic_repost", "Brand reposts organically"], ["paid_ads_3m", "Paid ads, up to 3 months"], ["paid_ads_6m", "Paid ads, 6 months"], ["paid_ads_12m", "Paid ads, 12 months or more"]];
  const EXCL: [string, string][] = [["none", "None"], ["category_30d", "Category, 30 days"], ["category_90d", "Category, 90 days"], ["category_180d", "Category, 180 days or more"]];

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-3xl font-semibold text-green-deep">Calculate my commercial</h1>
      <div className="flex gap-1" aria-label={`Step ${step + 1} of ${STEPS.length}`}>{STEPS.map((l, i) => <div key={l} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-green" : "bg-black/10"}`} />)}</div>
      <p className="text-sm text-mute">Step {step + 1} of {STEPS.length}: {STEPS[step]}</p>

      <div className="card space-y-4">
        {step === 0 && <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Instagram handle *"><input className="input" value={c.handle} onChange={(e) => setC("handle", e.target.value)} placeholder="@yourhandle" /></Field>
          <Field label="Current followers *"><input className="input" type="number" min={1} value={c.followers} onChange={(e) => setC("followers", e.target.value)} /></Field>
          <Field label="Primary niche *">{sel(c.primaryNiche, (v) => setC("primaryNiche", v), [["", "Select"], ...NICHES.map((n) => [n, n] as [string, string])])}</Field>
          <Field label="Secondary niche">{sel(c.secondaryNiche, (v) => setC("secondaryNiche", v), [["", "None"], ...NICHES.map((n) => [n, n] as [string, string])])}</Field>
          <Field label="Content language *"><input className="input" value={c.language} onChange={(e) => setC("language", e.target.value)} placeholder="Hindi, English…" /></Field>
          <Field label="Audience geography"><input className="input" value={c.geography} onChange={(e) => setC("geography", e.target.value)} placeholder="e.g. Metro India" /></Field>
          <Field label="Broadcast channel members"><input className="input" type="number" min={0} value={c.broadcastMembers} onChange={(e) => setC("broadcastMembers", e.target.value)} /></Field>
        </div>}

        {step === 1 && s.reels.map((r, i) => <div key={i}><p className="mb-2 font-medium">Organic reel {i + 1}</p><ReelForm r={r} onChange={(nr) => setS({ ...s, reels: s.reels.map((x, j) => (j === i ? nr : x)) })} /></div>)}

        {step === 2 && <>
          <p className="text-sm text-mute">Your best-performing organic reel in the last 30 days. It shows your upside; it never sets your base estimate.</p>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={s.bestSame} onChange={(e) => setS({ ...s, bestSame: e.target.checked })} />It's the same as one of the 3 reels I entered (the one with the most views)</label>
          {!s.bestSame && <ReelForm r={s.best} onChange={(b) => setS({ ...s, best: b })} />}
        </>}

        {step === 3 && <>
          <p className="text-sm text-mute">Optional. Enter actual fees received, not asking prices. Skip this step if you have no paid collaborations.</p>
          {s.deals.map((d, i) => { const up = (k: string, v: string | boolean) => setS({ ...s, deals: s.deals.map((x, j) => (j === i ? { ...x, [k]: v } : x)) });
            return <div key={i} className="grid gap-3 rounded-xl border border-black/10 p-4 sm:grid-cols-2">
              <Field label="Brand name *"><input className="input" value={d.brandName} onChange={(e) => up("brandName", e.target.value)} /></Field>
              <Field label="Brand category *"><input className="input" value={d.brandCategory} onChange={(e) => up("brandCategory", e.target.value)} /></Field>
              <Field label="Actual fee received (₹) *"><input className="input" type="number" min={0} value={d.actualFee} onChange={(e) => up("actualFee", e.target.value)} /></Field>
              <Field label="Paid reel views" tip="Needed for CPM. Deals without it are excluded from CPM."><input className="input" type="number" min={1} value={d.paidReelViews} onChange={(e) => up("paidReelViews", e.target.value)} /></Field>
              <Field label="Deliverables *">{sel(d.deliverables, (v) => up("deliverables", v), [["reel_only", "Reel only"], ["bundle_fee_separated", "Bundle, reel fee separated"], ["bundle", "Bundle, single fee"], ["barter", "Barter"]])}</Field>
              <Field label="Deal status *">{sel(d.status, (v) => up("status", v), [["completed", "Completed"], ["ongoing", "Ongoing"], ["cancelled", "Cancelled"]])}</Field>
              <Field label="Usage rights *">{sel(d.usageRights, (v) => up("usageRights", v), USAGE)}</Field>
              <Field label="Exclusivity">{sel(d.exclusivity, (v) => up("exclusivity", v), EXCL)}</Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={d.hasScreenshot} onChange={(e) => up("hasScreenshot", e.target.checked)} />I have a supporting screenshot</label>
              <button className="text-left text-sm text-pink-accent" onClick={() => setS({ ...s, deals: s.deals.filter((_, j) => j !== i) })}>Remove deal</button>
            </div>; })}
          <button className="btn-ghost" onClick={() => setS({ ...s, deals: [...s.deals, emptyDeal()] })}>Add a paid collaboration</button>
        </>}

        {step === 4 && <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Brand name *"><input className="input" value={cp.brandName} onChange={(e) => setCp("brandName", e.target.value)} /></Field>
            <Field label="Brand category *"><input className="input" value={cp.brandCategory} onChange={(e) => setCp("brandCategory", e.target.value)} /></Field>
          </div>
          <Field label="Campaign description *"><textarea className="input" rows={3} value={cp.description} onChange={(e) => setCp("description", e.target.value)} /></Field>
          <p className="text-sm text-mute">Requested deliverables: 1 reel is covered by the base fee. Add anything beyond that.</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Extra reels"><input className="input" type="number" min={0} value={cp.extraReels} onChange={(e) => setCp("extraReels", e.target.value)} /></Field>
            <Field label="Story frames"><input className="input" type="number" min={0} value={cp.extraStories} onChange={(e) => setCp("extraStories", e.target.value)} /></Field>
            <Field label="Static posts"><input className="input" type="number" min={0} value={cp.extraPosts} onChange={(e) => setCp("extraPosts", e.target.value)} /></Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Usage rights *">{sel(cp.usageRights, (v) => setCp("usageRights", v), USAGE)}</Field>
            <Field label="Exclusivity">{sel(cp.exclusivity, (v) => setCp("exclusivity", v), EXCL)}</Field>
            <Field label="Production *">{sel(cp.production, (v) => setCp("production", v), [["standard", "Standard, self-shot"], ["brand_scripted", "Brand-scripted"], ["location_or_crew", "Location or crew needed"], ["other", "Other"]])}</Field>
            <Field label="Campaign duration *"><input className="input" value={cp.duration} onChange={(e) => setCp("duration", e.target.value)} placeholder="e.g. 2 weeks" /></Field>
          </div>
          <Field label="Production notes *"><input className="input" value={cp.productionNotes} onChange={(e) => setCp("productionNotes", e.target.value)} /></Field>
          <h2 className="pt-2 font-semibold">Brand affinity</h2>
          <AffinityPanel value={s.affinity} onChange={(a) => setS({ ...s, affinity: a })} />
        </>}

        {step === 5 && <Field label="Minimum amount you'd personally accept (₹)" tip="Your preference, not a market valuation.">
          <input className="input" type="number" min={0} value={s.minimum} onChange={(e) => setS({ ...s, minimum: e.target.value })} /></Field>}

        {step === 6 && <>
          <p className="text-sm">Ready to calculate for <b>{cp.brandName}</b>.</p>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={s.consent} onChange={(e) => setS({ ...s, consent: e.target.checked })} />
            <span>I understand my submission is stored privately by Juste Prix to improve pricing benchmarks. It's never shown to other creators, and I can ask for it to be deleted.</span></label>
        </>}
      </div>

      {err && <p className="text-sm text-pink-accent" role="alert">{err}</p>}
      <div className="flex justify-between">
        <button className="btn-ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
        {step < 6 ? <button className="btn" disabled={!valid} onClick={() => setStep(step + 1)}>{step === 3 && s.deals.length === 0 ? "Skip" : "Continue"}</button>
          : <button className="btn" disabled={!valid || busy} onClick={submit}>{busy ? "Calculating…" : "Calculate commercial"}</button>}
      </div>
    </div>
  );
}
