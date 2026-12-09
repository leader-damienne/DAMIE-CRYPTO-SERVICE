/* Publicité récompensée Pi — bouton wallet, crédit seulement après vérif serveur. */
(function (global) {
  "use strict";

  function cfg() {
    return global.DCS_CONFIG || {};
  }

  function status(el, text) {
    if (el) el.textContent = text;
  }

  function adsApi() {
    return global.Pi && global.Pi.Ads ? global.Pi.Ads : null;
  }

  function resultOf(res) {
    if (!res) return "";
    if (typeof res === "string") return res;
    return String(res.result || "");
  }

  async function ensureReady(ads) {
    var ready = await ads.isAdReady("rewarded");
    if (ready && ready.ready === true) return true;
    var loaded = await ads.requestAd("rewarded");
    return resultOf(loaded) === "AD_LOADED" || (loaded && loaded.ready === true);
  }

  async function creditAd(adId) {
    var DCS = global.DCS || {};
    var session = "";
    if (DCS.backend && DCS.backend.client) {
      var got = await DCS.backend.client.auth.getSession();
      session = (got.data && got.data.session && got.data.session.access_token) || "";
    }
    if (!session) throw new Error("Connectez-vous avec Pi avant de récupérer la récompense.");
    var base = String(cfg().supabaseUrl || "").replace(/\/$/, "");
    var res = await fetch(base + "/functions/v1/pi-ads", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg().supabaseAnonKey || "",
        Authorization: "Bearer " + session
      },
      body: JSON.stringify({ adId: adId })
    });
    var data = {};
    try {
      data = await res.json();
    } catch (e) {
      data = {};
    }
    if (res.status === 404) {
      throw new Error("Publicité terminée. Le crédit de 0,01 PI s’active après le déploiement de la fonction pi-ads.");
    }
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || "Pi n’a pas encore confirmé cette publicité.");
    }
    return data;
  }

  async function watchAd(btn, el) {
    var ads = adsApi();
    if (!ads || !ads.showAd) {
      status(el, "Ouvrez DCS dans le Pi Browser. Les publicités Pi ne s’affichent pas dans Chrome.");
      return;
    }
    btn.disabled = true;
    status(el, "Chargement de la publicité…");
    try {
      var ready = await ensureReady(ads);
      if (!ready) {
        status(el, "Aucune publicité disponible pour le moment. Réessayez dans un instant.");
        return;
      }
      status(el, "Publicité en cours…");
      var shown = await ads.showAd("rewarded");
      var code = resultOf(shown);
      if (code === "AD_CLOSED") {
        status(el, "Publicité fermée avant la fin. Aucun PI crédité.");
        return;
      }
      if (code === "USER_UNAUTHENTICATED") {
        status(el, "Connectez-vous avec Pi, puis relancez la publicité.");
        return;
      }
      if (code === "ADS_NOT_SUPPORTED") {
        status(el, "Cette version du Pi Browser ne montre pas encore les publicités.");
        return;
      }
      if (code !== "AD_REWARDED") {
        status(el, "Publicité indisponible (" + (code || "erreur") + "). Réessayez plus tard.");
        return;
      }
      var adId = shown && shown.adId ? String(shown.adId) : "";
      if (!adId) {
        status(el, "Publicité terminée. Pi n’a pas encore donné d’identifiant : aucun PI crédité.");
        return;
      }
      status(el, "Vérification Pi…");
      var credited = await creditAd(adId);
      status(el, credited.already
        ? "Cette publicité a déjà été créditée."
        : "0,01 PI ajouté à votre solde DCS.");
      if (global.DCS && global.DCS.backend && global.DCS.backend.loadWallet) {
        await global.DCS.backend.loadWallet();
      }
    } catch (err) {
      status(el, (err && err.message) ? err.message : "Publicité interrompue.");
    } finally {
      btn.disabled = false;
    }
  }

  function init() {
    var btn = document.getElementById("pi-ad-btn");
    var el = document.getElementById("pi-ad-status");
    if (!btn || btn.getAttribute("data-ads-bound") === "1") return;
    btn.setAttribute("data-ads-bound", "1");
    btn.addEventListener("click", function () {
      watchAd(btn, el);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
