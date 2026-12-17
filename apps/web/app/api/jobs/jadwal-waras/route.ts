import { timingSafeEqual } from "node:crypto";
import { readPlannerHistory, writePlannerResult } from "@/lib/jadwal/data";
import { calculatePlanner, dateKey, shiftDay } from "@/lib/jadwal/planner";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return Response.json({ error: "unavailable" }, { status: 503 });

  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const client = createSupabaseAdminClient();
  if (!client) return Response.json({ error: "unavailable" }, { status: 503 });

  const now = new Date();
  const date = shiftDay(dateKey(now), 1);
  const batchSize = 8;
  let after: string | null = null;
  let saved = 0;
  let skipped = 0;
  let failed = 0;

  while (true) {
    let query = client.from("consents").select("user_id").eq("purpose", "health").eq("granted", true)
      .order("user_id").limit(batchSize);
    if (after) query = query.gt("user_id", after);
    const page = await query.returns<{ user_id: string }[]>();
    if (page.error) return Response.json({ date, saved, skipped, failed, error: "read_failed" }, { status: 503 });
    if (!page.data.length) break;

    const results = await Promise.allSettled(page.data.map(async ({ user_id: userId }) => {
      const history = await readPlannerHistory(client, userId, now);
      if (!history) return false;
      const result = calculatePlanner(history, date, now);
      if (!result.plan && !result.prediction) return false;
      return writePlannerResult(client, userId, date, now, result);
    }));
    for (const result of results) {
      if (result.status === "rejected") failed++;
      else if (result.value) saved++;
      else skipped++;
    }
    after = page.data[page.data.length - 1]!.user_id;
  }

  return Response.json({ date, saved, skipped, failed }, { status: failed ? 503 : 200 });
}
