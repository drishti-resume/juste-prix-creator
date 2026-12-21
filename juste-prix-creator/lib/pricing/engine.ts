/**
 * Juste Prix pricing engine. Pure, deterministic, no I/O.
 * Every number returned is traceable to inputs; nothing is defaulted from thin air.
 * If evidence is insufficient, functions return null and say why.
 */
export const FORMULA_VERSION = "1.0.0";

export type AdditionRule = {
  field: "usageRights" | "exclusivity" | "production" | "extraReels" | "extraStories" | "extraPosts";
  match: string;                       // value that triggers the rule ("*" for any non-zero quantity)
  type: "fixed" | "percent_of_base";   // fixed is per unit for deliverable fields
  value: number;
  evidence: string;                    // required: where this number comes from
};
export type Config = {
  minPersonalDeals: number; minSuggestedDeals: number; minMarketSample: number; minFactorSample: number;
  minPremiumSample: number; premiumPercentile: number; additionRules: AdditionRule[];
};
export const DEFAULT_CONFIG: Config = {
  minPersonalDeals: 3, minSuggestedDeals: 1, minMarketSample: 5, minFactorSample: 5,
  minPremiumSample: 8, premiumPercentile: 0.75, additionRules: [],
};

export type Reel = { views: number; reached?: number | null; likes: number; comments: number; shares: number; saves: number };
export type Deal = {
  brandName: string; brandCategory: string; actualFee: number; paidReelViews?: number | null;
  deliverables: "reel_only" | "bundle_fee_separated" | "bundle" | "barter";
  usageRights: string; exclusivity?: string; status: "completed" | "ongoing" | "cancelled"; hasScreenshot?: boolean;
};
export type BenchmarkDeal = {
  niche: string; followerBracket: string; performanceBracket: string; deliverableType: string;
  usageRights: string; exclusivity: string; fee: number; views: number; organicMedianViews?: number | null; eligible: boolean;
};
export type Segment = {
  niche: string; followerBracket: string; performanceBracket: string; deliverableType: string;
  usageRights: string; exclusivity: string;
};
export type Campaign = {
  brandCategory: string; usageRights: string; exclusivity: string; production: string;
  extraReels: number; extraStories: number; extraPosts: number;
};
export type AffinityInput = { categoryMatch: number; audienceRelevance: number; contentIntegration: number; audienceNeed: number };

// ---------- helpers ----------
export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
export function percentile(xs: number[], p: number): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b), i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
}
export const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
export const dealCPM = (fee: number, views: number) => (fee / views) * 1000;

export function followerBracket(n: number) {
  return n < 10_000 ? "<10K" : n < 50_000 ? "10K-50K" : n < 100_000 ? "50K-100K" : n < 500_000 ? "100K-500K" : n < 1_000_000 ? "500K-1M" : "1M+";
}
export function performanceBracket(rrm: number) {
  return rrm < 10_000 ? "<10K views" : rrm < 50_000 ? "10K-50K views" : rrm < 200_000 ? "50K-200K views" : rrm < 1_000_000 ? "200K-1M views" : "1M+ views";
}

// ---------- Step 1 ----------
export function calculateOrganicBaseline(reels: Reel[]) {
  const rrm = median(reels.map((r) => r.views));
  const rates = reels.filter((r) => r.views > 0).map((r) => (r.likes + r.comments + r.shares + r.saves) / r.views);
  return { recentReelMedian: rrm, medianEngagementRate: median(rates), reelCount: reels.length };
}
export function calculateBestReelPerformance(best: Reel | null, rrm: number | null) {
  if (!best) return { bestReelViews: null, ratio: null };
  return { bestReelViews: best.views, ratio: rrm && rrm > 0 ? round(best.views / rrm) : null };
}

// ---------- Step 2 ----------
export function calculatePersonalCPM(deals: Deal[], cfg: Config = DEFAULT_CONFIG) {
  const eligible: { brand: string; cpm: number; views: number }[] = [];
  const excluded: { brand: string; reason: string }[] = [];
  for (const d of deals) {
    let reason: string | null = null;
    if (d.status !== "completed") reason = "Deal not completed";
    else if (d.deliverables === "barter") reason = "Barter deals are not paid deals";
    else if (d.deliverables === "bundle") reason = "Bundle fee not separated per deliverable";
    else if (!(d.actualFee > 0)) reason = "No actual fee";
    else if (!d.paidReelViews || d.paidReelViews <= 0) reason = "Paid reel views missing";
    if (reason) excluded.push({ brand: d.brandName, reason });
    else eligible.push({ brand: d.brandName, cpm: dealCPM(d.actualFee, d.paidReelViews!), views: d.paidReelViews! });
  }
  const reliable = eligible.length >= cfg.minPersonalDeals;
  const allEvidenced = eligible.length > 0 && deals.filter((d) => eligible.some((e) => e.brand === d.brandName)).every((d) => d.hasScreenshot);
  return {
    eligibleCount: eligible.length, excludedCount: excluded.length, excluded, reliable,
    medianCpm: eligible.length ? round(median(eligible.map((e) => e.cpm))!) : null,
    medianViews: eligible.length ? Math.round(median(eligible.map((e) => e.views))!) : null,
    evidenceStatus: allEvidenced ? "screenshot_provided" : "self_reported",
  };
}

// ---------- Step 3 ----------
const comparable = (b: BenchmarkDeal, s: Segment) =>
  b.eligible && b.niche === s.niche && b.followerBracket === s.followerBracket && b.performanceBracket === s.performanceBracket &&
  b.deliverableType === s.deliverableType && b.usageRights === s.usageRights && b.exclusivity === s.exclusivity && b.fee > 0 && b.views > 0;

export function calculateMarketCPM(bench: BenchmarkDeal[], seg: Segment, cfg: Config = DEFAULT_CONFIG) {
  const cpms = bench.filter((b) => comparable(b, seg)).map((b) => dealCPM(b.fee, b.views));
  const reliable = cpms.length >= cfg.minMarketSample;
  return {
    sampleSize: cpms.length, reliable,
    medianCpm: reliable ? round(median(cpms)!) : null,
    upperCpm: cpms.length >= cfg.minPremiumSample ? round(percentile(cpms, cfg.premiumPercentile)!) : null,
  };
}
/** Sponsored Performance Factor = median(paid views / organic median) over comparable benchmark deals that recorded both. */
export function calculateSponsoredPerformanceFactor(bench: BenchmarkDeal[], seg: Segment, cfg: Config = DEFAULT_CONFIG) {
  const ratios = bench.filter((b) => comparable(b, seg) && b.organicMedianViews && b.organicMedianViews > 0).map((b) => b.views / b.organicMedianViews!);
  return { sampleSize: ratios.length, factor: ratios.length >= cfg.minFactorSample ? round(median(ratios)!, 3) : null };
}

// ---------- Step 4 ----------
export type Pathway = "A" | "B" | "C";
export function selectPricingPathway(
  personal: ReturnType<typeof calculatePersonalCPM>,
  market: ReturnType<typeof calculateMarketCPM>,
  factor: ReturnType<typeof calculateSponsoredPerformanceFactor>,
  cfg: Config = DEFAULT_CONFIG,
) {
  if (personal.eligibleCount >= cfg.minSuggestedDeals)
    return { pathway: "A" as Pathway, reasons: [personal.reliable
      ? `${personal.eligibleCount} eligible completed paid deals support a personal benchmark.`
      : `Based on only ${personal.eligibleCount} eligible paid deal(s). A firm benchmark needs ${cfg.minPersonalDeals}, so this is a suggested starting point.`] };
  const reasons = [`Only ${personal.eligibleCount} eligible paid deal(s); ${cfg.minPersonalDeals} needed for a personal benchmark.`];
  if (market.reliable && factor.factor !== null)
    return { pathway: "B" as Pathway, reasons: [...reasons, `${market.sampleSize} comparable market deals and ${factor.sampleSize} paired paid-vs-organic records support a market estimate.`] };
  if (!market.reliable) reasons.push(`Only ${market.sampleSize} comparable market deal(s); ${cfg.minMarketSample} needed.`);
  if (factor.factor === null) reasons.push(`Only ${factor.sampleSize} paired paid-vs-organic record(s); ${cfg.minFactorSample} needed to derive a sponsored performance factor.`);
  return { pathway: "C" as Pathway, reasons };
}

// ---------- Steps 5-6 ----------
export function calculateExpectedSponsoredViews(p: Pathway, personal: ReturnType<typeof calculatePersonalCPM>, rrm: number | null, factor: number | null) {
  if (p === "A") return personal.medianViews;
  if (p === "B" && rrm !== null && factor !== null) return Math.round(rrm * factor);
  return null;
}
export const calculateBaseReelFee = (views: number | null, cpm: number | null) =>
  views !== null && cpm !== null ? round((views / 1000) * cpm) : null;

// ---------- Step 7 ----------
export const AFFINITY_WEIGHTS = [
  { key: "categoryMatch", label: "Brand category vs your primary niche", weight: 0.4 },
  { key: "audienceRelevance", label: "Relevance to your audience", weight: 0.25 },
  { key: "contentIntegration", label: "Natural fit in your existing content", weight: 0.2 },
  { key: "audienceNeed", label: "Relevance to audience needs and interests", weight: 0.15 },
] as const;
export function classifyAffinity(score: number) {
  return score >= 90 ? "Very High" : score >= 70 ? "High" : score >= 40 ? "Moderate" : score >= 20 ? "Low" : "Very Low";
}
export function calculateBrandAffinity(input: AffinityInput) {
  const components = AFFINITY_WEIGHTS.map((w) => {
    const score = Math.min(100, Math.max(0, input[w.key]));
    return { ...w, score, contribution: round(score * w.weight, 1) };
  });
  const score = round(components.reduce((s, c) => s + c.contribution, 0), 1);
  const top = [...components].sort((a, b) => b.contribution - a.contribution)[0];
  return { score, classification: classifyAffinity(score), components,
    explanation: `Score ${score}/100. Biggest contributor: "${top.label}" (${top.score}/100 × ${top.weight * 100}%). Shown as a negotiation indicator only; it does not change the price.` };
}

// ---------- Step 8 ----------
export function calculateCampaignAdditions(c: Campaign, base: number | null, cfg: Config = DEFAULT_CONFIG) {
  const items: { label: string; amount: number; evidence: string }[] = [];
  const unpriced: string[] = [];
  const checks: { field: AdditionRule["field"]; label: string; value: string | number; active: boolean }[] = [
    { field: "usageRights", label: `Usage rights: ${c.usageRights}`, value: c.usageRights, active: c.usageRights !== "none" },
    { field: "exclusivity", label: `Exclusivity: ${c.exclusivity}`, value: c.exclusivity, active: c.exclusivity !== "none" },
    { field: "production", label: `Production: ${c.production}`, value: c.production, active: c.production !== "standard" },
    { field: "extraReels", label: `${c.extraReels} additional reel(s)`, value: c.extraReels, active: c.extraReels > 0 },
    { field: "extraStories", label: `${c.extraStories} additional story frame(s)`, value: c.extraStories, active: c.extraStories > 0 },
    { field: "extraPosts", label: `${c.extraPosts} additional post(s)`, value: c.extraPosts, active: c.extraPosts > 0 },
  ];
  for (const ch of checks) {
    if (!ch.active) continue;
    const rule = cfg.additionRules.find((r) => r.field === ch.field && (r.match === "*" || r.match === String(ch.value)));
    if (!rule || (rule.type === "percent_of_base" && base === null)) { unpriced.push(ch.label); continue; }
    const qty = typeof ch.value === "number" ? ch.value : 1;
    const amount = rule.type === "fixed" ? rule.value * qty : (base! * rule.value) / 100;
    items.push({ label: ch.label, amount: round(amount), evidence: rule.evidence });
  }
  return { items, unpriced, total: round(items.reduce((s, i) => s + i.amount, 0)) };
}

// ---------- Step 9 ----------
export const calculateRecommendedCommercial = (base: number | null, additions: number) => (base === null ? null : round(base + additions));

export function calculatePricingConfidence(p: Pathway, personal: ReturnType<typeof calculatePersonalCPM>, market: ReturnType<typeof calculateMarketCPM>, calculable: boolean, cfg: Config = DEFAULT_CONFIG) {
  const cfg3 = cfg.minPersonalDeals;
  if (!calculable) return "Not enough data";
  if (p === "A") return personal.eligibleCount >= 5 ? "High" : personal.eligibleCount >= cfg3 ? "Medium" : "Low";
  if (p === "B") return market.sampleSize >= 20 ? "High" : "Medium";
  return "Low";
}

// ---------- Orchestrator ----------
export type PricingInput = {
  followerCount: number; primaryNiche: string; recentReels: Reel[]; bestReel: Reel | null; deals: Deal[];
  campaign: Campaign & { deliverableType: string }; affinity: AffinityInput; creatorMinimum?: number | null;
};
export function calculateCommercial(input: PricingInput, bench: BenchmarkDeal[], cfg: Config = DEFAULT_CONFIG) {
  const baseline = calculateOrganicBaseline(input.recentReels);
  const rrm = baseline.recentReelMedian;
  const best = calculateBestReelPerformance(input.bestReel, rrm);
  const seg: Segment = {
    niche: input.primaryNiche, followerBracket: followerBracket(input.followerCount),
    performanceBracket: performanceBracket(rrm ?? 0), deliverableType: input.campaign.deliverableType,
    usageRights: input.campaign.usageRights, exclusivity: input.campaign.exclusivity,
  };
  const personal = calculatePersonalCPM(input.deals, cfg);
  const market = calculateMarketCPM(bench, seg, cfg);
  const factor = calculateSponsoredPerformanceFactor(bench, seg, cfg);
  const { pathway, reasons } = selectPricingPathway(personal, market, factor, cfg);

  const applicableCpm = pathway === "A" ? personal.medianCpm : pathway === "B" ? market.medianCpm : null;
  const cpmSource = pathway === "A" ? "Your own completed paid deals" : pathway === "B" ? "Comparable market deals" : "None (insufficient evidence)";
  const expectedViews = calculateExpectedSponsoredViews(pathway, personal, rrm, factor.factor);
  const baseFee = calculateBaseReelFee(expectedViews, applicableCpm);
  const additions = calculateCampaignAdditions(input.campaign, baseFee, cfg);
  const recommended = calculateRecommendedCommercial(baseFee, additions.total);
  const affinity = calculateBrandAffinity(input.affinity);

  // Path C: organic views are a reference only. A range is shown only if a defensible market CPM exists.
  const indicativeRange = pathway === "C" && market.reliable && market.medianCpm !== null && rrm !== null
    ? { low: calculateBaseReelFee(rrm, market.medianCpm)!, high: best.bestReelViews ? calculateBaseReelFee(best.bestReelViews, market.medianCpm)! : null,
        note: "Provisional: organic views × market CPM. Not a sponsored-view estimate." } : null;

  const premium = expectedViews !== null && market.upperCpm !== null
    ? round(calculateBaseReelFee(expectedViews, market.upperCpm)! + additions.total) : null;
  const confidence = calculatePricingConfidence(pathway, personal, market, recommended !== null, cfg);

  const missing: string[] = [];
  if (recommended === null) missing.push("Enough comparable completed deals to set a CPM and sponsored views for your segment.");
  if (additions.unpriced.length) missing.push(`No evidence-backed price rule yet for: ${additions.unpriced.join("; ")}. Not included in the total; price these separately.`);
  if (pathway === "A" && !personal.reliable) missing.push(`A firmer personal benchmark needs ${cfg.minPersonalDeals} eligible deals; you have ${personal.eligibleCount}. This is a suggested number, not a firm rate.`);
  if (premium === null) missing.push(`Not enough upper-range comparable deals (need ${cfg.minPremiumSample}) to set a premium anchor.`);

  const breakdown: { label: string; value: string }[] = [
    { label: "Recent Reel Median (RRM)", value: rrm === null ? "-" : String(rrm) },
    { label: "Best reel ÷ RRM", value: best.ratio === null ? "-" : `${best.ratio}×` },
    { label: "Expected sponsored views", value: expectedViews === null ? "-" : String(expectedViews) },
    { label: "Applicable CPM (₹ per 1,000 views)", value: applicableCpm === null ? "-" : String(applicableCpm) },
    { label: "Base reel fee = views ÷ 1,000 × CPM", value: baseFee === null ? "-" : String(baseFee) },
    { label: "Campaign additions", value: String(additions.total) },
    { label: "Recommended = base + additions", value: recommended === null ? "-" : String(recommended) },
  ];

  return {
    formulaVersion: FORMULA_VERSION, pathway, pathwayReasons: reasons, segment: seg,
    baseline, best, personal, market, factor, expectedViews, applicableCpm, cpmSource, baseFee, additions,
    affinity, indicativeRange,
    minimumPrice: input.creatorMinimum ?? null,
    recommended, premium, confidence, missing, breakdown,
    assumptions: [
      "All figures are self-reported unless noted; screenshots are supporting evidence, not verification.",
      "Expected views use the median of your last 3 reels, not your best reel.",
      "Affinity is shown for negotiation context and does not alter the price.",
    ],
  };
}
export type PricingResult = ReturnType<typeof calculateCommercial>;
