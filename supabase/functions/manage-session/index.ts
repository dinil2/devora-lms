import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: "Invalid token" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const action = body?.action === "heartbeat" ? "heartbeat" : "register";
    const sessionToken = typeof body?.sessionToken === "string" ? body.sessionToken : "";
    const deviceLabel = typeof body?.deviceLabel === "string" ? body.deviceLabel.slice(0, 80) : "Web Browser";

    if (sessionToken.length < 10) {
      return new Response(JSON.stringify({ error: "Invalid session token" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const { data: profile } = await admin
      .from("profiles")
      .select("id, tenant_id, role, is_active")
      .eq("id", userData.user.id)
      .maybeSingle();

    if (!profile || !profile.is_active) {
      return new Response(JSON.stringify({ valid: false, reason: "ACCOUNT_INACTIVE" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const tokenHash = await sha256Hex(sessionToken);
    const nowIso = new Date().toISOString();

    await admin.from("profiles").update({ last_seen_at: nowIso }).eq("id", profile.id);

    if (action === "register") {
      // Single active session enforcement for students: deactivate all older sessions
      if (profile.role === "student") {
        await admin
          .from("active_sessions")
          .update({ is_active: false })
          .eq("user_id", profile.id)
          .eq("is_active", true);
      }

      await admin.from("active_sessions").insert({
        tenant_id: profile.tenant_id,
        user_id: profile.id,
        session_token_hash: tokenHash,
        device_label: deviceLabel,
        user_agent: (req.headers.get("user-agent") ?? "").slice(0, 240),
        is_active: true,
        last_heartbeat_at: nowIso,
      });

      return new Response(JSON.stringify({ valid: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Heartbeat check
    const { data: existing } = await admin
      .from("active_sessions")
      .select("id, is_active")
      .eq("user_id", profile.id)
      .eq("session_token_hash", tokenHash)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!existing || !existing.is_active) {
      return new Response(JSON.stringify({ valid: false, reason: "SESSION_REPLACED" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    await admin
      .from("active_sessions")
      .update({ last_heartbeat_at: nowIso })
      .eq("id", existing.id);

    return new Response(JSON.stringify({ valid: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Internal error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
