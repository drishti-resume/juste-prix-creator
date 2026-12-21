"use client";
import { AFFINITY_WEIGHTS, calculateBrandAffinity, type AffinityInput } from "@/lib/pricing/engine";
const LEVELS = [[100, "Direct fit"], [75, "Close fit"], [50, "Partial fit"], [25, "Weak fit"], [0, "No connection"]] as const;
const QUESTIONS: Record<keyof AffinityInput, string> = {
  categoryMatch: "How close is the brand's category to your primary niche?",
  audienceRelevance: "Would your followers plausibly buy or use this brand?",
  contentIntegration: "Could this sit naturally among the content you already make?",
  audienceNeed: "Does it answer something your audience regularly asks for or cares about?",
};
export const EMPTY_AFFINITY: AffinityInput = { categoryMatch: 50, audienceRelevance: 50, contentIntegration: 50, audienceNeed: 50 };

export function AffinityScale({ score, classification }: { score: number; classification: string }) {
  return (
    <div>
      <div className="flex items-end justify-between"><span className="text-3xl font-semibold text-pink-accent">{score}</span><span className="text-sm font-medium text-green">{classification}</span></div>
      <div className="mt-2 h-3 overflow-hidden rounded-full bg-pink-soft"><div className="h-full rounded-full bg-pink-accent" style={{ width: `${score}%` }} /></div>
    </div>
  );
}
export default function AffinityPanel({ value, onChange }: { value: AffinityInput; onChange: (v: AffinityInput) => void }) {
  const r = calculateBrandAffinity(value);
  return (
    <div className="space-y-4">
      {AFFINITY_WEIGHTS.map((w) => (
        <div key={w.key}>
          <label className="label">{QUESTIONS[w.key]} <span className="text-pink-accent">({w.weight * 100}% weight)</span></label>
          <select className="input" value={value[w.key]} onChange={(e) => onChange({ ...value, [w.key]: Number(e.target.value) })}>
            {LEVELS.map(([v, l]) => <option key={v} value={v}>{l} ({v})</option>)}
          </select>
        </div>
      ))}
      <div className="rounded-2xl bg-pink-soft p-4"><AffinityScale score={r.score} classification={r.classification} /><p className="mt-3 text-xs text-mute">{r.explanation}</p></div>
    </div>
  );
}
