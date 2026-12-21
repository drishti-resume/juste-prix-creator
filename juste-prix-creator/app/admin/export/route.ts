import { requireAdmin, serviceClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
export async function GET() {
  await requireAdmin();
  const { data } = await serviceClient().from("benchmark_deals").select("*");
  const rows = data ?? [];
  const cols = rows.length ? Object.keys(rows[0]) : ["id"];
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => esc((r as Record<string, unknown>)[c])).join(","))].join("\n");
  return new Response(csv, { headers: { "Content-Type": "text/csv", "Content-Disposition": "attachment; filename=benchmark_deals.csv" } });
}
