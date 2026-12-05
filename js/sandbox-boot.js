/* Capture entrée Testnet Develop AVANT gate/redirects — Pi Browser peut dropper la query. */
(function () {
  "use strict";
  try {
    var qp = new URLSearchParams(location.search || "");
    var hash = String(location.hash || "").replace(/^#/, "");
    var hp = new URLSearchParams(hash.indexOf("=") >= 0 ? hash : "");
    var path = String(location.pathname || "").toLowerCase();
    var flag =
      qp.get("piSandbox") ||
      qp.get("sandbox") ||
      hp.get("piSandbox") ||
      hp.get("sandbox") ||
      "";
    var host = String(location.hostname || "").toLowerCase();
    var isTestnetPage =
      /signin-testnet\.html$/i.test(path) || /\/signin-testnet\/?$/i.test(path);
    var isTestnetHost =
      /damie-crypto-service\.netlify\.app$/i.test(host) ||
      host === "test.appdcs.com" ||
      host === "testnet.appdcs.com" ||
      /^test(\.|-)/i.test(host);

    if (isTestnetPage || isTestnetHost) {
      /* Entrée Testnet native (test.appdcs.com / Netlify) : sandbox:false */
      localStorage.setItem("dcs_testnet_entry", "1");
      sessionStorage.setItem("dcs_testnet_entry", "1");
      localStorage.removeItem("dcs_pi_sandbox");
      sessionStorage.removeItem("dcs_pi_sandbox");
      window.__dcsTestnetEntry = true;
      window.__dcsPiSandboxForced = false;
      return;
    }

    if (flag === "1" || flag === "true") {
      localStorage.setItem("dcs_pi_sandbox", "1");
      sessionStorage.setItem("dcs_pi_sandbox", "1");
      window.__dcsPiSandboxForced = true;
    } else if (flag === "0" || flag === "false") {
      localStorage.removeItem("dcs_pi_sandbox");
      sessionStorage.removeItem("dcs_pi_sandbox");
      window.__dcsPiSandboxForced = false;
    }
  } catch (e) {}
})();
