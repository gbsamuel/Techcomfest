/**
 * Handler HTTP standar (Web Request/Response) — langsung dipakai Next.js App Router.
 *
 * app/api/chat/route.ts (contoh untuk C):
 *   import { handleChat, geminiFromEnv } from "@narik-waras/kawan-waras";
 *   export async function POST(req: Request) {
 *     const store = await storeForUser(req);        // C: Supabase ber-RLS milik pengguna login; null = belum login
 *     if (!store) return new Response("Unauthorized", { status: 401 });
 *     // C: batasi jumlah pesan per pengguna per hari di sini (kuota Gemini gratis)
 *     return handleChat(req, { store, llm: geminiFromEnv() });
 *   }
 *
 * app/api/chat/confirm/route.ts:
 *   export async function POST(req: Request) { … return handleConfirm(req, { store }); }
 */
import { confirmAction, runChat, type ChatDeps } from "./orchestrator";
import { ToolArgError } from "./tools";

const MAX_BODY_BYTES = 32_000;

async function readJson(req: Request): Promise<unknown> {
  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) throw new ToolArgError("permintaan terlalu besar");
  try {
    return JSON.parse(raw);
  } catch {
    throw new ToolArgError("JSON tidak valid");
  }
}

const bad = (e: unknown) =>
  Response.json({ error: e instanceof ToolArgError ? e.message : "permintaan tidak valid" }, { status: 400 });

/** Body: `{ messages: ChatMessage[] }` → `ChatReply`. */
export async function handleChat(req: Request, deps: ChatDeps): Promise<Response> {
  let body: unknown;
  try {
    body = await readJson(req);
  } catch (e) {
    return bad(e);
  }
  try {
    const reply = await runChat((body as { messages?: unknown })?.messages as never, deps);
    return Response.json(reply);
  } catch (e) {
    if (e instanceof ToolArgError) return bad(e);
    throw e;
  }
}

/** Body: `{ action: WriteAction }` → `{ ok, message | error }`. */
export async function handleConfirm(req: Request, deps: Pick<ChatDeps, "store" | "now" | "timeZone">): Promise<Response> {
  let body: unknown;
  try {
    body = await readJson(req);
  } catch (e) {
    return bad(e);
  }
  const res = await confirmAction((body as { action?: unknown })?.action, deps);
  return Response.json(res, { status: res.ok ? 200 : 400 });
}
