/* Configuration production DCS — projet Supabase damie-crypto-service */
window.DCS_CONFIG = {
  supabaseUrl: "https://ednllwrfxkoouqparqjx.supabase.co",
  supabaseAnonKey: "sb_publishable_roPk4hoMqF5V7aczuOknjQ_Qch20W1z",
  /*
   * URL PiNet (App Studio / partage) — ne pas confondre avec l’URL d’hébergement.
   * Hébergement vérifié (validation-key.txt) :
   *   https://appdcs.com/
   *   https://damie-crypto-service.netlify.app/
   * Dans Developer Portal → Production URL : une de ces URLs (idéalement appdcs.com).
   */
  piNetBaseUrl: "https://dcs1016.pinet.com/",
  /* false = Mainnet natif sur appdcs.com (app kpjr).
   * Netlify / signin-testnet / Sandbox restent gérés au boot ci-dessous.
   * Override : ?piSandbox=0|1
   */
  piSandbox: false,
  /* true = auth Pi + dépôt Pi SDK ; mode listing Ecosystem */
  piEcosystemMode: true
};

/* Sandbox / entrée Testnet dès le boot */
(function () {
  try {
    var path = String(location.pathname || "").toLowerCase();
    var host = String(location.hostname || "").toLowerCase();
    var qp = new URLSearchParams(location.search || "");
    var flag = qp.get("piSandbox") || qp.get("sandbox");
    var isTestnetPage =
      /signin-testnet\.html$/i.test(path) || /\/signin-testnet\/?$/i.test(path);
    /*
     * Entrée Testnet zasv : test.appdcs.com (plan B) / Netlify miroir —
     * jamais appdcs.com apex (Mainnet kpjr).
     */
    var isTestnetHost =
      host === "test.appdcs.com" ||
      host === "testnet.appdcs.com" ||
      /^test(\.|-)/i.test(host) ||
      /damie-crypto-service\.netlify\.app$/i.test(host) ||
      host === "damiecryptoservi2345.pinet.com";
    var inSandbox = false;
    try {
      if (/sandbox\.minepi\.com$/i.test(host)) inSandbox = true;
      if (
        document.referrer &&
        /sandbox\.minepi\.com/i.test(String(document.referrer))
      ) {
        inSandbox = true;
      }
      var ao = location.ancestorOrigins;
      if (ao && ao.length) {
        for (var i = 0; i < ao.length; i++) {
          if (/sandbox\.minepi\.com/i.test(String(ao[i] || ""))) inSandbox = true;
        }
      }
    } catch (eSb) {}

    if (
      isTestnetPage ||
      isTestnetHost ||
      inSandbox ||
      localStorage.getItem("dcs_testnet_entry") === "1"
    ) {
      localStorage.setItem("dcs_testnet_entry", "1");
      sessionStorage.setItem("dcs_testnet_entry", "1");
      window.__dcsTestnetEntry = true;
      /* Doc Pi : Sandbox exige sandbox:true ; Develop natif → false */
      if (inSandbox) {
        window.__dcsPiSandboxForced = true;
        window.DCS_CONFIG.piSandbox = true;
        localStorage.setItem("dcs_pi_sandbox", "1");
        sessionStorage.setItem("dcs_pi_sandbox", "1");
      } else {
        localStorage.removeItem("dcs_pi_sandbox");
        sessionStorage.removeItem("dcs_pi_sandbox");
        window.__dcsPiSandboxForced = false;
        window.DCS_CONFIG.piSandbox = false;
      }
      return;
    }

    /* appdcs.com = app Mainnet kpjr → jamais sandbox SDK */
    var isMainnetHost =
      host === "appdcs.com" ||
      host === "www.appdcs.com" ||
      host === "dcs1016.pinet.com";
    if (isMainnetHost && flag !== "1" && flag !== "true") {
      localStorage.removeItem("dcs_pi_sandbox");
      sessionStorage.removeItem("dcs_pi_sandbox");
      localStorage.removeItem("dcs_testnet_entry");
      sessionStorage.removeItem("dcs_testnet_entry");
      window.__dcsTestnetEntry = false;
      window.__dcsPiSandboxForced = false;
      window.DCS_CONFIG.piSandbox = false;
      return;
    }

    if (flag === "0" || flag === "false") {
      localStorage.removeItem("dcs_pi_sandbox");
      sessionStorage.removeItem("dcs_pi_sandbox");
      window.DCS_CONFIG.piSandbox = false;
      return;
    }
    if (
      flag === "1" ||
      flag === "true" ||
      localStorage.getItem("dcs_pi_sandbox") === "1" ||
      sessionStorage.getItem("dcs_pi_sandbox") === "1" ||
      window.__dcsPiSandboxForced === true ||
      window.DCS_CONFIG.piSandbox === true
    ) {
      window.DCS_CONFIG.piSandbox = true;
      try {
        localStorage.setItem("dcs_pi_sandbox", "1");
        sessionStorage.setItem("dcs_pi_sandbox", "1");
      } catch (eSet) {}
    }
  } catch (e) {}
})();

/* Lien PiNet de partage : Mainnet ou Testnet selon l’entrée */
(function () {
  try {
    var host = String(location.hostname || "").toLowerCase();
    var testnet = false;
    if (host === "dcs1016.pinet.com" || host === "appdcs.com" || host === "www.appdcs.com") {
      testnet = false;
    } else if (
      host === "damiecryptoservi2345.pinet.com" ||
      host === "test.appdcs.com" ||
      host === "testnet.appdcs.com" ||
      /^test(\.|-)/i.test(host) ||
      /damie-crypto-service\.netlify\.app$/i.test(host) ||
      window.__dcsTestnetEntry === true ||
      localStorage.getItem("dcs_testnet_entry") === "1" ||
      sessionStorage.getItem("dcs_testnet_entry") === "1" ||
      window.DCS_CONFIG.piSandbox === true
    ) {
      testnet = true;
    }
    window.DCS_CONFIG.piNetBaseUrl = testnet
      ? "https://damiecryptoservi2345.pinet.com/"
      : "https://dcs1016.pinet.com/";
  } catch (eNet) {}
})();
