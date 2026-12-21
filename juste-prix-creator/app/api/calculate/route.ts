import { NextResponse } from "next/server";
import { z } from "zod";
import { calculateCommercial, DEFAULT_CONFIG, FORMULA_VERSION, type BenchmarkDeal, type Config } from "@/lib/pricing/engine";
import { isConfigured, serviceClient } from "@/lib/supabase/server";

const n = z.coerce.number().min(0).finite();
const reel = z.object({ views: n, reached: n.nullish(), likes: n, comments: n, shares: n, saves: n });
const schema = z.object({
  creator: z.object({ handle: z.string().trim().min(1).max(60), followers: z.coerce.number().int().positive(), primaryNiche: z.string().min(1),
    secondaryNiche: z.string().optional(), language: z.string().min(1), geography: z.string().optional(), broadcastMembers: n.nullish() }),
  recentReels: z.array(reel).length(3),
  bestReel: reel,
  bestIsSameAsRecent: z.boolean(),
  deals: z.array(z.object({ brandName: z.string().min(1), brandCategory: z.string().min(1), actualFee: n,
    paidReelViews: z.coerce.number().int().positive().nullish(),
    deliverables: z.enum(["reel_only", "bundle_fee_separated", "bundle", "barter"]), usageRights: z.string(), exclusivity: z.string().optional(),
    status: z.enum(["completed", "ongoing", "cancelled"]), hasScreenshot: z.boolean().optional() })).max(30),
  campaign: z.object({ brandName: z.string().min(1), brandCategory: z.string().min(1), description: z.string().min(1), deliverableType: z.string().default("reel"),
    extraReels: n, extraStories: n, extraPosts: n, usageRights: z.string(), exclusivity: z.string(), production: z.string(),
    productionNotes: z.string().min(1), duration: z.string().min(1) }),
  affinity: z.object({ categoryMatch: n.max(100), audienceRelevance: n.max(100), contentIntegration: n.max(100), audienceNeed: n.max(100) }),
  creatorMinimum: n.nullish(),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please check your entries.", issues: parsed.error.flatten() }, { status: 400 });
  const d = parsed.data;
  const bestReel = d.bestReel;

  let bench: BenchmarkDeal[] = [], cfg: Config = DEFAULT_CONFIG, db = isConfigured() ? serviceClient() : null;
  if (db) {
    const [{ data: rows }, { data: fv }] = await Promise.all([
      db.from("benchmark_deals").select("*").eq("eligibility_status", "eligible").eq("creator_niche", d.creator.primaryNiche),
      db.from("formula_versions").select("config").eq("version", FORMULA_VERSION).maybeSingle(),
    ]);
    bench = (rows ?? []).map((r) => ({ niche: r.creator_niche, followerBracket: r.follower_bracket, performanceBracket: r.organic_performance_bracket,
      deliverableType: r.deliverable_type, usageRights: r.usage_rights, exclusivity: r.exclusivity, fee: Number(r.actual_fee),
      views: r.paid_reel_views, organicMedianViews: r.organic_median_views, eligible: true }));
    if (fv?.config) cfg = { ...DEFAULT_CONFIG, ...(fv.config as Partial<Config>) };
  }

  const input = {
    followerCount: d.creator.followers, primaryNiche: d.creator.primaryNiche, recentReels: d.recentReels, bestReel,
    deals: d.deals.map((x) => ({ ...x, exclusivity: x.exclusivity ?? "none" })),
    campaign: { ...d.campaign }, affinity: d.affinity, creatorMinimum: d.creatorMinimum ?? null,
  };
  const result = calculateCommercial(input, bench, cfg);

  if (!db) return NextResponse.json({ result, persisted: false, notice: "Supabase is not configured, so this calculation was NOT saved." });

  const { data: sub, error } = await db.from("creator_submissions").insert({
    instagram_handle: d.creator.handle.replace(/^@/, ""), follower_count: d.creator.followers, primary_niche: d.creator.primaryNiche,
    secondary_niche: d.creator.secondaryNiche || null, content_language: d.creator.language, audience_geography: d.creator.geography || null,
    broadcast_members: d.creator.broadcastMembers ?? null }).select("id").single();
  if (error || !sub) return NextResponse.json({ result, persisted: false, notice: "Calculated, but saving failed." }, { status: 200 });

  const reelRow = (r: typeof bestReel, type: string) => ({ submission_id: sub.id, reel_type: type, views: r.views, accounts_reached: r.reached ?? null, likes: r.likes, comments: r.comments, shares: r.shares, saves: r.saves });
  const writes = await Promise.all([
    db.from("reel_performance").insert([...d.recentReels.map((r, i) => reelRow(r, `recent_organic_${i + 1}`)), reelRow(bestReel, d.bestIsSameAsRecent ? "best_30_days_same_as_recent" : "best_30_days")]),
    d.deals.length ? db.from("commercial_history").insert(d.deals.map((x) => ({ submission_id: sub.id, brand_name: x.brandName, brand_category: x.brandCategory,
      actual_fee: x.actualFee, paid_reel_views: x.paidReelViews ?? null, deliverables: x.deliverables, usage_rights: x.usageRights, exclusivity: x.exclusivity ?? null,
      completion_status: x.status, evidence_status: x.hasScreenshot ? "screenshot_provided" : "self_reported" }))) : Promise.resolve({ error: null }),
    db.from("campaign_requests").insert({ submission_id: sub.id, brand_name: d.campaign.brandName, brand_category: d.campaign.brandCategory,
      campaign_description: d.campaign.description, deliverables: { type: d.campaign.deliverableType, extraReels: d.campaign.extraReels, extraStories: d.campaign.extraStories, extraPosts: d.campaign.extraPosts },
      usage_rights: d.campaign.usageRights, exclusivity: d.campaign.exclusivity, production_requirements: `${d.campaign.production}: ${d.campaign.productionNotes}`,
      campaign_duration: d.campaign.duration, creator_minimum_fee: d.creatorMinimum ?? null }),
    db.from("pricing_calculations").insert({ submission_id: sub.id, expected_sponsored_views: result.expectedViews, personal_cpm: result.personal.medianCpm,
      market_cpm: result.market.medianCpm, applicable_cpm: result.applicableCpm, base_reel_fee: result.baseFee, affinity_score: result.affinity.score,
      affinity_classification: result.affinity.classification, campaign_additions: result.additions.total, minimum_price: result.minimumPrice,
      recommended_price: result.recommended, premium_quote: result.premium, pricing_pathway: result.pathway, confidence_level: result.confidence,
      formula_version: result.formulaVersion, calculation_explanation: result, input_snapshot: { input, config: cfg, benchmarkRecordsConsidered: bench.length } }),
  ]);
  const failed = writes.some((w) => w.error);
  return NextResponse.json({ result, persisted: !failed, notice: failed ? "Calculated, but part of the save failed." : undefined });
}
