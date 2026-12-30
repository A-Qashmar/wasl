// Scholarship office only: records the invite, then Supabase emails the join link.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin": Deno.env.get("SITE_URL")!, "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info" };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = Deno.env.get("SUPABASE_URL")!;
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: role } = await asUser.rpc("my_role");
  if (role !== "admin" && role !== "owner") return reply(403, { error: "not allowed" });
  const { name, email, gender, level, major } = await req.json();
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const row = { email: String(email).trim().toLowerCase(), full_name: String(name).trim(), role: "student", gender, level, major: String(major ?? "").trim() };
  const saved = await admin.from("invites").insert(row);
  if (saved.error) return reply(400, { error: saved.error.message });
  const sent = await admin.auth.admin.inviteUserByEmail(row.email, { redirectTo: Deno.env.get("SITE_URL") });
  if (sent.error) return reply(400, { error: sent.error.message });
  return reply(200, { ok: true });
});
