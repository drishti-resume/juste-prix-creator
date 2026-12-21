"use client";
import { useState } from "react";
import AffinityPanel, { EMPTY_AFFINITY } from "@/components/AffinityPanel";
export default function Page() {
  const [a, setA] = useState(EMPTY_AFFINITY);
  return (
    <div className="max-w-xl space-y-5">
      <h1 className="text-3xl font-semibold text-green-deep">Brand Affinity Checker</h1>
      <p className="text-sm text-mute">See how well a brand fits you before you talk price. This checker doesn't save anything.</p>
      <div className="card"><AffinityPanel value={a} onChange={setA} /></div>
    </div>
  );
}
