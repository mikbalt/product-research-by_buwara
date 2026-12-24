import { serverSupabase } from "@/lib/supabase/server";

// Reading cookies makes this handler dynamic, so it is never cached or prerendered.
// shortcut: a read may not count as activity for Supabase's pause check; if the project still pauses, switch to a heartbeat write.
export async function GET() {
  const { error } = await (await serverSupabase()).rpc("collage_is_public");
  return Response.json({ ok: !error }, { status: error ? 500 : 200 });
}
