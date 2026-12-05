// Supabase Edge Function — paiements A2U (App → User) Pi Network
// Deploy: supabase functions deploy pi-a2u --no-verify-jwt
// Secrets:
//   PI_A2U_API_KEY / PI_A2U_API_KEY_TESTNET / PI_API_KEY_TESTNET
//       (Server API Key app Testnet — retrait A2U)
//   PI_API_KEY / PI_A2U_API_KEY_MAINNET
//       (Server API Key app Mainnet — probe + fallback si uid connu Mainnet)
//   PI_APP_WALLET_SEED            (seed S… wallet app Testnet)
//   PI_APP_WALLET_SEED_MAINNET    (seed S… wallet app Mainnet)
//   DCS_ADMIN_SECRET              (mot de passe admin A2U)
// Optionnel: DCS_ADMIN_USERNAMES (liste séparée par virgules de pi_username autorisés)

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import * as StellarSdk from "npm:@stellar/stellar-sdk@13.3.0";

const PI_API_BASE = Deno.env.get("PI_API_BASE") || "https://api.minepi.com";

function normalizeServerApiKey(raw: string) {
  let key = String(raw || "").trim();
  if (/^["'].*["']$/.test(key)) key = key.slice(1, -1).trim();
  if (/^Key\s+/i.test(key)) key = key.replace(/^Key\s+/i, "").trim();
  return key;
}

type NamedApiKey = { name: string; key: string; role: "testnet" | "mainnet" };

function readNamedKey(name: string, role: "testnet" | "mainnet"): NamedApiKey | null {
  const key = normalizeServerApiKey(Deno.env.get(name) || "");
  return key ? { name, key, role } : null;
}

/** Ordre : Testnet d’abord (A2U), puis Mainnet (diagnostic / fallback create). */
function collectApiKeys(): NamedApiKey[] {
  const preferred = [
    readNamedKey("PI_A2U_API_KEY", "testnet"),
    readNamedKey("PI_A2U_API_KEY_TESTNET", "testnet"),
    readNamedKey("PI_API_KEY_TESTNET", "testnet"),
    readNamedKey("PI_API_KEY", "mainnet"),
    readNamedKey("PI_A2U_API_KEY_MAINNET", "mainnet"),
  ].filter(Boolean) as NamedApiKey[];
  const out: NamedApiKey[] = [];
  const seen: Record<string, true> = {};
  for (let i = 0; i < preferred.length; i++) {
    const item = preferred[i];
    if (seen[item.key]) continue;
    seen[item.key] = true;
    out.push(item);
  }
  return out;
}

const API_KEYS = collectApiKeys();
const TESTNET_KEYS = API_KEYS.filter((k) => k.role === "testnet");
const MAINNET_KEYS = API_KEYS.filter((k) => k.role === "mainnet");
const PI_A2U_KEY = (TESTNET_KEYS[0] || API_KEYS[0] || { key: "" }).key;
const HAS_DEDICATED_A2U_KEY = TESTNET_KEYS.length > 0;
const PI_MAINNET_KEY = (MAINNET_KEYS[0] || { key: "" }).key;
/* Alias historique : opérations Testnet = 1ʳᵉ clé Testnet */
const PI_API_KEY = PI_A2U_KEY;
const CONFIGURED_KEY_NAMES = API_KEYS.map((k) => k.name);

function serializeDetail(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}
const WALLET_SEED = Deno.env.get("PI_APP_WALLET_SEED") || "";
const WALLET_SEED_MAINNET =
  Deno.env.get("PI_APP_WALLET_SEED_MAINNET") ||
  Deno.env.get("PI_MAINNET_APP_WALLET_SEED") ||
  "";
const ADMIN_SECRET = Deno.env.get("DCS_ADMIN_SECRET") || "";
const ADMIN_USERS = String(Deno.env.get("DCS_ADMIN_USERNAMES") || "")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";
const SIGNIN_TESTNET_URL =
  "https://damie-crypto-service.netlify.app/signin-testnet.html";
const USER_NOT_FOUND_FR =
  "Uid du Allow inconnu de l’API A2U Testnet (clé app sandbox).";

async function verifyPiAccessToken(accessToken: string) {
  const res = await fetch(`${PI_API_BASE}/v2/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const rawText = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch {
    data = { raw: rawText };
  }
  if (!res.ok || !data?.uid) {
    const err = new Error(
      "Jeton Pi invalide ou expiré (GET /v2/me HTTP " + res.status + ")."
    ) as Error & { detail?: string; stage?: string };
    err.stage = "pi_me";
    err.detail = serializeDetail({
      httpStatus: res.status,
      body: data,
    });
    throw err;
  }
  return {
    uid: String(data.uid),
    username: String(data.username || ""),
    meHttpStatus: res.status,
  };
}

/**
 * Sonde les clés configurées (noms seulement, jamais les valeurs).
 * create OK / feature_not_available → l’uid est connu de cette app.
 */
async function probeUidAgainstKeys(
  uid: string,
  amount: number,
  skipKey?: string
): Promise<{
  verdict: "allow_is_mainnet" | "known_testnet" | "unknown_both" | "no_mainnet_key" | "other";
  matchedKeyName: string | null;
  detail: string;
}> {
  const candidates = API_KEYS.filter((k) => k.key && k.key !== skipKey);
  if (!candidates.length) {
    return {
      verdict: "no_mainnet_key",
      matchedKeyName: null,
      detail: "Aucune autre clé serveur configurée pour la sonde.",
    };
  }
  const attempts: Array<Record<string, unknown>> = [];
  for (let i = 0; i < candidates.length; i++) {
    const cand = candidates[i];
    try {
      const created = (await piFetch(
        "/payments",
        "POST",
        {
          payment: {
            amount: normalizePiAmount(Math.min(amount, 0.0000001)),
            memo: "DCS probe net",
            metadata: { kind: "probe_network", app: "DCS" },
            uid,
          },
        },
        cand.key
      )) as PaymentDTO;
      const pid = created.identifier;
      if (pid) {
        try {
          await piFetch(`/payments/${pid}/cancel`, "POST", undefined, cand.key);
        } catch {
          /* best-effort */
        }
      }
      return {
        verdict: cand.role === "mainnet" ? "allow_is_mainnet" : "known_testnet",
        matchedKeyName: cand.name,
        detail: serializeDetail({
          probe: "create_ok_then_cancel",
          keyName: cand.name,
          role: cand.role,
          paymentNetwork: created.network,
          paymentId: pid,
        }) || cand.name,
      };
    } catch (probeErr) {
      const raw = probeErr instanceof Error ? probeErr.message : String(probeErr);
      const payload =
        probeErr && typeof probeErr === "object" && "payload" in probeErr
          ? (probeErr as { payload?: unknown }).payload
          : undefined;
      attempts.push({ keyName: cand.name, role: cand.role, error: raw });
      if (/feature is not available|feature_not_available/i.test(raw)) {
        return {
          verdict: cand.role === "mainnet" ? "allow_is_mainnet" : "known_testnet",
          matchedKeyName: cand.name,
          detail: serializeDetail({
            probe: "feature_not_available",
            keyName: cand.name,
            role: cand.role,
            error: raw,
            body: payload,
          }) || raw,
        };
      }
      if (!/user_not_found|was not found/i.test(raw)) {
        return {
          verdict: "other",
          matchedKeyName: cand.name,
          detail: serializeDetail({
            probe: "other",
            keyName: cand.name,
            role: cand.role,
            error: raw,
            body: payload,
            attempts,
          }) || raw,
        };
      }
    }
  }
  return {
    verdict: "unknown_both",
    matchedKeyName: null,
    detail: serializeDetail({
      probe: "all_keys_user_not_found",
      configuredKeyNames: CONFIGURED_KEY_NAMES,
      attempts,
    }) || "all_keys_user_not_found",
  };
}

async function probeUidAgainstMainnetKey(uid: string, amount: number) {
  return probeUidAgainstKeys(uid, amount, PI_A2U_KEY);
}

/**
 * Crée un paiement A2U en essayant chaque clé configurée jusqu’à succès.
 * Renvoie matchedKeyName (nom du secret) — jamais la valeur.
 */
async function createA2uPaymentTryingKeys(
  paymentBody: Record<string, unknown>
): Promise<{ created: PaymentDTO; matchedKeyName: string; matchedKey: string; role: "testnet" | "mainnet" }> {
  if (!API_KEYS.length) {
    throw new Error("Aucune clé serveur Pi configurée (PI_A2U_API_KEY / PI_API_KEY).");
  }
  const attempts: Array<Record<string, unknown>> = [];
  let lastErr: unknown = null;
  for (let i = 0; i < API_KEYS.length; i++) {
    const cand = API_KEYS[i];
    try {
      const created = (await createA2uPayment(
        paymentBody,
        cand.key
      )) as PaymentDTO;
      return {
        created,
        matchedKeyName: cand.name,
        matchedKey: cand.key,
        role: cand.role,
      };
    } catch (err) {
      lastErr = err;
      const raw = err instanceof Error ? err.message : String(err);
      attempts.push({ keyName: cand.name, role: cand.role, error: raw });
      if (!/user_not_found|was not found/i.test(raw)) {
        throw err;
      }
    }
  }
  const err = (lastErr instanceof Error ? lastErr : new Error(String(lastErr))) as Error & {
    payload?: Record<string, unknown>;
    keyAttempts?: Array<Record<string, unknown>>;
  };
  err.keyAttempts = attempts;
  throw err;
}

function userNotFoundMessage(
  verdict: string,
  triedUid: string,
  matchedKeyName?: string | null
) {
  const short = triedUid ? triedUid.slice(0, 8) + "…" : "?";
  if (verdict === "allow_is_mainnet") {
    return (
      "Preuve code : l’uid du Allow (" +
      short +
      ") est connu de l’app Production/Mainnet" +
      (matchedKeyName ? " (secret " + matchedKeyName + ")" : "") +
      ", pas de l’A2U Testnet. " +
      "Ouvrez l’app Testnet dans Develop (bandeau jaune/noir), pas PiApps Mainnet → Allow → Retirer."
    );
  }
  if (verdict === "known_testnet") {
    return (
      "L’uid (" +
      short +
      ") est reconnu par le secret " +
      (matchedKeyName || "Testnet") +
      " mais la 1ʳᵉ tentative a échoué — réessayez Retirer."
    );
  }
  if (verdict === "unknown_both") {
    return (
      "L’uid du Allow (" +
      short +
      ") est inconnu de toutes les clés serveur configurées (" +
      (CONFIGURED_KEY_NAMES.join(", ") || "aucune") +
      "). Allow et A2U ne pointent pas vers la même app Develop."
    );
  }
  return (
    USER_NOT_FOUND_FR +
    " Uid tenté : " +
    short +
    ". App Testnet (bandeau jaune/noir) → Allow → Retirer."
  );
}

const FEATURE_UNAVAILABLE_FR =
  "Pi refuse le paiement A2U (« This feature is not available »). " +
  "Cause code fréquente : scope wallet_address manquant, ou paiement A2U incomplet bloqué. " +
  "DCS demande maintenant wallet_address à l’Allow et nettoie les paiements incomplets avant retrait.";

const MISSING_SCOPE_FR =
  "Pi exige le scope wallet_address pour un retrait A2U (résoudre votre adresse wallet). " +
  "Rouvrez DCS via PiApps → Allow une fois (username + payments + wallet_address) → Retirer.";

const HORIZON_TESTNET = "https://api.testnet.minepi.com";
const HORIZON_MAINNET = "https://api.mainnet.minepi.com";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-dcs-admin-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

function adminDb() {
  return createClient(SUPABASE_URL, SERVICE_KEY);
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

function assertAdmin(req: Request, profile: { pi_username?: string | null; username?: string | null }) {
  if (!ADMIN_SECRET) {
    throw new Error(
      "DCS_ADMIN_SECRET manquant. Ajoutez-le dans Supabase → Edge Functions → Secrets."
    );
  }
  const provided = (req.headers.get("x-dcs-admin-secret") || "").trim();
  if (!provided || provided !== ADMIN_SECRET) {
    throw new Error("Secret admin invalide.");
  }
  if (ADMIN_USERS.length) {
    const name = String(profile.pi_username || profile.username || "")
      .trim()
      .toLowerCase();
    if (!name || !ADMIN_USERS.includes(name)) {
      throw new Error("Compte non autorisé pour A2U (DCS_ADMIN_USERNAMES).");
    }
  }
}

async function piFetch(
  path: string,
  method = "GET",
  body?: Record<string, unknown>,
  apiKeyOverride?: string
) {
  const key = String(apiKeyOverride || PI_API_KEY || "").trim();
  if (!key) {
    throw new Error(
      "PI_A2U_API_KEY / PI_API_KEY manquant. Utilisez la Server API Key de l’app Pi."
    );
  }
  const res = await fetch(`${PI_API_BASE}/v2${path}`, {
    method,
    headers: {
      Authorization: `Key ${key}`,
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
      (data as { error_message?: string; error?: string; message?: string }).error_message ||
      (data as { error?: string }).error ||
      (data as { message?: string }).message ||
      `Pi API ${res.status}`;
    const err = new Error(String(apiMsg)) as Error & { payload?: Record<string, unknown> };
    err.payload = data;
    throw err;
  }
  return data;
}

type PaymentDTO = {
  identifier: string;
  user_uid?: string;
  amount: number;
  memo?: string;
  from_address: string;
  to_address: string;
  network: string;
  transaction?: { txid?: string } | null;
  status?: Record<string, boolean>;
};

function isMainnetNetwork(network: string) {
  return /Pi Network/i.test(network) && !/Testnet/i.test(network);
}

function horizonFor(network: string) {
  const url = isMainnetNetwork(network) ? HORIZON_MAINNET : HORIZON_TESTNET;
  return new StellarSdk.Horizon.Server(url);
}

function requireWalletSeed(seedOverride?: string, label = "PI_APP_WALLET_SEED") {
  const seed = String(seedOverride || WALLET_SEED || "").trim();
  if (!seed) {
    throw new Error(
      label + " manquant (seed S… du wallet app Pi, Develop → App Wallet)."
    );
  }
  if (!seed.startsWith("S") || seed.length !== 56) {
    throw new Error(label + " invalide (doit commencer par S, 56 caractères).");
  }
  if (!StellarSdk.StrKey.isValidEd25519SecretSeed(seed)) {
    throw new Error(label + " : seed Ed25519 invalide.");
  }
  return StellarSdk.Keypair.fromSecret(seed);
}

/** Diagnostic Horizon seulement (jamais bloquant : une même clé peut exister sur les 2 réseaux). */
async function probeWalletNetworks(seed: string) {
  const keypair = requireWalletSeed(seed);
  const pub = keypair.publicKey();
  async function exists(url: string) {
    try {
      await new StellarSdk.Horizon.Server(url).loadAccount(pub);
      return true;
    } catch {
      return false;
    }
  }
  const onTestnet = await exists(HORIZON_TESTNET);
  const onMainnet = await exists(HORIZON_MAINNET);
  let diagnosis: string | null = null;
  if (onMainnet && !onTestnet) {
    diagnosis = "pubkey visible Mainnet, absente Testnet (Horizon).";
  } else if (!onTestnet && !onMainnet) {
    diagnosis = "pubkey absente Horizon Testnet et Mainnet (compte non sync / hors ligne).";
  } else if (onTestnet && onMainnet) {
    diagnosis = "pubkey visible Testnet + Mainnet (normal possible).";
  }
  return { publicKey: pub, onTestnet, onMainnet, diagnosis };
}

/** Avant create A2U : compléter ou annuler les paiements serveur incomplets (sinon ongoing_payment_found). */
async function reconcileIncompleteA2u(apiKey: string) {
  const data = await piFetch(
    "/payments/incomplete_server_payments",
    "GET",
    undefined,
    apiKey
  );
  const list =
    (data as { incomplete_server_payments?: PaymentDTO[] }).incomplete_server_payments ||
    [];
  const actions: Array<{ id: string; action: string }> = [];
  for (const p of list) {
    const id = String(p.identifier || "");
    if (!id) continue;
    const linkedTx = String(p.transaction?.txid || "").trim();
    if (linkedTx) {
      try {
        await piFetch(`/payments/${id}/complete`, "POST", { txid: linkedTx }, apiKey);
        actions.push({ id, action: "completed" });
      } catch {
        /* laisser pour retry manuel */
      }
      continue;
    }
    /* Pas de txid API : chercher memo = identifier sur Horizon avant d’annuler */
    let foundTxid = "";
    try {
      const horizon = horizonFor(String(p.network || "Pi Testnet"));
      const from = String(p.from_address || "");
      if (from) {
        const page = await horizon
          .transactions()
          .forAccount(from)
          .order("desc")
          .limit(30)
          .call();
        for (const tx of page.records || []) {
          const memo = String((tx as { memo?: string }).memo || "");
          if (memo === id && (tx as { successful?: boolean }).successful !== false) {
            foundTxid = String((tx as { id?: string }).id || "");
            break;
          }
        }
      }
    } catch {
      /* Horizon KO → ne pas annuler aveuglément si doute : on tente cancel quand même sans tx */
    }
    if (foundTxid) {
      try {
        await piFetch(`/payments/${id}/complete`, "POST", { txid: foundTxid }, apiKey);
        actions.push({ id, action: "completed_from_horizon" });
      } catch {
        /* ignore */
      }
      continue;
    }
    try {
      await piFetch(`/payments/${id}/cancel`, "POST", undefined, apiKey);
      actions.push({ id, action: "cancelled" });
    } catch {
      /* ignore */
    }
  }
  return actions;
}

function normalizePiAmount(raw: number) {
  const n = Math.round(Number(raw) * 1e7) / 1e7;
  return n;
}

/** Stellar exige une décimale fixe — String(1e-7) === "1e-7" est rejeté par Horizon. */
function stellarAmountString(raw: number) {
  const n = normalizePiAmount(raw);
  if (!(n > 0)) throw new Error("Montant Stellar invalide.");
  let s = n.toFixed(7);
  if (s.indexOf(".") >= 0) {
    s = s.replace(/0+$/, "").replace(/\.$/, "");
  }
  if (!s.includes(".")) s = s + ".0";
  return s;
}

function extractTxid(submitted: Record<string, unknown>) {
  const id = String(
    submitted.id ||
      submitted.hash ||
      submitted.transaction_hash ||
      (submitted as { tx_hash?: string }).tx_hash ||
      ""
  ).trim();
  return id;
}

function horizonErrMessage(err: unknown) {
  if (!err || typeof err !== "object") return String(err || "erreur Horizon");
  const e = err as {
    message?: string;
    response?: {
      status?: number;
      data?: {
        title?: string;
        detail?: string;
        extras?: { result_codes?: Record<string, unknown> };
      };
    };
  };
  const data = e.response?.data;
  const codes = data?.extras?.result_codes;
  const parts = [
    e.message,
    data?.title,
    data?.detail,
    codes ? "codes=" + JSON.stringify(codes) : "",
    e.response?.status ? "HTTP " + e.response.status : "",
  ].filter(Boolean);
  return parts.join(" | ") || String(err);
}

async function createA2uPayment(
  body: Record<string, unknown>,
  apiKey: string
): Promise<PaymentDTO> {
  try {
    return (await piFetch("/payments", "POST", body, apiKey)) as PaymentDTO;
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    const payload =
      err && typeof err === "object" && "payload" in err
        ? (err as { payload?: Record<string, unknown> }).payload
        : undefined;
    if (!/ongoing_payment_found/i.test(raw)) throw err;
    const ongoing = payload && (payload as { payment?: PaymentDTO }).payment;
    const ongoingId = ongoing && String(ongoing.identifier || "");
    if (ongoingId) {
      const tx = String(ongoing.transaction?.txid || "").trim();
      if (tx) {
        try {
          await piFetch(`/payments/${ongoingId}/complete`, "POST", { txid: tx }, apiKey);
        } catch {
          /* fall through cancel */
        }
      } else {
        try {
          await piFetch(`/payments/${ongoingId}/cancel`, "POST", undefined, apiKey);
        } catch {
          /* ignore */
        }
      }
    } else {
      await reconcileIncompleteA2u(apiKey);
    }
    return (await piFetch("/payments", "POST", body, apiKey)) as PaymentDTO;
  }
}

async function submitOnChain(payment: PaymentDTO, seedOverride?: string, seedLabel?: string) {
  const keypair = requireWalletSeed(seedOverride, seedLabel || "PI_APP_WALLET_SEED");
  if (payment.from_address !== keypair.publicKey()) {
    const err = new Error(
      "private_seed_mismatch : seed ≠ wallet de l’app Pi (from_address " +
        payment.from_address +
        ", seed → " +
        keypair.publicKey() +
        ")."
    ) as Error & { stage?: string };
    err.stage = "seed_mismatch";
    throw err;
  }
  if (payment.transaction?.txid) {
    const err = new Error(
      "Paiement déjà lié à un txid : " + payment.transaction.txid
    ) as Error & { stage?: string };
    err.stage = "already_submitted";
    throw err;
  }

  const net = String(payment.network || "");
  const horizonUrl = isMainnetNetwork(net) ? HORIZON_MAINNET : HORIZON_TESTNET;
  const horizon = horizonFor(net);
  const pub = keypair.publicKey();

  let account;
  try {
    account = await horizon.loadAccount(pub);
  } catch (loadErr) {
    const err = new Error(
      "Étape horizon_load_account (" +
        horizonUrl +
        ") : compte app " +
        pub.slice(0, 8) +
        "… introuvable ou inaccessible. " +
        horizonErrMessage(loadErr) +
        " — le wallet app doit exister et être financé sur ce réseau (" +
        (isMainnetNetwork(net) ? "Mainnet" : "Testnet") +
        ")."
    ) as Error & { stage?: string; detail?: string };
    err.stage = "horizon_load_account";
    err.detail = horizonErrMessage(loadErr);
    throw err;
  }

  const amountStr = stellarAmountString(Number(payment.amount));
  let baseFee: number;
  let timebounds: { minTime: number; maxTime: number };
  try {
    baseFee = await horizon.fetchBaseFee();
    timebounds = await horizon.fetchTimebounds(180);
  } catch (feeErr) {
    const err = new Error(
      "Étape horizon_fee : " + horizonErrMessage(feeErr)
    ) as Error & { stage?: string; detail?: string };
    err.stage = "horizon_fee";
    err.detail = horizonErrMessage(feeErr);
    throw err;
  }

  const tx = new StellarSdk.TransactionBuilder(account, {
    fee: String(baseFee),
    networkPassphrase: net,
    timebounds,
  })
    .addOperation(
      StellarSdk.Operation.payment({
        destination: payment.to_address,
        asset: StellarSdk.Asset.native(),
        amount: amountStr,
      })
    )
    .addMemo(StellarSdk.Memo.text(payment.identifier))
    .build();

  tx.sign(keypair);

  let submitted: Record<string, unknown>;
  try {
    submitted = (await horizon.submitTransaction(tx)) as unknown as Record<
      string,
      unknown
    >;
  } catch (subErr) {
    const err = new Error(
      "Étape horizon_submit (" +
        horizonUrl +
        ", amount=" +
        amountStr +
        ") : " +
        horizonErrMessage(subErr)
    ) as Error & { stage?: string; detail?: string };
    err.stage = "horizon_submit";
    err.detail = horizonErrMessage(subErr);
    throw err;
  }

  const txid = extractTxid(submitted);
  if (!txid) {
    const err = new Error(
      "Étape horizon_submit : réponse sans id/hash. Clés=" +
        Object.keys(submitted || {}).join(",")
    ) as Error & { stage?: string; detail?: string };
    err.stage = "horizon_txid_missing";
    err.detail = JSON.stringify(submitted).slice(0, 400);
    throw err;
  }
  return txid;
}

type ProfileRow = {
  id: string;
  pi_uid?: string | null;
  pi_uid_testnet?: string | null;
  pi_username?: string | null;
  username?: string | null;
  pi_last_auth_network?: string | null;
};

async function resolveRecipient(
  db: ReturnType<typeof adminDb>,
  uid: string,
  usernameHint: string
) {
  const explicitUid = String(uid || "").trim();
  let profileId: string | null = null;
  let username = String(usernameHint || "").trim();
  let row: ProfileRow | null = null;
  const selectCols =
    "id, pi_uid, pi_uid_testnet, pi_username, username, pi_last_auth_network";

  if (explicitUid) {
    const byTestnet = await db
      .from("profiles")
      .select(selectCols)
      .eq("pi_uid_testnet", explicitUid)
      .maybeSingle();
    if (byTestnet.data) row = byTestnet.data as ProfileRow;
    if (!row) {
      const byMain = await db
        .from("profiles")
        .select(selectCols)
        .eq("pi_uid", explicitUid)
        .maybeSingle();
      if (byMain.data) row = byMain.data as ProfileRow;
    }
  }

  if (!row && username) {
    const needle = username.replace(/^@+/, "");
    const { data: byPi } = await db
      .from("profiles")
      .select(selectCols)
      .ilike("pi_username", needle)
      .limit(1)
      .maybeSingle();
    row =
      (byPi as ProfileRow | null) ||
      (
        (
          await db
            .from("profiles")
            .select(selectCols)
            .ilike("username", needle)
            .limit(1)
            .maybeSingle()
        ).data as ProfileRow | null
      );
  }

  if (row) {
    profileId = row.id;
    username = row.pi_username || row.username || username;
  }

  const testnetUid = String(row?.pi_uid_testnet || "").trim();
  const mainnetUid = String(row?.pi_uid || "").trim();

  if (testnetUid && (!explicitUid || explicitUid === testnetUid)) {
    return { piUid: testnetUid, profileId, username, network: "testnet" };
  }

  if (explicitUid && mainnetUid && explicitUid === mainnetUid && !testnetUid) {
    throw new Error(
      "Destinataire Mainnet uniquement (uid Mainnet collé). @" +
        (username || "?") +
        " doit ouvrir " +
        SIGNIN_TESTNET_URL +
        " → Allow, puis rechargez la liste (badge Testnet)."
    );
  }

  if (explicitUid && testnetUid && explicitUid === mainnetUid) {
    throw new Error(
      "Vous avez collé l’uid Mainnet. Utilisez l’uid Testnet de @" +
        (username || "?") +
        " (chip vert) : " +
        testnetUid.slice(0, 8) +
        "…"
    );
  }

  if (!testnetUid && mainnetUid && !explicitUid) {
    throw new Error(
      "Profil @" +
        (username || "?") +
        " n’a que l’uid Mainnet. Auth Testnet requis : " +
        SIGNIN_TESTNET_URL
    );
  }

  if (explicitUid && !row) {
    /* uid inconnu en base : tentative brute (script / uid collé) */
    return { piUid: explicitUid, profileId, username, network: "unknown" };
  }

  if (!testnetUid && !explicitUid) {
    throw new Error(
      "Destinataire introuvable : username déjà Allow en Testnet (" +
        SIGNIN_TESTNET_URL +
        ") ou pi_uid_testnet."
    );
  }

  return {
    piUid: testnetUid || explicitUid,
    profileId,
    username,
    network: testnetUid ? "testnet" : "unknown",
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, error: "POST only" }, 405);

  try {
    const user = await getUser(req);
    if (!user) return json({ ok: false, error: "Non authentifié DCS." }, 401);

    const db = adminDb();
    const { data: profile } = await db
      .from("profiles")
      .select(
        "id, pi_uid, pi_uid_testnet, pi_username, username, pi_last_auth_network"
      )
      .eq("id", user.id)
      .maybeSingle();
    if (!profile) return json({ ok: false, error: "Profil DCS introuvable." }, 403);

    const payload = await req.json();
    const action = String(payload.action || "send");

    /* Retrait PI universel → toujours A2U Testnet (app DCS = Testnet / Test-Pi).
     * Jamais PI_APP_WALLET_SEED_MAINNET. Pas de secret admin. */
    if (action === "withdraw_self") {
      const amount = normalizePiAmount(Number(payload.amount));
      if (!(amount > 0)) {
        return json({ ok: false, error: "Montant invalide (ex. 0.0000001)." }, 400);
      }
      if (amount < 0.0000001) {
        return json({ ok: false, error: "Minimum : 0,0000001 PI." }, 400);
      }

      const storedTestnetUid = String(
        (profile as ProfileRow).pi_uid_testnet || ""
      ).trim();
      const liveUidPayload = String(
        payload.pi_uid || payload.uid || ""
      ).trim();
      const liveAccess = String(
        payload.accessToken || payload.access_token || ""
      ).trim();
      let recipientUid = "";
      let uidSource = "none";

      /* 1) Jeton Allow frais → source de vérité (évite pi_uid_testnet périmé / Mainnet). */
      if (liveAccess) {
        try {
          const me = await verifyPiAccessToken(liveAccess);
          recipientUid = me.uid;
          uidSource = "access_token";
        } catch (tokErr) {
          return json(
            {
              ok: false,
              error:
                tokErr instanceof Error
                  ? tokErr.message
                  : "Jeton Pi invalide. Allow via PiApps puis Retirer.",
              code: "pi_token_invalid",
              network: "testnet",
              countsTowardFiveWallets: false,
            },
            400
          );
        }
      } else if (liveUidPayload) {
        recipientUid = liveUidPayload;
        uidSource = "payload_pi_uid";
      } else if (storedTestnetUid) {
        recipientUid = storedTestnetUid;
        uidSource = "pi_uid_testnet";
      }

      const countsTowardFiveWallets = true;

      if (!recipientUid) {
        return json(
          {
            ok: false,
            error:
              "Profil sans uid Testnet. Ouvrez DCS via PiApps → Allow (username + payments + wallet_address), puis réessayez.",
            signinTestnetUrl: SIGNIN_TESTNET_URL,
            network: "testnet",
            countsTowardFiveWallets: false,
          },
          400
        );
      }

      /* Persister l’uid frais sur le profil de session (colonne Testnet uniquement). */
      if (recipientUid && recipientUid !== storedTestnetUid) {
        try {
          await db
            .from("profiles")
            .update({
              pi_uid_testnet: recipientUid,
              pi_last_auth_network: "testnet",
            })
            .eq("id", user.id);
        } catch {
          /* non bloquant */
        }
      }

      let withdrawApiKey = PI_A2U_KEY;
      let matchedKeyName = (TESTNET_KEYS[0] || API_KEYS[0] || { name: "" }).name;
      const withdrawSeed = WALLET_SEED;
      const seedLabel = "PI_APP_WALLET_SEED";

      if (!API_KEYS.length) {
        return json(
          {
            ok: false,
            error:
              "Config serveur A2U incomplète (aucune clé : PI_A2U_API_KEY / PI_A2U_API_KEY_TESTNET / PI_API_KEY).",
            network: "testnet",
            countsTowardFiveWallets: false,
            code: "missing_a2u_key",
            configuredKeyNames: CONFIGURED_KEY_NAMES,
          },
          400
        );
      }
      if (!withdrawSeed) {
        return json(
          {
            ok: false,
            error: "Config serveur A2U incomplète (seed app absente côté Edge).",
            network: "testnet",
            countsTowardFiveWallets: false,
            code: "missing_wallet_seed",
          },
          400
        );
      }

      /* Diagnostic Horizon non bloquant (une pubkey peut exister sur les 2 réseaux). */
      let seedProbe: Awaited<ReturnType<typeof probeWalletNetworks>> | null = null;
      try {
        seedProbe = await probeWalletNetworks(withdrawSeed);
      } catch {
        seedProbe = null;
      }

      const { data: walletRow } = await db
        .from("wallets")
        .select("amount")
        .eq("user_id", user.id)
        .eq("symbol", "PI")
        .maybeSingle();
      const bal = Number(walletRow?.amount || 0);
      if (!(bal >= amount)) {
        return json(
          {
            ok: false,
            error:
              "Solde PI insuffisant (" +
              bal +
              "). Déposez d’abord des PI sur DCS.",
            balance: bal,
          },
          400
        );
      }

      const memo = String(payload.memo || "DCS retrait PI").slice(0, 28);
      const username = String(
        (profile as ProfileRow).pi_username ||
          (profile as ProfileRow).username ||
          ""
      ).trim();

      let clearedIncomplete: Array<{ id: string; action: string }> = [];
      try {
        clearedIncomplete = await reconcileIncompleteA2u(withdrawApiKey);
      } catch {
        clearedIncomplete = [];
      }

      const paymentBody = {
        payment: {
          amount,
          memo,
          metadata: {
            kind: "withdraw_pi",
            app: "DCS",
            purpose: "user_withdraw",
            network: "testnet",
            counts_toward_five_wallets: countsTowardFiveWallets,
            to_username: username || null,
          },
          uid: recipientUid,
        },
      };

      let created: PaymentDTO;
      try {
        const paid = await createA2uPaymentTryingKeys(paymentBody);
        created = paid.created;
        withdrawApiKey = paid.matchedKey;
        matchedKeyName = paid.matchedKeyName;
      } catch (createErr) {
        const raw = createErr instanceof Error ? createErr.message : String(createErr);
        const detail =
          createErr && typeof createErr === "object" && "payload" in createErr
            ? (createErr as { payload?: Record<string, unknown> }).payload
            : undefined;
        const keyAttempts =
          createErr && typeof createErr === "object" && "keyAttempts" in createErr
            ? (createErr as { keyAttempts?: Array<Record<string, unknown>> }).keyAttempts
            : undefined;
        if (/missing_scope|wallet_address/i.test(raw)) {
          return json(
            {
              ok: false,
              error: MISSING_SCOPE_FR,
              code: "missing_wallet_address_scope",
              detail: serializeDetail(detail),
              configuredKeyNames: CONFIGURED_KEY_NAMES,
              network: "testnet",
              countsTowardFiveWallets: false,
            },
            400
          );
        }
        if (/feature is not available|feature_not_available/i.test(raw)) {
          return json(
            {
              ok: false,
              error: FEATURE_UNAVAILABLE_FR,
              code: "pi_a2u_feature_unavailable",
              detail: serializeDetail(detail),
              clearedIncomplete,
              seedOnTestnet: seedProbe ? seedProbe.onTestnet : null,
              seedOnMainnet: seedProbe ? seedProbe.onMainnet : null,
              configuredKeyNames: CONFIGURED_KEY_NAMES,
              network: "testnet",
              countsTowardFiveWallets: false,
            },
            400
          );
        }
        if (/too_many_cancelled_payments|too_many_payments/i.test(raw)) {
          return json(
            {
              ok: false,
              error:
                "Pi limite temporairement les créations A2U (trop de paiements / annulations). Attendez puis réessayez Retirer.",
              code: "pi_a2u_rate_limited",
              detail: serializeDetail(detail),
              network: "testnet",
              countsTowardFiveWallets: false,
            },
            400
          );
        }
        if (/user_not_found|was not found/i.test(raw)) {
          const probe = await probeUidAgainstKeys(recipientUid, amount);
          return json(
            {
              ok: false,
              error: userNotFoundMessage(
                probe.verdict,
                recipientUid,
                probe.matchedKeyName
              ),
              code:
                probe.verdict === "allow_is_mainnet"
                  ? "allow_network_mainnet"
                  : "pi_uid_not_found",
              stage: "pi_a2u_create",
              triedUid: recipientUid,
              uidSource,
              storedTestnetUid: storedTestnetUid || null,
              probeVerdict: probe.verdict,
              matchedKeyName: probe.matchedKeyName,
              configuredKeyNames: CONFIGURED_KEY_NAMES,
              detail: serializeDetail({
                createAttempts: keyAttempts,
                create: { error: raw, body: detail },
                keyProbe: probe,
              }),
              network: "testnet",
              countsTowardFiveWallets: false,
            },
            400
          );
        }
        throw createErr;
      }

      const paymentId = created.identifier;
      if (!paymentId) throw new Error("Pi n’a pas renvoyé d’identifier.");

      /* Paiement créé sur Mainnet alors que DCS retire en Testnet */
      if (isMainnetNetwork(String(created.network || ""))) {
        try {
          await piFetch(`/payments/${paymentId}/cancel`, "POST", undefined, withdrawApiKey);
        } catch (_cancelMain) {
          /* best-effort */
        }
        return json(
          {
            ok: false,
            error:
              "Pi a créé un paiement MAINNET alors que le retrait DCS est Testnet. " +
              "Le serveur A2U n’est pas aligné sur l’app Testnet (redeploy pi-a2u après alignement).",
            code: "payment_created_on_mainnet",
            paymentId,
            paymentNetwork: created.network,
            matchedKeyName,
            configuredKeyNames: CONFIGURED_KEY_NAMES,
            walletPublicKey: seedProbe ? seedProbe.publicKey : null,
            network: "testnet",
            countsTowardFiveWallets: false,
          },
          400
        );
      }

      await db.from("pi_payments").upsert(
        {
          payment_id: paymentId,
          user_id: user.id,
          amount,
          memo,
          status: "a2u_created",
          pi_username: username || recipientUid,
          meta: {
            kind: "withdraw_pi",
            direction: "app_to_user",
            recipient_uid: recipientUid,
            stage: "created",
            network: "testnet",
            countsTowardFiveWallets,
          },
        },
        { onConflict: "payment_id" }
      );

      let txid = "";
      try {
        txid = await submitOnChain(created, withdrawSeed, seedLabel);
      } catch (subErr) {
        const stage =
          subErr && typeof subErr === "object" && "stage" in subErr
            ? String((subErr as { stage?: string }).stage || "horizon_submit")
            : "horizon_submit";
        const detail =
          subErr && typeof subErr === "object" && "detail" in subErr
            ? String((subErr as { detail?: string }).detail || "")
            : "";
        const msg = subErr instanceof Error ? subErr.message : String(subErr);
        await db.from("pi_payments").upsert(
          {
            payment_id: paymentId,
            user_id: user.id,
            amount,
            memo,
            status: "submit_failed",
            pi_username: username || recipientUid,
            meta: {
              kind: "withdraw_pi",
              direction: "app_to_user",
              recipient_uid: recipientUid,
              stage,
              error: msg,
              detail,
              network: String(created.network || "testnet"),
              from_address: created.from_address,
              to_address: created.to_address,
            },
          },
          { onConflict: "payment_id" }
        );
        return json(
          {
            ok: false,
            error: msg,
            code: "withdraw_submit_failed",
            stage,
            detail: detail || null,
            paymentId,
            paymentNetwork: created.network,
            fromAddress: created.from_address,
            toAddress: created.to_address,
            amount,
            network: "testnet",
            countsTowardFiveWallets: false,
          },
          500
        );
      }
      if (!txid) {
        return json(
          {
            ok: false,
            error:
              "Soumission Horizon sans txid — retrait non confirmé. Solde DCS non débité.",
            code: "missing_txid",
            stage: "horizon_txid_missing",
            paymentId,
            network: "testnet",
            countsTowardFiveWallets: false,
          },
          500
        );
      }

      let completed: Record<string, unknown>;
      try {
        completed = await piFetch(
          `/payments/${paymentId}/complete`,
          "POST",
          { txid },
          withdrawApiKey
        );
      } catch (compErr) {
        const msg = compErr instanceof Error ? compErr.message : String(compErr);
        return json(
          {
            ok: false,
            error:
              "Étape pi_complete : tx on-chain " +
              txid +
              " mais complete Pi a échoué : " +
              msg +
              ". Solde DCS non débité.",
            code: "withdraw_complete_failed",
            stage: "pi_complete",
            detail: msg,
            paymentId,
            txid,
            network: "testnet",
            countsTowardFiveWallets: false,
          },
          500
        );
      }

      const { data: debit, error: debitErr } = await db.rpc(
        "dcs_debit_pi_for_withdraw",
        {
          p_user: user.id,
          p_amount: amount,
          p_payment_id: paymentId,
          p_txid: txid,
        }
      );

      if (debitErr) {
        await db.from("pi_payments").upsert(
          {
            payment_id: paymentId,
            user_id: user.id,
            amount,
            memo,
            status: "completed_debit_failed",
            txid,
            pi_username: username || recipientUid,
            completed_at: new Date().toISOString(),
            meta: {
              kind: "withdraw_pi",
              direction: "app_to_user",
              recipient_uid: recipientUid,
              debitError: debitErr.message,
              payment: completed,
              network: "testnet",
              countsTowardFiveWallets,
            },
          },
          { onConflict: "payment_id" }
        );
        return json(
          {
            ok: false,
            error:
              "A2U Pi envoyé, mais débit DCS échoué : " +
              debitErr.message +
              ". Exécutez supabase/pi-withdraw.sql puis contactez le support avec paymentId " +
              paymentId,
            paymentId,
            txid,
            paymentCompleted: true,
            network: "testnet",
            countsTowardFiveWallets,
          },
          500
        );
      }

      await db.from("pi_payments").upsert(
        {
          payment_id: paymentId,
          user_id: user.id,
          amount,
          memo,
          status: "completed",
          txid,
          pi_username: username || recipientUid,
          completed_at: new Date().toISOString(),
          meta: {
            kind: "withdraw_pi",
            direction: "app_to_user",
            recipient_uid: recipientUid,
            payment: completed,
            network: "testnet",
            countsTowardFiveWallets,
          },
        },
        { onConflict: "payment_id" }
      );

      return json({
        ok: true,
        action: "withdraw_self",
        paymentId,
        txid,
        amount,
        recipientUid,
        recipientUsername: username || null,
        network: created.network,
        withdrawNetwork: "testnet",
        matchedKeyName,
        configuredKeyNames: CONFIGURED_KEY_NAMES,
        debit,
        countsTowardFiveWallets,
        note:
          "Retrait Test-Pi envoyé vers votre wallet Pi (Testnet).",
      });
    }

    assertAdmin(req, profile);

    if (action === "status") {
      const keypairOk = !!WALLET_SEED;
      let pub = "";
      let seedProbe: Awaited<ReturnType<typeof probeWalletNetworks>> | null = null;
      try {
        if (keypairOk) {
          seedProbe = await probeWalletNetworks(WALLET_SEED);
          pub = seedProbe.publicKey;
        }
      } catch {
        pub = "";
        seedProbe = null;
      }
      let schemaReady = true;
      let testnetProfiles = 0;
      let schemaError: string | null = null;
      try {
        const probe = await db
          .from("profiles")
          .select("id, pi_uid_testnet")
          .not("pi_uid_testnet", "is", null)
          .neq("pi_uid_testnet", "")
          .limit(50);
        if (probe.error) {
          schemaReady = false;
          schemaError = probe.error.message;
        } else {
          testnetProfiles = (probe.data || []).length;
        }
      } catch (eProbe) {
        schemaReady = false;
        schemaError = eProbe instanceof Error ? eProbe.message : String(eProbe);
      }
      let warning: string | null = null;
      if (!schemaReady) {
        warning =
          "Schéma incomplet (pi_uid_testnet). Exécutez supabase/pi-uid-testnet.sql puis redéployez pi-auth + pi-a2u.";
      } else if (!HAS_DEDICATED_A2U_KEY) {
        warning = "Config A2U incomplète côté Edge (clé dédiée absente).";
      } else if (seedProbe && seedProbe.diagnosis) {
        warning = seedProbe.diagnosis;
      } else if (testnetProfiles === 0) {
        warning =
          "Aucun pi_uid_testnet en base. Allow via PiApps (scopes username + payments + wallet_address).";
      }
      return json({
        ok: true,
        action: "status",
        hasApiKey: !!PI_API_KEY || API_KEYS.length > 0,
        hasWalletSeed: keypairOk,
        walletPublicKey: pub || null,
        seedOnTestnet: seedProbe ? seedProbe.onTestnet : null,
        seedOnMainnet: seedProbe ? seedProbe.onMainnet : null,
        seedDiagnosis: seedProbe ? seedProbe.diagnosis : null,
        adminUsersRestricted: ADMIN_USERS.length > 0,
        networkHint: "testnet",
        usingDedicatedA2uKey: HAS_DEDICATED_A2U_KEY,
        configuredKeyNames: CONFIGURED_KEY_NAMES,
        testnetKeyNames: TESTNET_KEYS.map((k) => k.name),
        mainnetKeyNames: MAINNET_KEYS.map((k) => k.name),
        schemaReady,
        testnetProfiles,
        schemaError,
        warning,
        signinTestnetUrl: SIGNIN_TESTNET_URL,
      });
    }

    if (action === "progress") {
      const { data, error } = await db
        .from("pi_payments")
        .select("payment_id, pi_username, txid, amount, meta, completed_at, status")
        .eq("status", "completed")
        .order("completed_at", { ascending: false })
        .limit(300);
      if (error) throw new Error(error.message);
      const a2u = (data || []).filter((row) => {
        const meta = (row as { meta?: { kind?: string; direction?: string } }).meta;
        if (!meta || meta.direction !== "app_to_user") return false;
        /* Admin A2U + retraits user (withdraw_pi) comptent tous pour 5 wallets */
        return meta.kind === "a2u" || meta.kind === "withdraw_pi";
      });
      const seen: Record<string, true> = {};
      const unique: Array<{
        uid: string;
        username: string | null;
        paymentId: string;
        txid: string | null;
        completedAt: string | null;
      }> = [];
      for (let i = 0; i < a2u.length; i++) {
        const row = a2u[i] as {
          payment_id: string;
          pi_username?: string | null;
          txid?: string | null;
          completed_at?: string | null;
          meta?: { recipient_uid?: string };
        };
        const uid = String(row.meta?.recipient_uid || "").trim();
        if (!uid || seen[uid]) continue;
        seen[uid] = true;
        unique.push({
          uid,
          username: row.pi_username || null,
          paymentId: row.payment_id,
          txid: row.txid || null,
          completedAt: row.completed_at || null,
        });
      }
      const target = 5;
      return json({
        ok: true,
        action: "progress",
        uniqueCount: unique.length,
        target,
        remaining: Math.max(0, target - unique.length),
        ready: unique.length >= target,
        recipients: unique,
      });
    }

    if (action === "list_recipients") {
      const filter = String(payload.filter || "all").toLowerCase();
      const PROFILE_COLS =
        "id, username, pi_username, pi_uid, pi_uid_testnet, pi_last_auth_network, created_at";

      type ProfileRow = {
        id: string;
        username?: string | null;
        pi_username?: string | null;
        pi_uid?: string | null;
        pi_uid_testnet?: string | null;
        pi_last_auth_network?: string | null;
        created_at?: string | null;
      };

      const mapRow = (r: ProfileRow) => {
        const testnetUid = String(r.pi_uid_testnet || "").trim();
        const mainnetUid = String(r.pi_uid || "").trim();
        if (!testnetUid && !mainnetUid) return null;
        const testnetReady = !!testnetUid;
        return {
          id: r.id,
          username: r.username,
          pi_username: r.pi_username,
          pi_uid: mainnetUid || null,
          pi_uid_testnet: testnetUid || null,
          pi_last_auth_network: r.pi_last_auth_network || null,
          created_at: r.created_at,
          network: testnetReady ? "testnet" : "mainnet_only",
          testnetReady,
          a2uUid: testnetUid || null,
        };
      };

      /* Toujours charger les Testnet prêts à part — un .limit(80) sur created_at
       * enterrait les anciens profils (ex. amie100002) derrière 80 Mainnet récents. */
      const testnetQ = await db
        .from("profiles")
        .select(PROFILE_COLS)
        .not("pi_uid_testnet", "is", null)
        .neq("pi_uid_testnet", "")
        .order("created_at", { ascending: false })
        .limit(100);

      if (testnetQ.error) {
        if (/pi_uid_testnet|column/i.test(testnetQ.error.message)) {
          const legacy = await db
            .from("profiles")
            .select("id, username, pi_username, pi_uid, created_at")
            .not("pi_uid", "is", null)
            .neq("pi_uid", "")
            .order("created_at", { ascending: false })
            .limit(40);
          if (legacy.error) throw new Error(legacy.error.message);
          return json({
            ok: true,
            action: "list_recipients",
            schemaReady: false,
            warning:
              "Exécutez supabase/pi-uid-testnet.sql puis redéployez pi-auth/pi-a2u. En attendant, tous les uids listés sont traités comme Mainnet (risque user_not_found).",
            signinTestnetUrl: SIGNIN_TESTNET_URL,
            testnetCount: 0,
            mainnetOnlyCount: (legacy.data || []).length,
            recipients: (legacy.data || []).map((r) => ({
              ...r,
              pi_uid_testnet: null,
              network: "mainnet_only",
              testnetReady: false,
              a2uUid: null,
            })),
          });
        }
        throw new Error(testnetQ.error.message);
      }

      const testnetRows = ((testnetQ.data || []) as ProfileRow[])
        .map(mapRow)
        .filter(Boolean) as Array<Record<string, unknown>>;

      let mainnetRows: Array<Record<string, unknown>> = [];
      if (filter !== "testnet") {
        const mainnetQ = await db
          .from("profiles")
          .select(PROFILE_COLS)
          .not("pi_uid", "is", null)
          .neq("pi_uid", "")
          .order("created_at", { ascending: false })
          .limit(120);
        if (mainnetQ.error) throw new Error(mainnetQ.error.message);
        mainnetRows = ((mainnetQ.data || []) as ProfileRow[])
          .map(mapRow)
          .filter((r): r is Record<string, unknown> => !!r && !r.testnetReady)
          .slice(0, 80);
      }

      const seen: Record<string, true> = {};
      let recipients: Array<Record<string, unknown>> = [];
      const pushUnique = (rows: Array<Record<string, unknown>>) => {
        for (let i = 0; i < rows.length; i++) {
          const id = String(rows[i].id || "");
          if (!id || seen[id]) continue;
          seen[id] = true;
          recipients.push(rows[i]);
        }
      };

      if (filter === "testnet") {
        recipients = testnetRows;
      } else if (filter === "mainnet") {
        recipients = mainnetRows;
      } else {
        pushUnique(testnetRows);
        pushUnique(mainnetRows);
      }

      recipients.sort((a, b) => Number(b.testnetReady) - Number(a.testnetReady));

      return json({
        ok: true,
        action: "list_recipients",
        schemaReady: true,
        filter,
        signinTestnetUrl: SIGNIN_TESTNET_URL,
        testnetCount: testnetRows.length,
        mainnetOnlyCount: mainnetRows.length,
        recipients,
      });
    }

    if (action === "incomplete") {
      const data = await piFetch("/payments/incomplete_server_payments", "GET");
      return json({
        ok: true,
        action: "incomplete",
        payments:
          (data as { incomplete_server_payments?: PaymentDTO[] }).incomplete_server_payments ||
          [],
      });
    }

    if (action === "cancel") {
      const paymentId = String(payload.paymentId || "");
      if (!paymentId) return json({ ok: false, error: "paymentId requis." }, 400);
      const cancelled = await piFetch(`/payments/${paymentId}/cancel`, "POST");
      await db
        .from("pi_payments")
        .update({ status: "cancelled" })
        .eq("payment_id", paymentId);
      return json({ ok: true, action: "cancel", payment: cancelled });
    }

    if (action === "resume") {
      const paymentId = String(payload.paymentId || "");
      if (!paymentId) return json({ ok: false, error: "paymentId requis." }, 400);
      const payment = (await piFetch(`/payments/${paymentId}`, "GET")) as PaymentDTO;
      let txid = payment.transaction?.txid || "";
      if (!txid) {
        txid = await submitOnChain(payment);
      }
      const completed = await piFetch(`/payments/${paymentId}/complete`, "POST", { txid });
      await db.from("pi_payments").upsert(
        {
          payment_id: paymentId,
          user_id: user.id,
          amount: Number(payment.amount) || 0.00000001,
          memo: payment.memo || "DCS A2U",
          status: "completed",
          txid,
          pi_username: payment.user_uid || "",
          completed_at: new Date().toISOString(),
          meta: { kind: "a2u", direction: "app_to_user", payment: completed },
        },
        { onConflict: "payment_id" }
      );
      return json({
        ok: true,
        action: "resume",
        paymentId,
        txid,
        payment: completed,
      });
    }

    if (action === "send") {
      const amount = Number(payload.amount);
      if (!(amount > 0)) {
        return json({ ok: false, error: "Montant invalide (ex. 0.0000001)." }, 400);
      }
      const memo = String(payload.memo || "DCS A2U Testnet").slice(0, 32);
      const { piUid, profileId, username } = await resolveRecipient(
        db,
        String(payload.uid || ""),
        String(payload.username || "")
      );

      try {
        await reconcileIncompleteA2u(PI_API_KEY);
      } catch {
        /* best-effort */
      }
      const created = await createA2uPayment(
        {
          payment: {
            amount: normalizePiAmount(amount),
            memo: String(memo).slice(0, 28),
            metadata: {
              kind: "a2u",
              app: "DCS",
              purpose: "testnet_unique_wallets",
              to_username: username || null,
            },
            uid: piUid,
          },
        },
        PI_API_KEY
      );

      const paymentId = created.identifier;
      if (!paymentId) throw new Error("Pi n’a pas renvoyé d’identifier.");

      await db.from("pi_payments").upsert(
        {
          payment_id: paymentId,
          user_id: profileId || user.id,
          amount,
          memo,
          status: "a2u_created",
          pi_username: username || piUid,
          meta: {
            kind: "a2u",
            direction: "app_to_user",
            recipient_uid: piUid,
            stage: "created",
          },
        },
        { onConflict: "payment_id" }
      );

      const txid = await submitOnChain(created);
      const completed = await piFetch(`/payments/${paymentId}/complete`, "POST", { txid });

      await db.from("pi_payments").upsert(
        {
          payment_id: paymentId,
          user_id: profileId || user.id,
          amount,
          memo,
          status: "completed",
          txid,
          pi_username: username || piUid,
          completed_at: new Date().toISOString(),
          meta: {
            kind: "a2u",
            direction: "app_to_user",
            recipient_uid: piUid,
            payment: completed,
          },
        },
        { onConflict: "payment_id" }
      );

      return json({
        ok: true,
        action: "send",
        paymentId,
        txid,
        amount,
        recipientUid: piUid,
        recipientUsername: username || null,
        toAddress: created.to_address,
        network: created.network,
        payment: completed,
      });
    }

    return json(
      {
        ok: false,
        error:
          "action inconnue (withdraw_self|status|progress|list_recipients|incomplete|cancel|resume|send)",
      },
      400
    );
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    let message = raw;
    const detail =
      err && typeof err === "object" && "payload" in err
        ? (err as { payload?: Record<string, unknown> }).payload
        : undefined;
    let code: string | null = null;
    if (/missing_scope|wallet_address/i.test(raw)) {
      message = MISSING_SCOPE_FR;
      code = "missing_wallet_address_scope";
    } else if (/user_not_found|was not found/i.test(raw)) {
      message = USER_NOT_FOUND_FR;
      code = "pi_uid_not_found";
    } else if (/feature is not available|feature_not_available/i.test(raw)) {
      message = FEATURE_UNAVAILABLE_FR;
      code = "pi_a2u_feature_unavailable";
    } else if (/ongoing_payment_found/i.test(raw)) {
      message =
        "Paiement A2U incomplet encore ouvert. Réessayez Retirer (DCS nettoie automatiquement).";
      code = "ongoing_payment_found";
    } else if (/pi_uid_testnet|column/i.test(raw)) {
      message =
        "Schéma incomplet : exécutez supabase/pi-uid-testnet.sql dans le SQL Editor, redéployez pi-auth + pi-a2u.";
      code = "schema_incomplete";
    }
    const stage =
      err && typeof err === "object" && "stage" in err
        ? String((err as { stage?: string }).stage || "")
        : "";
    const errDetail =
      err && typeof err === "object" && "detail" in err
        ? (err as { detail?: unknown }).detail
        : detail;
    return json(
      {
        ok: false,
        error: message,
        detail: serializeDetail(errDetail),
        stage: stage || null,
        code,
        signinTestnetUrl: SIGNIN_TESTNET_URL,
      },
      500
    );
  }
});
