// Supabase Edge Function — login DCS via Pi Authentication SDK
// Deploy: supabase functions deploy pi-auth-testnet --no-verify-jwt
// Secrets: PI_API_KEY, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL (auto)
// Optional: PI_AUTH_SECRET (sinon SERVICE_ROLE_KEY)

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const PI_API_BASE = Deno.env.get("PI_API_BASE") || "https://api.minepi.com";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";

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

function admin() {
  return createClient(SUPABASE_URL, SERVICE_KEY);
}

async function derivePassword(piUid: string): Promise<string> {
  const secret = Deno.env.get("PI_AUTH_SECRET") || SERVICE_KEY || "dcs-pi-auth";
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode("dcs-pi:" + piUid)
  );
  const hex = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return "Pi!" + hex.slice(0, 48);
}

function piEmail(piUid: string) {
  const safe = String(piUid || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 48);
  return `pi.${safe || "user"}@auth.dcs.app`;
}

/** Normalise pseudo Pi/DCS (amie10000 ≈ amie100002 ≈ Damie10000). */
function nameStem(raw: string) {
  return String(raw || "")
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[^a-z0-9]/g, "")
    .replace(/\d+$/, "");
}

function digitsTail(raw: string) {
  const m = String(raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .match(/(\d{3,})$/);
  return m ? m[1] : "";
}

function digitsRelated(a: string, b: string) {
  const da = digitsTail(a);
  const db = digitsTail(b);
  if (!da || !db) return false;
  return da === db || da.startsWith(db) || db.startsWith(da);
}

/** stems proches : égal, ou damie≈amie (suffixe, écart ≤ 2 lettres). */
function stemsRelated(sa: string, sb: string) {
  if (!sa || !sb || sa.length < 4 || sb.length < 4) return false;
  if (sa === sb) return true;
  if (
    (sa.endsWith(sb) || sb.endsWith(sa)) &&
    Math.abs(sa.length - sb.length) <= 2
  ) {
    return true;
  }
  return false;
}

function namesLikelySame(a: string, b: string) {
  const na = String(a || "")
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[^a-z0-9]/g, "");
  const nb = String(b || "")
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[^a-z0-9]/g, "");
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 5 && nb.length >= 5 && (na.startsWith(nb) || nb.startsWith(na))) {
    return true;
  }
  const sa = nameStem(na);
  const sb = nameStem(nb);
  if (sa && sb && sa.length >= 4 && sa === sb) return true;
  /* Damie10000 ↔ amie10000 / amie100002 : stem suffixe + mêmes chiffres */
  if (stemsRelated(sa, sb) && digitsRelated(na, nb)) return true;
  return false;
}

type ProfileNameRow = {
  id: string;
  username?: string | null;
  pi_username?: string | null;
  display_name?: string | null;
};

function rowNameMatches(piName: string, row: ProfileNameRow) {
  return (
    namesLikelySame(piName, String(row.username || "")) ||
    namesLikelySame(piName, String(row.pi_username || "")) ||
    namesLikelySame(piName, String(row.display_name || ""))
  );
}

async function profileStrength(
  db: ReturnType<typeof admin>,
  profileId: string
) {
  if (!profileId) {
    return { walletTotal: 0, piBalance: 0, walletRows: 0, txCount: 0 };
  }
  const { data: walletRows } = await db
    .from("wallets")
    .select("symbol, amount")
    .eq("user_id", profileId);
  const { count: txCount } = await db
    .from("transactions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", profileId);

  let walletTotal = 0;
  let piBalance = 0;
  let walletCount = 0;
  (walletRows || []).forEach((row) => {
    const amt = Number(row.amount) || 0;
    if (amt > 0) walletCount += 1;
    walletTotal += amt;
    if (String(row.symbol || "").toUpperCase() === "PI") {
      piBalance += amt;
    }
  });
  return {
    walletTotal,
    piBalance,
    walletRows: walletCount,
    txCount: Number(txCount || 0),
  };
}

/**
 * Tous les profils doublons d’un Allow Pi (tous utilisateurs) :
 * même stem de pseudo / même pi_uid / même pi_uid_testnet.
 */
async function findDuplicateProfileIds(
  db: ReturnType<typeof admin>,
  username: string,
  piUid: string,
  excludeId: string
) {
  const name = String(username || "").trim();
  const seen: Record<string, true> = {};
  if (excludeId) seen[excludeId] = true;
  const sourceIds: string[] = [];

  const pushIds = (rows: Array<{ id: string }> | null | undefined) => {
    (rows || []).forEach((row) => {
      if (!row?.id || seen[row.id]) return;
      seen[row.id] = true;
      sourceIds.push(row.id);
    });
  };

  const acceptFuzzy = (rows: ProfileNameRow[] | null | undefined) => {
    (rows || []).forEach((row) => {
      if (!row?.id || seen[row.id]) return;
      if (name && rowNameMatches(name, row)) pushIds([{ id: row.id }]);
    });
  };

  if (name) {
    pushIds((await db.from("profiles").select("id").ilike("username", name).limit(40)).data);
    pushIds((await db.from("profiles").select("id").ilike("pi_username", name).limit(40)).data);
    pushIds((await db.from("profiles").select("id").ilike("display_name", name).limit(40)).data);

    const stem = nameStem(name);
    const fuzzyCols = "id, username, pi_username, display_name";
    if (stem.length >= 4) {
      /* %amie% trouve aussi Damie10000 (préfixe D) */
      const pat = "%" + stem + "%";
      acceptFuzzy(
        (await db.from("profiles").select(fuzzyCols).ilike("username", pat).limit(50)).data
      );
      acceptFuzzy(
        (await db.from("profiles").select(fuzzyCols).ilike("pi_username", pat).limit(50)).data
      );
      acceptFuzzy(
        (await db.from("profiles").select(fuzzyCols).ilike("display_name", pat).limit(50)).data
      );
    }
  }

  if (piUid) {
    pushIds((await db.from("profiles").select("id").eq("pi_uid", piUid).limit(40)).data);
    pushIds((await db.from("profiles").select("id").eq("pi_uid_testnet", piUid).limit(40)).data);
  }

  return sourceIds;
}

/**
 * À chaque Allow : fusionne les soldes des doublons vers le profil de session actif.
 * S’applique à tous les utilisateurs (pas seulement un compte).
 */
async function consolidateWalletsToTarget(
  db: ReturnType<typeof admin>,
  targetId: string,
  username: string,
  piUid: string
) {
  if (!targetId) return;
  const sourceIds = await findDuplicateProfileIds(db, username, piUid, targetId);

  for (let i = 0; i < sourceIds.length; i++) {
    const sourceId = sourceIds[i];
    const { data: srcWallets } = await db
      .from("wallets")
      .select("symbol, amount")
      .eq("user_id", sourceId);
    for (let k = 0; k < (srcWallets || []).length; k++) {
      const w = srcWallets![k];
      const addAmt = Number(w.amount) || 0;
      if (!(addAmt > 0) || !w.symbol) continue;
      const sym = String(w.symbol).toUpperCase();
      const { data: tgtW } = await db
        .from("wallets")
        .select("amount")
        .eq("user_id", targetId)
        .eq("symbol", sym)
        .maybeSingle();
      const newAmt = (Number(tgtW?.amount) || 0) + addAmt;
      await db.from("wallets").upsert(
        { user_id: targetId, symbol: sym, amount: newAmt },
        { onConflict: "user_id,symbol" }
      );
      await db
        .from("wallets")
        .update({ amount: 0 })
        .eq("user_id", sourceId)
        .eq("symbol", sym);
    }
  }
}

/** Valide le accessToken Pi : GET https://api.minepi.com/v2/me (Bearer) — pas de PI_API_KEY. */
async function verifyPiUser(accessToken: string) {
  const res = await fetch(`${PI_API_BASE}/v2/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    throw new Error(
      (data as { error?: string; message?: string }).error ||
        (data as { message?: string }).message ||
        `Pi /me ${res.status}`
    );
  }
  const uid = String(
    (data as { uid?: string }).uid ||
      (data as { user?: { uid?: string } }).user?.uid ||
      ""
  );
  const username = String(
    (data as { username?: string }).username ||
      (data as { user?: { username?: string } }).user?.username ||
      ""
  );
  if (!uid) throw new Error("Réponse Pi /me sans uid.");
  return { uid, username: username || ("pi_" + uid.slice(0, 8)) };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, error: "POST only" }, 405);

  try {
    if (!SUPABASE_URL || !SERVICE_KEY) {
      return json({ ok: false, error: "Supabase mal configuré." }, 500);
    }

    const payload = await req.json();
    /* Diagnostic client (sans token) — logs Supabase uniquement */
    if (String(payload.action || "") === "diag") {
      const origin = String(req.headers.get("origin") || "");
      const referer = String(req.headers.get("referer") || "").slice(0, 180);
      console.log(
        JSON.stringify({
          tag: "dcs_pi_diag",
          step: String(payload.step || ""),
          host: String(payload.host || ""),
          href: String(payload.href || "").slice(0, 180),
          build: String(payload.build || ""),
          detail: payload.detail ?? null,
          origin: origin.slice(0, 120),
          referer,
          ts: new Date().toISOString()
        })
      );
      return json({ ok: true, action: "diag" });
    }

    const accessToken = String(payload.accessToken || payload.access_token || "");
    if (!accessToken) {
      return json({ ok: false, error: "accessToken Pi manquant." }, 400);
    }

    const piUser = await verifyPiUser(accessToken);
    const isSandbox =
      payload.sandbox === true ||
      payload.sandbox === "true" ||
      String(payload.network || "").toLowerCase() === "testnet";
    const email = piEmail(piUser.uid);
    const password = await derivePassword(piUser.uid);
    const db = admin();
    const referredBy = String(
      payload.referred_by || payload.referredBy || ""
    )
      .trim()
      .replace(/^@+/, "");
    const referredMeta = referredBy && referredBy !== "—" ? referredBy : "";
    const preferredProfileId = String(
      payload.linkProfileId ||
        payload.preferredProfileId ||
        payload.currentProfileId ||
        ""
    ).trim();
    const rememberedProfileId = String(
      payload.rememberedProfileId || payload.sessionProfileId || ""
    ).trim();
    const currentUsername = String(
      payload.currentUsername || payload.current_username || ""
    ).trim();

    /* 1) Compte déjà lié à ce Pi uid (Mainnet pi_uid OU Testnet pi_uid_testnet) */
    let linkedByUid = false;
    let existing = await db
      .from("profiles")
      .select("id, email, username, pi_uid, pi_uid_testnet, pi_username, created_at")
      .eq("pi_uid", piUser.uid)
      .maybeSingle();
    if (existing.data?.id) linkedByUid = true;
    if (!existing.data?.id) {
      const byTestnet = await db
        .from("profiles")
        .select("id, email, username, pi_uid, pi_uid_testnet, pi_username, created_at")
        .eq("pi_uid_testnet", piUser.uid)
        .maybeSingle();
      if (byTestnet.data?.id) {
        existing = byTestnet;
        linkedByUid = true;
      }
    }

    /*
     * 2) Pas encore de lien uid : réutiliser un profil au même stem de pseudo
     *    (évite un 3e compte vide). Si déjà lié par uid → on garde ce profil
     *    de session ; les soldes des doublons seront fusionnés dedans après.
     */
    if (!linkedByUid) {
      const preferredIds = [preferredProfileId, rememberedProfileId].filter(Boolean);
      for (let i = 0; i < preferredIds.length; i++) {
        const wantedId = preferredIds[i];
        const preferred = await db
          .from("profiles")
          .select("id, email, username, pi_uid, pi_uid_testnet, pi_username, display_name, created_at")
          .eq("id", wantedId)
          .maybeSingle();
        if (!preferred.data?.id) continue;
        const row = preferred.data;
        const linkedName =
          rowNameMatches(piUser.username, row) ||
          rowNameMatches(currentUsername, row) ||
          namesLikelySame(piUser.username, currentUsername);
        const strength = await profileStrength(db, row.id);
        if (
          linkedName ||
          strength.walletTotal > 0 ||
          strength.txCount > 0 ||
          String(row.pi_uid || "").trim() ||
          String(row.pi_uid_testnet || "").trim()
        ) {
          existing = {
            data: {
              id: row.id,
              email: row.email,
              username: row.username,
              pi_uid: row.pi_uid,
              pi_uid_testnet: row.pi_uid_testnet,
              pi_username: row.pi_username,
              created_at: row.created_at,
            },
            error: null,
          } as typeof existing;
          break;
        }
      }
    }

    if (!linkedByUid && !existing.data?.id && piUser.username) {
      const name = piUser.username;
      const seen: Record<string, true> = {};
      const candidates: Array<{
        id: string;
        email: string | null;
        username: string | null;
        pi_uid: string | null;
        pi_username: string | null;
        display_name?: string | null;
        created_at: string | null;
      }> = [];

      const pushRows = (
        rows: Array<{
          id: string;
          email: string | null;
          username: string | null;
          pi_uid: string | null;
          pi_username: string | null;
          display_name?: string | null;
          created_at: string | null;
        }> | null
      ) => {
        (rows || []).forEach((row) => {
          if (!row?.id || seen[row.id]) return;
          seen[row.id] = true;
          candidates.push(row);
        });
      };

      const cols = "id, email, username, pi_uid, pi_username, display_name, created_at";
      pushRows((await db.from("profiles").select(cols).ilike("username", name).limit(20)).data);
      pushRows((await db.from("profiles").select(cols).ilike("pi_username", name).limit(20)).data);
      pushRows((await db.from("profiles").select(cols).ilike("display_name", name).limit(20)).data);

      const stem = nameStem(name);
      if (stem.length >= 4) {
        const pat = "%" + stem + "%";
        pushRows((await db.from("profiles").select(cols).ilike("username", pat).limit(30)).data);
        pushRows((await db.from("profiles").select(cols).ilike("pi_username", pat).limit(30)).data);
        pushRows((await db.from("profiles").select(cols).ilike("display_name", pat).limit(30)).data);
      }

      let bestId = "";
      let bestEmail: string | null = null;
      let bestUsername: string | null = null;
      let bestPiAmt = -1;
      let bestWalletTotal = -1;
      let bestWalletRows = -1;
      let bestTxCount = -1;
      let bestCreated = "";

      for (let i = 0; i < candidates.length; i++) {
        const row = candidates[i];
        if (!rowNameMatches(name, row)) continue;
        const strength = await profileStrength(db, row.id);
        const piAmt = strength.piBalance;
        const created = String(row.created_at || "");
        if (
          strength.walletTotal > bestWalletTotal ||
          (strength.walletTotal === bestWalletTotal &&
            (strength.txCount > bestTxCount ||
              (strength.txCount === bestTxCount &&
                (piAmt > bestPiAmt ||
                  (piAmt === bestPiAmt &&
                    (strength.walletRows > bestWalletRows ||
                      (strength.walletRows === bestWalletRows &&
                        (!bestCreated || created < bestCreated))))))))
        ) {
          bestId = row.id;
          bestEmail = row.email;
          bestUsername = row.username;
          bestPiAmt = piAmt;
          bestWalletTotal = strength.walletTotal;
          bestWalletRows = strength.walletRows;
          bestTxCount = strength.txCount;
          bestCreated = created;
        }
      }

      if (bestId) {
        existing = {
          data: {
            id: bestId,
            email: bestEmail,
            username: bestUsername,
            pi_uid: piUser.uid,
            pi_username: name,
            created_at: bestCreated,
          },
          error: null,
        } as typeof existing;
      }
    }

    let authUserId = existing.data?.id as string | undefined;
    /* Toujours l’e-mail du profil existant — ne jamais le réécrire vers
     * pi.{testnetUid}@… (UID Testnet ≠ Mainnet → « Error updating user » / doublon). */
    let loginEmail = String(existing.data?.email || "").trim() || email;

    if (authUserId) {
      const userMeta = {
        pi_uid: piUser.uid,
        pi_username: piUser.username,
        username: existing.data?.username || piUser.username,
        auth_provider: "pi",
        pi_network: isSandbox ? "testnet" : "mainnet",
      };

      /* Password + metadata uniquement — pas d’email (évite conflit Auth). */
      let upd = await db.auth.admin.updateUserById(authUserId, {
        password,
        user_metadata: userMeta,
      });

      if (upd.error) {
        /* Soft retry : password seul si metadata rejetée */
        const retryPwd = await db.auth.admin.updateUserById(authUserId, {
          password,
        });
        if (retryPwd.error) {
          const raw =
            retryPwd.error.message ||
            upd.error.message ||
            "Error updating user";
          if (/email|already|registered|exists|duplicate|unique/i.test(raw)) {
            throw new Error(
              "Compte existant : conflit e-mail Auth. Allow Testnet n’a pas besoin de changer l’e-mail — redéployez pi-auth-testnet puis réessayez."
            );
          }
          throw new Error(
            "Impossible de rafraîchir le mot de passe du compte existant (" +
              raw +
              "). Réessayez Allow Testnet."
          );
        }
        /* Metadata best-effort (ne bloque pas Allow) */
        await db.auth.admin.updateUserById(authUserId, {
          user_metadata: userMeta,
        });
      }
    } else {
      const created = await db.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          pi_uid: piUser.uid,
          pi_username: piUser.username,
          username: piUser.username,
          auth_provider: "pi",
          pi_network: isSandbox ? "testnet" : "mainnet",
          referred_by: referredMeta,
          invite_code: piUser.username,
        },
      });
      if (created.error) {
        if (/already|registered|exists/i.test(created.error.message)) {
          const authClientTry = createClient(SUPABASE_URL, ANON_KEY || SERVICE_KEY);
          const retry = await authClientTry.auth.signInWithPassword({
            email,
            password,
          });
          if (retry.error || !retry.data.user) {
            throw new Error(created.error.message);
          }
          authUserId = retry.data.user.id;
          loginEmail = email;
        } else {
          throw new Error(created.error.message);
        }
      } else {
        authUserId = created.data.user?.id;
        loginEmail = email;
      }
    }

    if (!authUserId) throw new Error("Impossible de créer la session DCS.");

    /* Attendre le trigger profil si besoin */
    for (let i = 0; i < 6; i++) {
      const { data: prof } = await db
        .from("profiles")
        .select("id")
        .eq("id", authUserId)
        .maybeSingle();
      if (prof?.id) break;
      await new Promise((r) => setTimeout(r, 250));
    }

    /* Libérer les uids sur les autres profils avant rattachement */
    if (isSandbox) {
      const clearOther = await db
        .from("profiles")
        .update({ pi_uid_testnet: null })
        .eq("pi_uid_testnet", piUser.uid)
        .neq("id", authUserId);
      if (clearOther.error && /pi_uid_testnet|column/i.test(clearOther.error.message)) {
        throw new Error(
          "Colonne pi_uid_testnet absente. Exécutez supabase/pi-uid-testnet.sql dans le SQL Editor, puis redéployez pi-auth-testnet."
        );
      }
      /* Testnet : ne PAS écraser pi_uid Mainnet (sinon A2U/list confond les réseaux) */
      const updTestnet = await db
        .from("profiles")
        .update({
          pi_uid_testnet: piUser.uid,
          pi_username: piUser.username,
          pi_last_auth_network: "testnet",
          display_name: piUser.username,
        })
        .eq("id", authUserId)
        .select("id, pi_uid_testnet, pi_last_auth_network")
        .maybeSingle();
      if (updTestnet.error) {
        if (/pi_uid_testnet|pi_last_auth_network|column/i.test(updTestnet.error.message)) {
          throw new Error(
            "Colonne pi_uid_testnet absente. Exécutez supabase/pi-uid-testnet.sql, puis : supabase functions deploy pi-auth-testnet --no-verify-jwt"
          );
        }
        throw new Error(updTestnet.error.message);
      }
      if (!updTestnet.data?.pi_uid_testnet) {
        throw new Error(
          "Allow Testnet OK côté Pi, mais pi_uid_testnet non enregistré. Vérifiez le SQL pi-uid-testnet.sql et redéployez pi-auth-testnet."
        );
      }
    } else {
      await db
        .from("profiles")
        .update({ pi_uid: null })
        .eq("pi_uid", piUser.uid)
        .neq("id", authUserId);
      const updMain = await db
        .from("profiles")
        .update({
          pi_uid: piUser.uid,
          pi_username: piUser.username,
          pi_last_auth_network: "mainnet",
          display_name: piUser.username,
        })
        .eq("id", authUserId);
      if (updMain.error) throw new Error(updMain.error.message);
    }

    /*
     * Chaque Allow (tous users) : ramener les soldes des profils doublons
     * (stem pseudo / pi_uid / pi_uid_testnet) vers LE profil de session actif.
     */
    try {
      await consolidateWalletsToTarget(db, authUserId, piUser.username, piUser.uid);
    } catch (_mergeErr) {
      /* Ne pas bloquer le login si la fusion échoue */
    }

    /* Rattacher le parrain uniquement au 1er enregistrement (referred_by vide) */
    if (referredMeta) {
      const { data: profRef } = await db
        .from("profiles")
        .select("referred_by")
        .eq("id", authUserId)
        .maybeSingle();
      const currentRef = String((profRef && profRef.referred_by) || "").trim();
      if (!currentRef) {
        await db
          .from("profiles")
          .update({ referred_by: referredMeta })
          .eq("id", authUserId);
      }
    }

    const authClient = createClient(SUPABASE_URL, ANON_KEY || SERVICE_KEY);
    const signed = await authClient.auth.signInWithPassword({
      email: loginEmail,
      password,
    });
    if (signed.error || !signed.data.session) {
      throw new Error(signed.error?.message || "Session Supabase impossible.");
    }

    const session = signed.data.session;
    return json({
      ok: true,
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      expires_in: session.expires_in,
      token_type: session.token_type,
      user: {
        id: authUserId,
        pi_uid: piUser.uid,
        username: piUser.username,
        network: isSandbox ? "testnet" : "mainnet",
        pi_uid_testnet: isSandbox ? piUser.uid : undefined,
      },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    /* Colonne absente → SQL pi-uid-testnet.sql pas encore exécuté */
    if (/pi_uid_testnet|pi_last_auth_network|column/i.test(msg)) {
      return json(
        {
          ok: false,
          error:
            "Schéma incomplet : exécutez supabase/pi-uid-testnet.sql dans le SQL Editor, puis redéployez pi-auth-testnet.",
        },
        400
      );
    }
    return json({ ok: false, error: msg }, 400);
  }
});
