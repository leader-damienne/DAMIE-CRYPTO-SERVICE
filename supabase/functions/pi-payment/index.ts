// Supabase Edge Function — handshake paiements Pi Network
// Deploy: supabase functions deploy pi-payment --no-verify-jwt
// Secrets: PI_API_KEY, SUPABASE_SERVICE_ROLE_KEY (auto), SUPABASE_URL (auto)

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const PI_API_BASE = Deno.env.get("PI_API_BASE") || "https://api.minepi.com";
/*
 * Dépôts U2A = app Mainnet kpjr (appdcs.com) → PI_API_KEY.
 * PI_A2U_API_KEY = Testnet zasv pour A2U (pi-a2u) uniquement.
 * Ne jamais préférer la clé Testnet ici : approve Mainnet → 404 / payment_not_found.
 */
function normalizeServerApiKey(raw: string) {
  let key = String(raw || "").trim();
  if (/^["'].*["']$/.test(key)) key = key.slice(1, -1).trim();
  if (/^Key\s+/i.test(key)) key = key.replace(/^Key\s+/i, "").trim();
  return key;
}

type ResolvedKey = {
  key: string;
  source: string;
  network: "mainnet" | "testnet";
};

function readTestnetKey(): ResolvedKey | null {
  const key =
    normalizeServerApiKey(Deno.env.get("PI_A2U_API_KEY") || "") ||
    normalizeServerApiKey(Deno.env.get("PI_API_KEY_TESTNET") || "") ||
    normalizeServerApiKey(Deno.env.get("PI_A2U_API_KEY_TESTNET") || "");
  if (!key) return null;
  const source = Deno.env.get("PI_A2U_API_KEY")
    ? "PI_A2U_API_KEY"
    : Deno.env.get("PI_API_KEY_TESTNET")
      ? "PI_API_KEY_TESTNET"
      : "PI_A2U_API_KEY_TESTNET";
  return { key, source, network: "testnet" };
}

function readMainnetKey(): ResolvedKey | null {
  const key =
    normalizeServerApiKey(Deno.env.get("PI_API_KEY") || "") ||
    normalizeServerApiKey(Deno.env.get("PI_NETWORK_API_KEY") || "") ||
    normalizeServerApiKey(Deno.env.get("PI_A2U_API_KEY_MAINNET") || "");
  if (!key) return null;
  const source = Deno.env.get("PI_API_KEY")
    ? "PI_API_KEY"
    : Deno.env.get("PI_NETWORK_API_KEY")
      ? "PI_NETWORK_API_KEY"
      : "PI_A2U_API_KEY_MAINNET";
  return { key, source, network: "mainnet" };
}

/**
 * Choisit la clé d’approve/complete.
 * - network=testnet|sandbox → PI_A2U_API_KEY (zasv / Netlify)
 * - network=mainnet ou vide → PI_API_KEY (kpjr / appdcs.com)
 * Jamais de fallback silencieux Testnet→Mainnet (sinon dépôt Netlify → 404).
 */
function resolvePaymentApiKey(networkHint: string): ResolvedKey {
  const wantTestnet =
    networkHint === "testnet" ||
    networkHint === "sandbox" ||
    networkHint === "piapps";
  if (wantTestnet) {
    const testnet = readTestnetKey();
    if (testnet) return testnet;
    return { key: "", source: "", network: "testnet" };
  }
  const mainnet = readMainnetKey();
  if (mainnet) return mainnet;
  return { key: "", source: "", network: "mainnet" };
}

function alternatePaymentKey(primary: ResolvedKey): ResolvedKey | null {
  if (primary.network === "testnet") return readMainnetKey();
  return readTestnetKey();
}

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

class PiApiHttpError extends Error {
  status: number;
  apiMsg: string;
  constructor(status: number, apiMsg: string, message: string) {
    super(message);
    this.status = status;
    this.apiMsg = apiMsg;
  }
}

function isPaymentNotFoundError(err: unknown): boolean {
  if (err instanceof PiApiHttpError) {
    return (
      err.status === 404 ||
      /payment_not_found|not_found/i.test(err.apiMsg || err.message)
    );
  }
  const msg = err instanceof Error ? err.message : String(err || "");
  return /payment_not_found|Pi API 404|HTTP 404/i.test(msg);
}

/** Retry l’autre réseau aussi sur HTTP 400 (souvent mauvaise clé / mauvais état). */
function shouldRetryOtherNetwork(err: unknown): boolean {
  if (isPaymentNotFoundError(err)) return true;
  if (err instanceof PiApiHttpError) {
    return err.status === 400 || /Pi API 400/i.test(err.message);
  }
  return /Pi API 400|\b400\b/i.test(
    err instanceof Error ? err.message : String(err || "")
  );
}

/** Erreurs Pi où le paiement n’est plus bloquant pour le client. */
function isBenignCancelError(msg: string): boolean {
  return /cancelled|already_completed|forbidden|not_found|payment_not_found|already completed|no longer|invalid_state|invalid state/i.test(
    msg
  );
}

async function piFetchOnce(
  path: string,
  method = "GET",
  body?: Record<string, unknown>,
  apiKey = "",
  keyNetwork: "mainnet" | "testnet" = "mainnet"
) {
  if (!apiKey) {
    throw new Error(
      keyNetwork === "testnet"
        ? "Clé Pi Testnet manquante. Ajoutez PI_A2U_API_KEY (Server API Key Testnet zasv) dans Supabase → Secrets."
        : "Clé Pi Mainnet manquante. Ajoutez PI_API_KEY (Server API Key Mainnet kpjr) dans Supabase → Secrets."
    );
  }
  const res = await fetch(`${PI_API_BASE}/v2${path}`, {
    method,
    headers: {
      Authorization: `Key ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    const apiMsg =
      (data as { error?: string; message?: string }).error ||
      (data as { message?: string }).message ||
      `Pi API ${res.status}`;
    if (res.status === 401 || res.status === 403) {
      throw new PiApiHttpError(
        res.status,
        String(apiMsg),
        "Clé Pi refusée (" +
          apiMsg +
          "). Vérifiez PI_API_KEY (Mainnet kpjr) ou PI_A2U_API_KEY (Testnet zasv), puis redéployez pi-payment."
      );
    }
    if (
      res.status === 404 ||
      /payment_not_found|not_found/i.test(String(apiMsg))
    ) {
      throw new PiApiHttpError(
        res.status,
        String(apiMsg),
        "payment_not_found (HTTP " +
          res.status +
          ", réseau " +
          keyNetwork +
          ") : mauvaise clé pour ce paiement. " +
          "Netlify/Testnet → PI_A2U_API_KEY ; appdcs.com/Mainnet → PI_API_KEY."
      );
    }
    throw new PiApiHttpError(res.status, String(apiMsg), String(apiMsg));
  }
  return data;
}

/**
 * Appel Pi avec retry sur l’autre réseau si payment_not_found
 * (clients sans hint network, ou cache front pré-b42).
 */
async function piFetch(
  path: string,
  method = "GET",
  body?: Record<string, unknown>,
  primary: ResolvedKey = { key: "", source: "", network: "mainnet" },
  onResolved?: (used: ResolvedKey) => void
) {
  try {
    const data = await piFetchOnce(
      path,
      method,
      body,
      primary.key,
      primary.network
    );
    if (onResolved) onResolved(primary);
    return data;
  } catch (err) {
    const alt = shouldRetryOtherNetwork(err)
      ? alternatePaymentKey(primary)
      : null;
    if (!alt || !alt.key || alt.key === primary.key) throw err;
    try {
      const data = await piFetchOnce(path, method, body, alt.key, alt.network);
      if (onResolved) onResolved(alt);
      return data;
    } catch (err2) {
      /* Garder le 1er message si le retry échoue pareil */
      throw err2;
    }
  }
}

async function getUser(req: Request) {
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const userClient = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY") || SERVICE_KEY, {
    global: { headers: { Authorization: auth } },
  });
  const { data, error } = await userClient.auth.getUser();
  if (error || !data?.user) return null;
  return data.user;
}

function admin() {
  return createClient(SUPABASE_URL, SERVICE_KEY);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, error: "POST only" }, 405);

  try {
    const user = await getUser(req);
    if (!user) return json({ ok: false, error: "Non authentifié DCS." }, 401);

    const payload = await req.json();
    const action = String(payload.action || "");
    const paymentId = String(payload.paymentId || "");
    const txid = String(payload.txid || "");
    const amountHint = Number(payload.amount || 0);
    const kind = String(payload.kind || (payload.metadata && payload.metadata.kind) || "deposit");
    const memo = String(payload.memo || "DCS wallet deposit");
    const networkHint = String(
      payload.network ||
        (payload.metadata && (payload.metadata as { network?: string }).network) ||
        ""
    ).toLowerCase();
    let resolved = resolvePaymentApiKey(networkHint);
    const rememberKey = (used: ResolvedKey) => {
      resolved = used;
    };

    /* Produit U2A actuel : dépôt wallet uniquement */
    if (kind && kind !== "deposit") {
      return json({ ok: false, error: "Produit Pi non supporté: " + kind }, 400);
    }

    if (!paymentId) return json({ ok: false, error: "paymentId requis." }, 400);

    const db = admin();

    if (action === "approve") {
      await piFetch(
        `/payments/${paymentId}/approve`,
        "POST",
        undefined,
        resolved,
        rememberKey
      );

      await db.from("pi_payments").upsert(
        {
          payment_id: paymentId,
          user_id: user.id,
          amount: amountHint > 0 ? amountHint : 0.00000001,
          memo: memo,
          status: "approved",
          meta: {
            stage: "approved",
            kind: "deposit",
            product: "deposit",
            network: resolved.network,
            keySource: resolved.source || null,
            networkHint: networkHint || null,
          },
        },
        { onConflict: "payment_id" }
      );

      return json({
        ok: true,
        action: "approve",
        paymentId,
        kind: "deposit",
        network: resolved.network,
      });
    }

    if (action === "complete") {
      if (!txid) return json({ ok: false, error: "txid requis." }, 400);

      /* Le paiement doit déjà être lié à CE compte DCS (étape approve) */
      const { data: existingPay } = await db
        .from("pi_payments")
        .select("user_id, status, amount")
        .eq("payment_id", paymentId)
        .maybeSingle();
      if (existingPay && existingPay.user_id && existingPay.user_id !== user.id) {
        return json({ ok: false, error: "Paiement lié à un autre compte." }, 403);
      }
      if (existingPay && existingPay.status === "completed") {
        return json({ ok: true, action: "complete", already: true, amount: existingPay.amount });
      }

      const payment = await piFetch(
        `/payments/${paymentId}`,
        "GET",
        undefined,
        resolved,
        rememberKey
      );
      const amount = Number((payment as { amount?: number }).amount);
      if (!(amount > 0)) {
        return json({ ok: false, error: "Montant Pi invalide (API)." }, 400);
      }

      const piUid =
        ((payment as { user_uid?: string }).user_uid as string) ||
        ((payment as { from_uid?: string }).from_uid as string) ||
        "";
      /* Testnet stocke l’uid dans pi_uid_testnet (≠ pi_uid Mainnet). */
      const { data: profile } = await db
        .from("profiles")
        .select("pi_uid, pi_uid_testnet")
        .eq("id", user.id)
        .maybeSingle();
      const mainUid = profile?.pi_uid ? String(profile.pi_uid) : "";
      const testUid = profile?.pi_uid_testnet ? String(profile.pi_uid_testnet) : "";
      if (
        piUid &&
        (mainUid || testUid) &&
        String(piUid) !== mainUid &&
        String(piUid) !== testUid
      ) {
        return json(
          {
            ok: false,
            error:
              "Paiement Pi ≠ compte DCS (uid Testnet/Mainnet). Reconnectez-vous via PiApps puis réessayez le dépôt.",
          },
          403
        );
      }

      await piFetch(
        `/payments/${paymentId}/complete`,
        "POST",
        { txid },
        resolved,
        rememberKey
      );

      await db.from("pi_payments").upsert(
        {
          payment_id: paymentId,
          user_id: user.id,
          amount,
          status: "completed",
          txid,
          pi_username: piUid,
          completed_at: new Date().toISOString(),
          meta: {
            payment,
            network: resolved.network,
            keySource: resolved.source || null,
            networkHint: networkHint || null,
          },
        },
        { onConflict: "payment_id" }
      );

      const { data: credit, error: creditErr } = await db.rpc(
        "dcs_credit_pi_from_payment",
        {
          p_user: user.id,
          p_amount: amount,
          p_payment_id: paymentId,
          p_txid: txid,
        }
      );

      if (creditErr) {
        return json({
          ok: false,
          error: creditErr.message,
          paymentCompleted: true,
        }, 500);
      }

      return json({
        ok: true,
        action: "complete",
        amount,
        credit,
        network: resolved.network,
      });
    }

    if (action === "cancel" || action === "incomplete") {
      /* Annuler aussi côté Pi — sinon « Pending Payment Found » bloque tous les dépôts */
      let piCancelled = false;
      let piError = "";
      try {
        await piFetch(
          `/payments/${paymentId}/cancel`,
          "POST",
          undefined,
          resolved,
          rememberKey
        );
        piCancelled = true;
      } catch (cancelErr) {
        piError =
          cancelErr instanceof Error ? cancelErr.message : String(cancelErr);
        /* Déjà annulé / complété / 400 d’état : OK pour débloquer le client */
        if (isBenignCancelError(piError)) {
          piCancelled = true;
        }
      }

      await db.from("pi_payments").upsert(
        {
          payment_id: paymentId,
          user_id: user.id,
          amount: amountHint > 0 ? amountHint : 0.00000001,
          memo: memo,
          status: piCancelled || action === "cancel" ? "cancelled" : "incomplete",
          meta: {
            stage: action,
            kind: "deposit",
            piCancelled,
            piError: piError || null,
            network: resolved.network,
            keySource: resolved.source || null,
            networkHint: networkHint || null,
          },
        },
        { onConflict: "payment_id" }
      );

      if (!piCancelled && action === "cancel") {
        return json({
          ok: false,
          error:
            piError ||
            "Impossible d’annuler le paiement Pi. Vérifiez PI_A2U_API_KEY (Testnet) / PI_API_KEY (Mainnet), puis Débloquer à nouveau.",
          code: "pi_cancel_failed",
          network: resolved.network,
        }, 500);
      }

      return json({
        ok: true,
        action: "cancel",
        paymentId,
        piCancelled,
        cleared: true,
        softCleared: !!(piError && piCancelled),
        network: resolved.network,
        note: piError && piCancelled
          ? "Paiement considéré comme libéré (déjà annulé/complété ou état Pi 400)."
          : undefined,
      });
    }

    return json({ ok: false, error: "action inconnue (approve|complete|cancel)" }, 400);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return json({ ok: false, error: message }, 500);
  }
});
