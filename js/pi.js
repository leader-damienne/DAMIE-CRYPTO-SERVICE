/* DAMIE CRYPTO SERVICE — intégration Pi Network SDK (frontend) */
(function (global) {
  "use strict";

  var DCS = (global.DCS = global.DCS || {});

  function cfg() {
    return global.DCS_CONFIG || {};
  }

  function functionsUrl(name) {
    var base = (cfg().supabaseUrl || "").replace(/\/$/, "");
    return base + "/functions/v1/" + (name || "pi-payment");
  }

  /**
   * Doc Pi : Sandbox desktop = https://sandbox.minepi.com (iframe → Development URL).
   * Pi.init({ sandbox:true }) obligatoire dans ce cadre.
   */
  function isPiSandboxFrame() {
    try {
      if (/sandbox\.minepi\.com$/i.test(String(location.hostname || ""))) {
        return true;
      }
      if (
        document.referrer &&
        /sandbox\.minepi\.com/i.test(String(document.referrer))
      ) {
        return true;
      }
      var origins = location.ancestorOrigins;
      if (origins && origins.length) {
        for (var i = 0; i < origins.length; i++) {
          if (/sandbox\.minepi\.com/i.test(String(origins[i] || ""))) {
            return true;
          }
        }
      }
    } catch (e) {}
    return false;
  }

  /**
   * Entrée A2U Testnet (uid → pi_uid_testnet) : Netlify zasv, signin-testnet, ou Sandbox.
   */
  function isTestnetEntry() {
    try {
      if (global.__dcsTestnetEntry === true) return true;
      if (localStorage.getItem("dcs_testnet_entry") === "1") return true;
      if (sessionStorage.getItem("dcs_testnet_entry") === "1") return true;
      if (isPiSandboxFrame()) return true;
      var host = String(location.hostname || "").toLowerCase();
      /* Hôtess Testnet : test.appdcs.com (plan B), Netlify miroir, page signin-testnet. */
      if (host === "test.appdcs.com" || host === "testnet.appdcs.com") return true;
      if (/^test(\.|-)/i.test(host)) return true;
      if (/damie-crypto-service\.netlify\.app$/i.test(host)) return true;
      var path = String(location.pathname || "").toLowerCase();
      if (
        /signin-testnet\.html$/i.test(path) ||
        /\/signin-testnet\/?$/i.test(path)
      ) {
        return true;
      }
    } catch (e) {}
    return false;
  }

  function markTestnetEntry() {
    try {
      global.__dcsTestnetEntry = true;
      localStorage.setItem("dcs_testnet_entry", "1");
      sessionStorage.setItem("dcs_testnet_entry", "1");
      localStorage.removeItem("dcs_pi_sandbox");
      sessionStorage.removeItem("dcs_pi_sandbox");
      global.__dcsPiSandboxForced = false;
      if (global.DCS_CONFIG) global.DCS_CONFIG.piSandbox = false;
    } catch (e) {}
  }

  function shouldUseTestnetAuth(opts) {
    try {
      if (isTestnetEntry()) return true;
      if (opts && (opts.forceTestnetUid === true || opts.forceNativeAppNetwork === true)) {
        return true;
      }
      if (opts && opts.forceSandbox === true) return true;
    } catch (ePath) {}
    return false;
  }

  function ecosystemMode() {
    return cfg().piEcosystemMode !== false;
  }

  /**
   * Pi.init({ sandbox:true }) : obligatoire dans sandbox.minepi.com (doc Pi).
   * Entrée Develop Testnet native (bandeau) → sandbox:false.
   */
  function useSandbox() {
    try {
      if (isPiSandboxFrame()) return true;
      if (isTestnetEntry()) return false;
      var qp = new URLSearchParams(location.search || "");
      var hash = String(location.hash || "").replace(/^#/, "");
      var hp = new URLSearchParams(hash.indexOf("=") >= 0 ? hash : "");
      var flag =
        qp.get("piSandbox") ||
        qp.get("sandbox") ||
        hp.get("piSandbox") ||
        hp.get("sandbox") ||
        "";
      if (flag === "1" || flag === "true") {
        try {
          localStorage.setItem("dcs_pi_sandbox", "1");
          sessionStorage.setItem("dcs_pi_sandbox", "1");
        } catch (eSet) {}
        return true;
      }
      if (flag === "0" || flag === "false") {
        try {
          localStorage.removeItem("dcs_pi_sandbox");
          sessionStorage.removeItem("dcs_pi_sandbox");
        } catch (eClr) {}
        return false;
      }
      if (global.__dcsPiSandboxForced === true) return true;
      if (localStorage.getItem("dcs_pi_sandbox") === "1") return true;
      if (sessionStorage.getItem("dcs_pi_sandbox") === "1") return true;
    } catch (eQp) {}
    /* PiApps / prod : config true = sandbox SDK (pas A2U Develop) */
    if (cfg().piSandbox === true && !isTestnetEntry()) {
      try {
        localStorage.setItem("dcs_pi_sandbox", "1");
        sessionStorage.setItem("dcs_pi_sandbox", "1");
      } catch (ePersist) {}
      return true;
    }
    return false;
  }

  function getAccessToken() {
    try {
      if (DCS.backend && DCS.backend.client) {
        return DCS.backend.client.auth.getSession().then(function (res) {
          return (res.data && res.data.session && res.data.session.access_token) || "";
        });
      }
    } catch (e) {}
    return Promise.resolve("");
  }

  /** Réseau U2A pour pi-payment : Mainnet kpjr par défaut (appdcs.com). */
  function depositNetwork() {
    try {
      if (isTestnetEntry() || useSandbox()) return "testnet";
    } catch (eNet) {}
    return "mainnet";
  }

  function mapPiClientError(msg) {
    var raw = String(msg || "");
    if (/expir|developer.*(not|n.a pas) approv|n.a pas approuv/i.test(raw)) {
      return (
        "Paiement Pi expiré : le serveur n’a pas approuvé à temps. " +
        "Débloquer dépôt, puis Déposer à nouveau (restez sur DCS pendant l’approve)."
      );
    }
    if (/pending payment|needs to be handled/i.test(raw)) {
      return (
        "Un paiement Pi est encore en attente. Appuyez sur « Débloquer dépôt », " +
        "attendez la confirmation, puis réessayez Déposer / Retirer."
      );
    }
    if (/Pi API 400|\bstatus code 400\b/i.test(raw)) {
      return (
        "Annulation Pi refusée (400). Le paiement en attente n’a pas pu être libéré. " +
        "Réessayez « Débloquer dépôt » ; si ça continue, redéployez pi-payment."
      );
    }
    if (/status code 404|payment_not_found|Pi API 404/i.test(raw)) {
      if (depositNetwork() === "testnet") {
        return (
          "Dépôt Testnet introuvable (404). Sur Netlify le backend doit utiliser " +
          "PI_A2U_API_KEY (zasv), pas PI_API_KEY Mainnet. " +
          "Redéployez pi-payment, puis Débloquer dépôt et réessayez."
        );
      }
      return (
        "Dépôt Mainnet introuvable (404). Sur appdcs.com le backend doit utiliser " +
        "PI_API_KEY (kpjr), pas PI_A2U_API_KEY Testnet. " +
        "Redéployez pi-payment après correction, puis Débloquer dépôt."
      );
    }
    return raw;
  }

  function callPiBackend(action, body) {
    return getAccessToken().then(function (token) {
      if (!token) {
        return { ok: false, error: "Connectez-vous à DCS d'abord." };
      }
      var payload = Object.assign(
        { action: action, network: depositNetwork() },
        body || {}
      );
      return fetch(functionsUrl("pi-payment"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
          apikey: cfg().supabaseAnonKey || ""
        },
        body: JSON.stringify(payload)
      })
        .then(function (res) {
          return res.text().then(function (text) {
            var data = {};
            try {
              data = text ? JSON.parse(text) : {};
            } catch (eParse) {
              return {
                ok: false,
                error:
                  "Réponse pi-payment invalide (" +
                  res.status +
                  "). Redéployez pi-payment."
              };
            }
            if (!res.ok || !data.ok) {
              return {
                ok: false,
                error: mapPiClientError(
                  (data && data.error) || "Erreur serveur Pi (" + res.status + ")"
                )
              };
            }
            return data;
          });
        })
        .catch(function (err) {
          return {
            ok: false,
            error: (err && err.message) || "Erreur réseau pi-payment."
          };
        });
    });
  }

  /** Approve U2A avec retries + bascule réseau (évite « Paiement expiré »). */
  function approvePaymentWithRetry(paymentId, baseBody) {
    var primary = depositNetwork();
    var secondary = primary === "testnet" ? "mainnet" : "testnet";
    var attempts = [
      { network: primary },
      { network: primary },
      { network: secondary },
      { network: secondary }
    ];
    function attempt(i) {
      if (i >= attempts.length) {
        return Promise.resolve({
          ok: false,
          error:
            "Approve Pi échoué après plusieurs essais. Débloquer dépôt, " +
            "vérifiez que pi-payment est redéployé, puis réessayez."
        });
      }
      var net = attempts[i].network;
      var body = Object.assign({}, baseBody || {}, {
        paymentId: paymentId,
        network: net
      });
      return callPiBackend("approve", body).then(function (res) {
        if (res && res.ok) return res;
        var delay = i === 0 ? 250 : 600;
        return new Promise(function (resolve) {
          setTimeout(function () {
            resolve(attempt(i + 1));
          }, delay);
        });
      });
    }
    return attempt(0);
  }

  function isPiBrowser() {
    try {
      return !!(global.Pi && typeof global.Pi.init === "function");
    } catch (e) {
      return false;
    }
  }

  function ensurePiSdk() {
    return new Promise(function (resolve, reject) {
      if (isPiBrowser()) return resolve(global.Pi);
      var existing =
        document.querySelector('script[data-pi-sdk="1"]') ||
        document.querySelector('script[src*="sdk.minepi.com/pi-sdk"]');
      if (existing) {
        var tries = 0;
        var timer = setInterval(function () {
          tries += 1;
          if (isPiBrowser()) {
            clearInterval(timer);
            resolve(global.Pi);
          } else if (tries > 40) {
            clearInterval(timer);
            reject(new Error("SDK Pi chargé mais window.Pi indisponible (ouvrez dans Pi Browser)."));
          }
        }, 100);
        return;
      }
      var s = document.createElement("script");
      s.src = "https://sdk.minepi.com/pi-sdk.js";
      s.async = true;
      s.setAttribute("data-pi-sdk", "1");
      s.onload = function () {
        if (isPiBrowser()) resolve(global.Pi);
        else reject(new Error("SDK Pi chargé mais window.Pi indisponible."));
      };
      s.onerror = function () {
        reject(new Error("Impossible de charger sdk.minepi.com/pi-sdk.js"));
      };
      document.head.appendChild(s);
    });
  }

  var initPromise = null;
  var initSandboxUsed = null;

  /**
   * opts.forceNativeAppNetwork=true : Pi.init({ sandbox:false }) pour l’app
   * Testnet Develop (uid aligné sur PI_A2U_API_KEY).
   * opts.forceSandbox=true : sandbox.minepi.com (legacy ; souvent uid Mainnet).
   */
  function initPi(opts) {
    var inSandbox = isPiSandboxFrame() || !!(opts && opts.forceSandbox);
    var forceNative =
      !inSandbox &&
      (!!(opts && opts.forceNativeAppNetwork) || isTestnetEntry());
    if (isTestnetEntry() || forceNative || inSandbox) markTestnetEntry();
    var wantSandbox = false;
    if (inSandbox) {
      wantSandbox = true;
      try {
        if (global.DCS_CONFIG) global.DCS_CONFIG.piSandbox = true;
      } catch (eSbCfg) {}
    } else if (forceNative) {
      wantSandbox = false;
    } else if (opts && opts.forceSandbox === true) {
      wantSandbox = true;
      try {
        global.__dcsPiSandboxForced = true;
        localStorage.setItem("dcs_pi_sandbox", "1");
        sessionStorage.setItem("dcs_pi_sandbox", "1");
        if (global.DCS_CONFIG) global.DCS_CONFIG.piSandbox = true;
      } catch (eForce) {}
    } else {
      wantSandbox = useSandbox() ? true : false;
    }
    if (initPromise && initSandboxUsed === wantSandbox) return initPromise;
    /* Déjà initialisé (ex. init inline signin-testnet) — ne pas reset ready. */
    if (
      global.__dcsPiReady === true &&
      global.__dcsPiInitSandbox === wantSandbox &&
      global.Pi &&
      typeof global.Pi.authenticate === "function"
    ) {
      initSandboxUsed = wantSandbox;
      initPromise = Promise.resolve(global.Pi);
      return initPromise;
    }
    initPromise = null;
    global.__dcsPiReady = false;
    initSandboxUsed = wantSandbox;
    initPromise = ensurePiSdk()
      .then(function (Pi) {
        return Promise.resolve(
          Pi.init({ version: "2.0", sandbox: wantSandbox })
        ).then(function () {
          global.__dcsPiReady = true;
          global.__dcsPiInitSandbox = wantSandbox;
          global.__dcsPiNativeTestnet = forceNative && !wantSandbox;
          return Pi;
        });
      })
      .catch(function (err) {
        initPromise = null;
        initSandboxUsed = null;
        throw err;
      });
    return initPromise;
  }

  /**
   * Produit U2A : dépôt wallet DCS (User → App).
   * Memo / metadata alignés front + backend.
   */
  var DEPOSIT_PRODUCT = {
    kind: "deposit",
    memoPrefix: "DCS wallet deposit",
    app: "DAMIE_CRYPTO_SERVICE"
  };

  function onIncompletePaymentFound(payment) {
    if (!payment || !payment.identifier) {
      return Promise.resolve({ ok: true, skipped: true });
    }
    var paymentId = payment.identifier;
    var amount = Number(payment.amount) || 0;
    var memo = payment.memo || DEPOSIT_PRODUCT.memoPrefix;
    var network = depositNetwork();
    var txid =
      payment.transaction && payment.transaction.txid
        ? payment.transaction.txid
        : "";

    function clearStuck() {
      /* Annule côté Pi pour débloquer « Pending Payment Found ».
       * Essayer le réseau courant puis l’autre (Testnet ↔ Mainnet). */
      var primary = network === "testnet" ? "testnet" : "mainnet";
      var secondary = primary === "testnet" ? "mainnet" : "testnet";
      function cancelOn(net) {
        return callPiBackend("cancel", {
          paymentId: paymentId,
          amount: amount,
          memo: memo,
          kind: DEPOSIT_PRODUCT.kind,
          network: net
        });
      }
      return cancelOn(primary).then(function (res) {
        if (res && res.ok) return res;
        return cancelOn(secondary).then(function (res2) {
          if (res2 && res2.ok) return res2;
          return {
            ok: false,
            error:
              (res2 && res2.error) ||
              (res && res.error) ||
              "Impossible d’annuler le paiement en attente (Pi API)."
          };
        });
      });
    }

    /*
     * Le SDK Pi attend cette Promise : ne pas résoudre trop tôt,
     * sinon « A pending payment needs to be handled » / Pi API 400.
     * S’il y a un txid → complete ; sinon → cancel (pas d’approve aveugle).
     */
    var work;
    if (txid) {
      work = callPiBackend("complete", {
        paymentId: paymentId,
        txid: txid,
        amount: amount,
        kind: DEPOSIT_PRODUCT.kind,
        network: network
      }).then(function (done) {
        if (done && done.ok) return done;
        return clearStuck();
      });
    } else {
      work = clearStuck();
    }
    return work.catch(function (err) {
      return {
        ok: false,
        error: (err && err.message) || "Échec traitement paiement en attente."
      };
    });
  }

  /** Débloque un dépôt collé : Allow + cancel du paiement incomplet (await). */
  function clearPendingDeposit() {
    return initPi()
      .then(function () {
        return authenticate(PI_AUTH_SCOPES.slice());
      })
      .then(function () {
        return { ok: true, cleared: true };
      })
      .catch(function (err) {
        var msg = mapPiClientError((err && err.message) || String(err));
        if (/pending payment|needs to be handled|Pi API 400/i.test(msg)) {
          return {
            ok: false,
            error:
              "Paiement Pi encore en attente. Réessayez « Débloquer dépôt ». " +
              "Si ça échoue : redéployez pi-payment puis réessayez."
          };
        }
        return { ok: false, error: msg };
      });
  }

  /**
   * Auth Pi — A2U exige aussi wallet_address (sinon POST /payments → missing_scope).
   * Doc publique : username + payments ; A2U réel : + wallet_address.
   */
  var PI_AUTH_SCOPES = ["username", "payments", "wallet_address"];

  function authenticate(scopes, opts) {
    var sc = scopes && scopes.length ? scopes : PI_AUTH_SCOPES.slice();
    var inSandbox =
      isPiSandboxFrame() ||
      !!(opts && opts.forceSandbox && !opts.forceNativeAppNetwork);
    var forceNative =
      !inSandbox &&
      (!!(opts && opts.forceNativeAppNetwork) || isTestnetEntry());
    var forceSandbox = inSandbox || (!forceNative && !!(opts && opts.forceSandbox));
    var Pi = global.Pi;
    var wantSandbox = forceNative ? false : forceSandbox || useSandbox();
    var initMatches =
      global.__dcsPiReady && global.__dcsPiInitSandbox === wantSandbox;
    /* Appel direct dans le geste du doigt. Un .then() après await empêche Allow. */
    if (initMatches && Pi && typeof Pi.authenticate === "function") {
      return Promise.resolve(Pi.authenticate(sc, onIncompletePaymentFound));
    }
    var initOpts = forceNative
      ? { forceNativeAppNetwork: true }
      : forceSandbox || inSandbox
        ? { forceSandbox: true }
        : undefined;
    return initPi(initOpts).then(function (readyPi) {
      if (!readyPi || typeof readyPi.authenticate !== "function") {
        throw new Error(
          "Ouvrez DCS dans le Pi Browser pour vous connecter avec Pi."
        );
      }
      return readyPi.authenticate(sc, onIncompletePaymentFound);
    });
  }

  /**
   * Échange accessToken Pi → session Supabase DCS (après Pi.authenticate).
   * Entrée Testnet Develop / forceTestnetUid → écrire pi_uid_testnet (A2U).
   */
  function sessionFromPiAuth(auth, opts) {
    global.__dcsPiAuthResult = null;
    global.__dcsPiAuthScopes = null;
    var accessToken = auth && (auth.accessToken || auth.access_token);
    if (!accessToken) {
      return Promise.resolve({
        ok: false,
        error: "Jeton Pi manquant après authentification."
      });
    }
    var storeTestnetUid =
      isTestnetEntry() ||
      !!(opts && (opts.forceTestnetUid || opts.forceNativeAppNetwork)) ||
      !!(opts && opts.forceSandbox === true) ||
      useSandbox();
    if (isTestnetEntry() || (opts && opts.forceNativeAppNetwork)) {
      markTestnetEntry();
    } else if (storeTestnetUid && !isTestnetEntry()) {
      try {
        global.__dcsPiSandboxForced = true;
        localStorage.setItem("dcs_pi_sandbox", "1");
        sessionStorage.setItem("dcs_pi_sandbox", "1");
      } catch (eSb) {}
    }
    var sandbox = storeTestnetUid;
    var currentProfileId = "";
    var rememberedProfileId = "";
    var currentUsername = "";
    try {
      currentProfileId = String(
        (global.DCS && DCS.user && DCS.user.id) || ""
      ).trim();
      currentUsername = String(
        (global.DCS &&
          DCS.user &&
          (DCS.user.piUsername || DCS.user.username || DCS.user.displayName)) ||
          ""
      ).trim();
    } catch (eUser) {}
    try {
      var rawSession = localStorage.getItem("dcs_session") || "";
      if (rawSession) {
        var parsedSession = JSON.parse(rawSession);
        rememberedProfileId = String(parsedSession && parsedSession.userId).trim();
        if (!currentUsername) {
          currentUsername = String(parsedSession && parsedSession.username).trim();
        }
      }
    } catch (eSess) {}
    var authFn = shouldUseTestnetAuth(opts) ? "pi-auth-testnet" : "pi-auth";
    return fetch(functionsUrl(authFn), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg().supabaseAnonKey || ""
      },
      body: JSON.stringify({
        accessToken: accessToken,
        uid: auth.user && auth.user.uid,
        username: auth.user && auth.user.username,
        /* Testnet : stocker pi_uid_testnet sans écraser pi_uid Mainnet */
        sandbox: sandbox,
        network: sandbox ? "testnet" : "mainnet",
        linkProfileId: currentProfileId || undefined,
        rememberedProfileId: rememberedProfileId || undefined,
        currentUsername: currentUsername || undefined,
        referred_by: (function () {
          try {
            var r = localStorage.getItem("dcs_ref") || "";
            return r && r !== "—" ? r.replace(/^@+/, "") : "";
          } catch (e) {
            return "";
          }
        })()
      })
    }).then(function (res) {
      return res.json().then(function (data) {
        if (!res.ok || !data.ok) {
          return {
            ok: false,
            error: (data && data.error) || "Connexion Pi refusée (" + res.status + ")"
          };
        }
        if (!DCS.backend || !DCS.backend.client) {
          return { ok: false, error: "Backend DCS non prêt. Rechargez la page." };
        }
        return DCS.backend.client.auth
          .setSession({
            access_token: data.access_token,
            refresh_token: data.refresh_token
          })
          .then(function (sess) {
            if (sess.error) {
              return { ok: false, error: sess.error.message || "Session impossible." };
            }
            return DCS.auth.hydrate().then(function (ok) {
              return ok
                ? {
                    ok: true,
                    user: data.user,
                    piUid: (auth.user && auth.user.uid) || "",
                    accessToken: accessToken,
                    sandbox: sandbox
                  }
                : { ok: false, error: "Profil DCS introuvable après login Pi." };
            });
          });
      });
    });
  }

  /**
   * Connexion DCS via Pi Authentication.
   * Le backend (pi-auth) valide le accessToken avec GET /v2/me
   * Authorization: Bearer <accessToken> — pas de PI_API_KEY pour ce flux.
   */
  function loginWithPi(authPromise) {
    /* Toujours appeler Pi.authenticate (App Studio Verify doit le détecter — pas de cache) */
    try {
      sessionStorage.removeItem("dcs_pi_auto_auth");
    } catch (e0) {}
    global.__dcsPiAuthResult = null;
    global.__dcsEarlyPiAuthInFlight = null;
    var authOpts = isTestnetEntry()
      ? { forceNativeAppNetwork: true, forceTestnetUid: true }
      : undefined;
    var pending = authPromise || authenticate(PI_AUTH_SCOPES.slice(), authOpts);
    return Promise.resolve(pending)
      .then(function (auth) {
        return sessionFromPiAuth(auth, authOpts);
      })
      .catch(function (err) {
        var msg = (err && err.message) || String(err);
        if (/status code 404|404/i.test(msg)) {
          return {
            ok: false,
            error:
              "Connexion Pi impossible. Ouvrez DCS dans le Pi Browser et réessayez."
          };
        }
        if (/Pi Browser|indisponible|not available|undefined|sdk\.minepi/i.test(msg) || !global.Pi) {
          return {
            ok: false,
            error: "Ouvrez DCS dans le Pi Browser pour vous connecter avec Pi."
          };
        }
        return { ok: false, error: msg };
      });
  }

  /**
   * Ne pas auto-appeler authenticate sans TAP (sinon pas de fenêtre Allow).
   * L’overlay « Autoriser avec Pi » dans app.js déclenche authenticate.
   */
  function startEarlyPiAuth() {
    if (!ecosystemMode()) return Promise.resolve(null);
    return initPi().catch(function () {
      return null;
    });
  }

  /**
   * U2A — Dépôt Pi vers wallet DCS.
   * Exige await Pi.init via authenticate/initPi avant createPayment.
   * Scopes: username + payments.
   */
  function depositWithPi(amount) {
    var MIN_DEPOSIT_PI = 0.0000001;
    var amt = Number(amount);
    if (!(amt >= MIN_DEPOSIT_PI)) {
      return Promise.resolve({
        ok: false,
        error: "Montant minimum de dépôt : 0,0000001 PI."
      });
    }
    if (!DCS.user || !DCS.user.id) {
      return Promise.resolve({ ok: false, error: "Connectez-vous à DCS." });
    }

    var memo =
      DEPOSIT_PRODUCT.memoPrefix + " " + String(DCS.user.id).slice(0, 8);
    var network = depositNetwork();
    var metadata = {
      app: DEPOSIT_PRODUCT.app,
      product: DEPOSIT_PRODUCT.kind,
      kind: DEPOSIT_PRODUCT.kind,
      userId: DCS.user.id,
      amount: amt,
      network: network
    };

    /* init + auth + préchauffe jeton (approve doit partir immédiatement). */
    return initPi()
      .then(function () {
        return authenticate(PI_AUTH_SCOPES.slice());
      })
      .then(function (auth) {
        var Pi = global.Pi;
        if (!Pi || typeof Pi.createPayment !== "function") {
          return {
            ok: false,
            error: "Pi.createPayment indisponible. Ouvrez DCS dans le Pi Browser (PiApps)."
          };
        }
        return getAccessToken().then(function (token) {
          if (!token) {
            return {
              ok: false,
              error: "Session DCS expirée. Reconnectez-vous avec Pi, puis Déposer."
            };
          }
          return new Promise(function (resolve) {
          var settled = false;
          function finish(result) {
            if (settled) return;
            settled = true;
            if (result && result.error) {
              result.error = mapPiClientError(result.error);
            }
            resolve(result);
          }
          Pi.createPayment(
            {
              amount: amt,
              memo: memo,
              metadata: metadata
            },
            {
              onReadyForServerApproval: function (paymentId) {
                /* Retourner la Promise : le SDK attend l’approve serveur. */
                return approvePaymentWithRetry(paymentId, {
                  amount: amt,
                  memo: memo,
                  kind: DEPOSIT_PRODUCT.kind,
                  network: network,
                  metadata: metadata
                })
                  .then(function (res) {
                    if (!res || !res.ok) {
                      /* Sinon le paiement reste « pending » et bloque tous les dépôts suivants */
                      return callPiBackend("cancel", {
                        paymentId: paymentId,
                        amount: amt,
                        memo: memo,
                        kind: DEPOSIT_PRODUCT.kind,
                        network: network
                      }).then(function () {
                        finish({
                          ok: false,
                          error:
                            (res && res.error) ||
                            "Approve échoué (Paiement expiré côté Pi). Redéployez pi-payment si besoin, Débloquer, puis réessayez."
                        });
                      });
                    }
                    /* Approve OK : Pi Wallet peut continuer ; attendre complete. */
                    return res;
                  })
                  .catch(function (err) {
                    return callPiBackend("cancel", {
                      paymentId: paymentId,
                      amount: amt,
                      memo: memo,
                      kind: DEPOSIT_PRODUCT.kind,
                      network: network
                    }).then(function () {
                      finish({
                        ok: false,
                        error: mapPiClientError(
                          (err && err.message) || "Erreur réseau approve Pi."
                        )
                      });
                    });
                  });
              },
              onReadyForServerCompletion: function (paymentId, txid) {
                callPiBackend("complete", {
                  paymentId: paymentId,
                  txid: txid,
                  amount: amt,
                  kind: DEPOSIT_PRODUCT.kind,
                  network: network,
                  metadata: metadata
                })
                  .then(function (res) {
                    if (!res || !res.ok) {
                      var errMsg = (res && res.error) || "Complete échoué.";
                      /* Pending Payment : tenter cancel pour ne pas bloquer le prochain dépôt */
                      return callPiBackend("cancel", {
                        paymentId: paymentId,
                        amount: amt,
                        memo: memo,
                        kind: DEPOSIT_PRODUCT.kind,
                        network: network
                      }).then(function () {
                        finish({ ok: false, error: errMsg });
                      });
                    }
                    finish({
                      ok: true,
                      amount: res.amount != null ? res.amount : amt,
                      piUser: auth && auth.user ? auth.user.username : "",
                      paymentId: paymentId,
                      txid: txid,
                      product: DEPOSIT_PRODUCT.kind
                    });
                  })
                  .catch(function (err) {
                    finish({
                      ok: false,
                      error: (err && err.message) || "Erreur réseau complete Pi."
                    });
                  });
              },
              onCancel: function (paymentId) {
                callPiBackend("cancel", {
                  paymentId: paymentId,
                  kind: DEPOSIT_PRODUCT.kind,
                  network: network
                });
                finish({
                  ok: false,
                  error: "Paiement annulé.",
                  cancelled: true
                });
              },
              onError: function (error) {
                finish({
                  ok: false,
                  error: mapPiClientError(
                    (error && (error.message || String(error))) ||
                      "Erreur Pi SDK."
                  )
                });
              }
            }
          );
          });
        });
      })
      .catch(function (err) {
        var msg = (err && err.message) || String(err);
        if (/Pi Browser|not available|undefined/i.test(msg) || !global.Pi) {
          return {
            ok: false,
            error: "Ouvrez DCS dans le Pi Browser pour payer en Pi."
          };
        }
        return { ok: false, error: mapPiClientError(msg) };
      });
  }

  /**
   * A2U — Retrait PI DCS → wallet Pi (tous les users).
   * Toujours Testnet (app DCS = Test-Pi / PiApps) — jamais seed Mainnet.
   */
  function withdrawWithPi(amount, opts) {
    var MIN_PI = 0.0000001;
    var amt = Number(amount);
    if (!(amt >= MIN_PI)) {
      return Promise.resolve({
        ok: false,
        error: "Montant minimum de retrait : 0,0000001 PI."
      });
    }
    if (!DCS.user || !DCS.user.id) {
      return Promise.resolve({ ok: false, error: "Connectez-vous à DCS." });
    }
    if (!DCS.backend || !DCS.backend.client) {
      return Promise.resolve({ ok: false, error: "Backend DCS non prêt." });
    }
    var liveUid = String((opts && (opts.piUid || opts.uid)) || "").trim();
    var liveToken = String(
      (opts && (opts.accessToken || opts.piAccessToken)) || ""
    ).trim();

    return DCS.backend.client.auth.getSession().then(function (sessRes) {
      var token =
        sessRes &&
        sessRes.data &&
        sessRes.data.session &&
        sessRes.data.session.access_token;
      if (!token) {
        return { ok: false, error: "Session DCS expirée. Reconnectez-vous avec Pi." };
      }
      return fetch(functionsUrl("pi-a2u"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
          apikey: cfg().supabaseAnonKey || ""
        },
        body: JSON.stringify({
          action: "withdraw_self",
          amount: amt,
          memo: "DCS retrait PI",
          network: "testnet",
          sandbox: true,
          /* uid frais du Allow — évite pi_uid_testnet périmé / mauvaise colonne */
          pi_uid: liveUid || undefined,
          accessToken: liveToken || undefined
        })
      }).then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok || !data || !data.ok) {
            return {
              ok: false,
              error: (data && data.error) || "Retrait refusé (" + res.status + ")",
              code: data && data.code,
              stage: data && data.stage,
              detail: data && data.detail,
              probeVerdict: data && data.probeVerdict,
              triedUid: data && data.triedUid,
              paymentId: data && data.paymentId,
              txid: data && data.txid,
              fromAddress: data && data.fromAddress,
              toAddress: data && data.toAddress,
              signinTestnetUrl: data && data.signinTestnetUrl,
              network: data && data.network,
              countsTowardFiveWallets: !!(data && data.countsTowardFiveWallets)
            };
          }
          /* Succès uniquement avec txid on-chain réel (create+submit+complete côté Edge). */
          if (!data.txid) {
            return {
              ok: false,
              error:
                "Retrait incomplet : ok sans txid (Edge probablement pas à jour, ou réponse tronquée). Clés=" +
                Object.keys(data || {}).join(",") +
                ". Solde DCS non débité. Redéployez pi-a2u puis réessayez.",
              code: "missing_txid",
              stage: "client_missing_txid",
              paymentId: data.paymentId || null,
              network: "testnet"
            };
          }
          return {
            ok: true,
            amount: data.amount,
            paymentId: data.paymentId,
            txid: data.txid,
            network: data.network || data.withdrawNetwork || "testnet",
            recipientUid: data.recipientUid || null,
            countsTowardFiveWallets: !!data.countsTowardFiveWallets,
            note: data.note || ""
          };
        });
      });
    });
  }

  DCS.pi = {
    init: initPi,
    authenticate: authenticate,
    sessionFromPiAuth: sessionFromPiAuth,
    loginWithPi: loginWithPi,
    depositWithPi: depositWithPi,
    withdrawWithPi: withdrawWithPi,
    isAvailable: isPiBrowser,
    ecosystemMode: ecosystemMode,
    useSandbox: useSandbox,
    isTestnetEntry: isTestnetEntry,
    isPiSandboxFrame: isPiSandboxFrame,
    markTestnetEntry: markTestnetEntry,
    handleIncompletePayment: onIncompletePaymentFound,
    clearPendingDeposit: clearPendingDeposit,
    callBackend: callPiBackend,
    startEarlyPiAuth: startEarlyPiAuth,
    DEPOSIT_PRODUCT: DEPOSIT_PRODUCT
  };

  /* Déclencher immédiatement (App Studio "Waiting for sign-in…") */
  try {
    startEarlyPiAuth();
  } catch (eEarly) {}
})(typeof window !== "undefined" ? window : this);
