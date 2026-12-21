import { describe, it, expect } from "vitest";
import * as E from "./engine";

const reel = (views: number): E.Reel => ({ views, likes: 10, comments: 1, shares: 2, saves: 3 });
const deal = (fee: number, views: number | null, o: Partial<E.Deal> = {}): E.Deal => ({
  brandName: "B" + fee, brandCategory: "Finance", actualFee: fee, paidReelViews: views, deliverables: "reel_only",
  usageRights: "none", status: "completed", ...o });
const camp = { brandCategory: "Finance", usageRights: "none", exclusivity: "none", production: "standard", extraReels: 0, extraStories: 0, extraPosts: 0, deliverableType: "reel" };
const aff = { categoryMatch: 100, audienceRelevance: 100, contentIntegration: 100, audienceNeed: 100 };
const base = { followerCount: 60_000, primaryNiche: "Finance", recentReels: [reel(10000), reel(20000), reel(30000)], bestReel: reel(60000), campaign: camp, affinity: aff };
const bench = (n: number, withOrganic = true): E.BenchmarkDeal[] =>
  Array.from({ length: n }, (_, i) => ({ niche: "Finance", followerBracket: "50K-100K", performanceBracket: "10K-50K views", deliverableType: "reel",
    usageRights: "none", exclusivity: "none", fee: 10000 + i * 1000, views: 20000, organicMedianViews: withOrganic ? 10000 : null, eligible: true }));

describe("basics", () => {
  it("median", () => { expect(E.median([3, 1, 2])).toBe(2); expect(E.median([1, 2, 3, 4])).toBe(2.5); expect(E.median([])).toBeNull(); });
  it("baseline uses median of 3 and best-reel ratio", () => {
    const b = E.calculateOrganicBaseline(base.recentReels);
    expect(b.recentReelMedian).toBe(20000);
    expect(E.calculateBestReelPerformance(base.bestReel, 20000).ratio).toBe(3);
  });
  it("affinity weights and classification", () => {
    expect(E.calculateBrandAffinity(aff).score).toBe(100);
    expect(E.calculateBrandAffinity({ categoryMatch: 0, audienceRelevance: 0, contentIntegration: 0, audienceNeed: 0 }).classification).toBe("Very Low");
    expect(E.calculateBrandAffinity({ categoryMatch: 100, audienceRelevance: 0, contentIntegration: 0, audienceNeed: 0 }).score).toBe(40);
    expect(E.classifyAffinity(89)).toBe("High"); expect(E.classifyAffinity(90)).toBe("Very High"); expect(E.classifyAffinity(19)).toBe("Very Low");
  });
});

describe("personal CPM", () => {
  it("excludes barter, bundles, incomplete, missing views", () => {
    const p = E.calculatePersonalCPM([deal(1, 1000, { deliverables: "barter" }), deal(2, 1000, { deliverables: "bundle" }), deal(3, 1000, { status: "ongoing" }), deal(4, null), deal(5000, 50000)]);
    expect(p.eligibleCount).toBe(1); expect(p.excludedCount).toBe(4); expect(p.reliable).toBe(false);
  });
  it("median CPM when reliable", () => {
    const p = E.calculatePersonalCPM([deal(5000, 50000), deal(8000, 50000), deal(20000, 50000)]);
    expect(p.reliable).toBe(true); expect(p.medianCpm).toBe(160);
  });
});

describe("pathways", () => {
  it("A: personal history", () => {
    const r = E.calculateCommercial({ ...base, deals: [deal(5000, 50000), deal(8000, 50000), deal(20000, 50000)] }, []);
    expect(r.pathway).toBe("A"); expect(r.expectedViews).toBe(50000); expect(r.baseFee).toBe(8000); expect(r.recommended).toBe(8000);
    expect(r.premium).toBeNull();
  });
  it("A (provisional): one eligible deal gives a suggested number with Low confidence", () => {
    const r = E.calculateCommercial({ ...base, deals: [deal(10000, 50000)] }, []);
    expect(r.pathway).toBe("A"); expect(r.recommended).toBe(10000); expect(r.confidence).toBe("Low");
    expect(r.missing.join(" ")).toContain("suggested number");
  });
  it("B: market benchmark with derived factor", () => {
    const r = E.calculateCommercial({ ...base, deals: [] }, bench(10));
    expect(r.pathway).toBe("B"); expect(r.factor.factor).toBe(2); expect(r.expectedViews).toBe(40000);
    expect(r.recommended).toBe(r.baseFee); expect(r.premium).not.toBeNull(); expect(r.premium!).toBeGreaterThanOrEqual(r.recommended!);
  });
  it("C: indicative range when market CPM exists but no factor", () => {
    const r = E.calculateCommercial({ ...base, deals: [] }, bench(6, false));
    expect(r.pathway).toBe("C"); expect(r.recommended).toBeNull(); expect(r.indicativeRange).not.toBeNull(); expect(r.confidence).toBe("Not enough data");
  });
  it("C: no number at all when market data is missing", () => {
    const r = E.calculateCommercial({ ...base, deals: [] }, []);
    expect(r.pathway).toBe("C"); expect(r.recommended).toBeNull(); expect(r.indicativeRange).toBeNull(); expect(r.applicableCpm).toBeNull();
  });
  it("ignores excluded and non-comparable benchmark records", () => {
    const b = bench(10).map((x) => ({ ...x, eligible: false }));
    expect(E.calculateMarketCPM(b, E.calculateCommercial({ ...base, deals: [] }, []).segment).reliable).toBe(false);
  });
});

describe("campaign additions", () => {
  const c = { ...camp, usageRights: "paid_ads_3m" };
  it("never invents prices: unpriced without a rule", () => {
    const a = E.calculateCampaignAdditions(c, 10000);
    expect(a.total).toBe(0); expect(a.unpriced).toHaveLength(1);
  });
  it("applies evidence-backed admin rules", () => {
    const cfg = { ...E.DEFAULT_CONFIG, additionRules: [{ field: "usageRights" as const, match: "paid_ads_3m", type: "percent_of_base" as const, value: 50, evidence: "n=12 deals" }] };
    expect(E.calculateCampaignAdditions(c, 10000, cfg).total).toBe(5000);
  });
});
