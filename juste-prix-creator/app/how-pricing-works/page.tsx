const items: [string, string][] = [
  ["Organic baseline", "Recent Reel Median (RRM) is the median views of your last 3 organic reels. Your best reel in the last 30 days shows upside only; it never sets the base estimate."],
  ["Personal CPM", "For each completed, paid, reel-only deal: fee ÷ paid views × 1,000. We use the median of these. At least 3 eligible deals are needed. Barter, bundles without a separated fee, and incomplete deals are excluded."],
  ["Market CPM", "Median CPM of comparable completed deals in our private benchmark set, matched on niche, follower bracket, performance bracket, deliverable, usage rights and exclusivity. If the sample is too small we say so."],
  ["Pricing pathway", "Chosen automatically. A: your own history. B: market benchmark with a sponsored-vs-organic factor measured from real paired data. C: provisional, shown as an indicative range or not at all."],
  ["Base reel fee", "Expected sponsored views ÷ 1,000 × applicable CPM."],
  ["Brand affinity", "Category match 40%, audience relevance 25%, content integration 20%, audience need 15%. It's a negotiation indicator and does not change the price until real deal data shows a measurable premium."],
  ["Additions and premium quote", "Usage, exclusivity, extra deliverables and production are priced only where an evidence-backed rule exists; otherwise they're listed as unpriced. The premium quote comes from upper-quartile comparable deals, never a flat multiplier."],
];
export default function How() {
  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-3xl font-semibold text-green-deep">How pricing works</h1>
      {items.map(([t, d]) => <div key={t} className="card"><h2 className="font-medium text-green">{t}</h2><p className="mt-1 text-sm text-mute">{d}</p></div>)}
      <p className="text-sm text-mute">Your submission is stored privately to build anonymised benchmarks. Nothing you enter is shown to other creators.</p>
    </div>
  );
}
