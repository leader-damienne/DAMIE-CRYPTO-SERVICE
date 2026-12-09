// Vérifie une pub récompensée Pi puis crédite 0,01 PI (max 5 / jour).
// Deploy: supabase functions deploy pi-ads --no-verify-jwt
// Secret: PI_API_KEY (app dont le domaine est dans le Pi Ad Network).
//         PI_A2U_API_KEY est essayée seulement si PI_API_KEY refuse l’annonce.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const PI_API_BASE = Deno.env.get("PI_API_BASE") || "https://api.minepi.com";
const PI_API_KEY = String(Deno.env.get("PI_API_KEY") || "").trim();
const PI_A2U_KEY = String(Deno.env.get("PI_A2U_API_KEY") || "").trim();
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";
const REWARD = 0.01;
const DAILY_CAP = 5;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

async function getUser(req: Request) {
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const userClient = createClient(SUPABASE_URL, ANON_KEY || SERVICE_KEY, {
    global: { headers: { Authorization: auth } },
  });
  const { data, error } = await userClient.auth.getUser();
  if (error || !data?.user) return null;
  return data.user;
}

async function piStatus(adId: string, key: string) {
  const res = await fetch(
    PI_API_BASE + "/v2/ads_network/status/" + encodeURIComponent(adId),
    { headers: { Authorization: "Key " + key } },
  );
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = JSON.parse(text);
  } catch (_e) {
    data = {};
  }
  return { ok: res.ok, status: res.status, data };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, error: "POST uniquement" }, 405);

  const user = await getUser(req);
  if (!user) return json({ ok: false, error: "Connectez-vous avec Pi." }, 401);

  let body: { adId?: string } = {};
  try {
    body = await req.json();
  } catch (_e) {
    body = {};
  }
  const adId = String(body.adId || "").trim();
  if (!adId || adId.length > 200) {
    return json({ ok: false, error: "Identifiant de publicité manquant." }, 400);
  }

  const keys = [PI_API_KEY, PI_A2U_KEY].filter((k, i, arr) => k && arr.indexOf(k) === i);
  if (!keys.length) {
    return json({ ok: false, error: "Clé serveur Pi absente. Aucun PI crédité." }, 503);
  }

  let granted = false;
  for (const key of keys) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const checked = await piStatus(adId, key);
      const ack = String(checked.data.mediator_ack_status || "");
      if (checked.ok && ack === "granted") {
        granted = true;
        break;
      }
      if (checked.ok && (ack === "revoked" || ack === "failed")) break;
      if (!checked.ok && checked.status !== 404) break;
      await new Promise((r) => setTimeout(r, 1500));
    }
    if (granted) break;
  }
  if (!granted) {
    return json({ ok: false, error: "Pi n’a pas confirmé cette publicité. Aucun PI crédité." }, 409);
  }

  const db = createClient(SUPABASE_URL, SERVICE_KEY);
  const paymentId = "ad:" + adId;
  const { data: existing, error: existErr } = await db
    .from("transactions")
    .select("id")
    .eq("user_id", user.id)
    .filter("meta->>payment_id", "eq", paymentId)
    .limit(1);
  if (existErr) return json({ ok: false, error: "Vérification du crédit impossible." }, 500);
  if (existing && existing.length) {
    return json({ ok: true, already: true, amount: REWARD });
  }

  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  const { count, error: countErr } = await db
    .from("transactions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .gte("created_at", since.toISOString())
    .filter("meta->>payment_id", "like", "ad:%");
  if (countErr) return json({ ok: false, error: "Vérification du quota impossible." }, 500);
  if ((count || 0) >= DAILY_CAP) {
    return json({ ok: false, error: "Limite atteinte : 5 publicités récompensées par jour." }, 429);
  }

  const { data, error } = await db.rpc("dcs_credit_pi_from_payment", {
    p_user: user.id,
    p_amount: REWARD,
    p_payment_id: paymentId,
    p_txid: "pi-ad",
  });
  if (error) return json({ ok: false, error: "Crédit impossible." }, 500);
  await db
    .from("transactions")
    .update({ type: "Pub Pi", detail: "Publicité Pi récompensée" })
    .eq("user_id", user.id)
    .filter("meta->>payment_id", "eq", paymentId);

  return json({
    ok: true,
    already: data?.already === true,
    amount: REWARD,
  });
});
