(function () {
  function paintShiningNames(name) {
    var label = name || (window.DCS && DCS.APP_NAME) || "DAMIE CRYPTO SERVICE";
    document.querySelectorAll(".brand-name, .hero-kicker, .hero-title [data-brand-name]").forEach(function (el) {
      var count = 0;
      el.innerHTML = String(label)
        .split("")
        .map(function (ch) {
          if (ch === " ") return " ";
          var piece = '<span class="brand-letter" style="--i:' + count + '">' + ch + "</span>";
          count += 1;
          return piece;
        })
        .join("");
      el.style.setProperty("--brand-count", String(count || 18));
      el.setAttribute("translate", "no");
      el.setAttribute("lang", "en");
    });
  }
  paintShiningNames();

  const fmt = {
    usd(n, digits) {
      if (n > 0 && n < 0.01) {
        return (
          "$" +
          Number(n).toLocaleString("en-US", {
            minimumFractionDigits: 6,
            maximumFractionDigits: 6
          })
        );
      }
      const d = digits != null ? digits : n >= 1000 ? 2 : n >= 1 ? 4 : 6;
      return (
        "$" +
        Number(n).toLocaleString("en-US", {
          minimumFractionDigits: d,
          maximumFractionDigits: d
        })
      );
    },
    price(m) {
      if (m.symbol === "XOF" || m.symbol === "XAF") {
        return (DCS.CFA_PER_USD || 600) + " / $1";
      }
      if (m.symbol === "PI") return fmt.piUsd(m.price);
      return fmt.usd(m.price, m.price >= 1000 ? 2 : undefined);
    },
    cexUsd(raw) {
      var s = String(raw == null ? "" : raw).trim();
      if (!/^\d+(\.\d+)?$/.test(s)) return "";
      var bits = s.split(".");
      var whole = Number(bits[0]).toLocaleString("fr-FR");
      return (bits[1] ? whole + "," + bits[1] : whole) + " $";
    },
    piUsd(n) {
      const unit = Number((window.DCS && DCS.PI_PRICE) || 0);
      const peg = n != null ? Number(n) : unit;
      if (!(peg > 0)) return "—";
      const text = window.DCS && DCS.PI_PRICE_TEXT;
      if ((n == null || peg === unit) && text) {
        const exact = fmt.cexUsd(text);
        if (exact) return exact;
      }
      if (unit > 0 && peg <= unit * 5 && text && text.indexOf(".") > 0) {
        const dec = text.split(".")[1].length;
        const exact = fmt.cexUsd(peg.toFixed(dec));
        if (exact) return exact;
      }
      const digits = peg >= 1000 ? 2 : peg >= 1 ? 2 : 4;
      return (
        peg.toLocaleString("fr-FR", {
          minimumFractionDigits: digits,
          maximumFractionDigits: digits
        }) + " $"
      );
    },
    vol(n) {
      if (n >= 1e9) return "$" + (n / 1e9).toFixed(2) + "B";
      if (n >= 1e6) return "$" + (n / 1e6).toFixed(2) + "M";
      if (n >= 1e3) return "$" + (n / 1e3).toFixed(1) + "K";
      return "$" + n.toFixed(0);
    },
    change(n) {
      const sign = n > 0 ? "+" : "";
      return sign + n.toFixed(2) + "%";
    },
    amount(n) {
      return Number(n).toLocaleString("fr-FR", { maximumFractionDigits: 7 });
    }
  };

  function isEcosystemMode() {
    try {
      return !(window.DCS_CONFIG && DCS_CONFIG.piEcosystemMode === false);
    } catch (e) {
      return true;
    }
  }

  function lockUnavailableForm(host) {
    if (!host) return;
    host.setAttribute("aria-disabled", "true");
    host.querySelectorAll("input, select, textarea, button").forEach(function (el) {
      el.disabled = true;
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") el.readOnly = true;
      el.setAttribute("tabindex", "-1");
    });
  }

  /** Version inscription : Swap et Transfer restent visibles, marqués indisponibles. */
  function applyPiListingMode() {
    if (!isEcosystemMode()) return;
    const page = pageName();
    if (page === "swap.html" || page === "transfer.html") {
      const main = document.querySelector("main");
      if (main && !document.getElementById("pi-only-notice")) {
        const notice = document.createElement("div");
        notice.id = "pi-only-notice";
        notice.className = "panel";
        notice.style.margin = "0 auto 1rem";
        notice.style.maxWidth = "920px";
        notice.innerHTML =
          "<h3>Indisponible</h3>" +
          "<p style=\"color:var(--muted);margin-top:0.6rem\">Cet échange est indisponible. Les paiements sont indisponibles tant que l’approbation du portefeuille sortant est en cours.</p>";
        const hero = main.querySelector(".page-hero");
        if (hero && hero.nextSibling) main.insertBefore(notice, hero.nextSibling);
        else main.insertBefore(notice, main.firstChild);
      }
      const swapBtn = document.getElementById("swap-confirm");
      const transferBtn = document.getElementById("tr-confirm");
      if (swapBtn) {
        swapBtn.disabled = true;
        swapBtn.textContent = "Indisponible";
      }
      if (transferBtn) {
        transferBtn.disabled = true;
        transferBtn.textContent = "Indisponible";
      }
      const hostBtn = swapBtn || transferBtn;
      const host = hostBtn && hostBtn.closest(".panel");
      if (host) {
        host.classList.add("pi-unavailable-host");
        lockUnavailableForm(host);
        if (!document.getElementById("pi-unavailable-watermark")) {
          const mark = document.createElement("div");
          mark.id = "pi-unavailable-watermark";
          mark.className = "pi-unavailable-watermark";
          mark.setAttribute("aria-hidden", "true");
          mark.innerHTML = "<span>INDISPONIBLE</span>";
          host.appendChild(mark);
        }
      }
    }
    const withdrawBtn = document.getElementById("pi-withdraw-btn");
    const withdrawAmount = document.getElementById("pi-withdraw-amount");
    const withdrawStatus = document.getElementById("pi-withdraw-status");
    const withdrawPanel = document.getElementById("wallet-withdraw");
    if (withdrawPanel) {
      const title = withdrawPanel.querySelector("h3");
      const lead = withdrawPanel.querySelector("p");
      if (title) title.textContent = "Paiements sortants";
      if (lead) lead.textContent = "Les paiements sont indisponibles tant que l’approbation du portefeuille sortant est en cours.";
    }
    if (withdrawAmount) withdrawAmount.disabled = true;
    if (withdrawBtn) {
      withdrawBtn.disabled = true;
      withdrawBtn.textContent = "Paiements indisponibles";
    }
    if (withdrawStatus) {
      withdrawStatus.textContent = "Les paiements sont indisponibles tant que l’approbation du portefeuille sortant est en cours.";
    }
    const withdrawLink = document.querySelector('a[href="#wallet-withdraw"]');
    if (withdrawLink) withdrawLink.textContent = "Paiements indisponibles";
    markSwapTransferUnavailable();
  }

  function unavailableServiceFromHref(href) {
    const raw = String(href || "").toLowerCase();
    if (/(^|[\/?=])swap(\.html)?([?#&]|$)/.test(raw)) return "swap";
    if (/(^|[\/?=])transfer(\.html)?([?#&]|$)/.test(raw)) return "transfer";
    return "";
  }

  function unavailableServiceLabel(file, current) {
    const text = String(current || "").replace(/\s+/g, " ").trim();
    if (!text || /indisponible/i.test(text)) return "";
    const base = file === "swap" ? "Swap" : "Transfer";
    if (/^(dcs\s+)?(swap|transfer|transfert|transferência|المبادلة|التحويل)$/i.test(text)) {
      return base + " (Indisponible)";
    }
    if (/^(swap pi coin|trader pi coin)$/i.test(text)) return base + " (Indisponible)";
    return "";
  }

  function blockUnavailableLink(e) {
    const a = e.target && e.target.closest ? e.target.closest("a.is-unavailable-link") : null;
    if (!a) return;
    if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  function markSwapTransferUnavailable() {
    if (!isEcosystemMode()) return;
    if (!window.__dcsUnavailableLinksBound) {
      window.__dcsUnavailableLinksBound = true;
      ["click", "auxclick", "keydown", "contextmenu"].forEach(function (type) {
        document.addEventListener(type, blockUnavailableLink, true);
      });
    }
    document.querySelectorAll("a[href]").forEach(function (a) {
      const file = a.dataset.unavailableService || unavailableServiceFromHref(a.getAttribute("href"));
      if (!file) return;
      a.dataset.unavailableService = file;
      a.classList.add("is-unavailable-link");
      a.classList.remove("active");
      a.setAttribute("aria-disabled", "true");
      a.setAttribute("tabindex", "-1");
      a.setAttribute("draggable", "false");
      const h3 = a.querySelector("h3");
      if (h3) {
        const next = unavailableServiceLabel(file, h3.textContent);
        if (next) h3.textContent = next;
        return;
      }
      const navLabel = a.querySelector(".nav-label");
      if (navLabel) {
        const next = unavailableServiceLabel(file, navLabel.textContent);
        if (next) navLabel.textContent = next;
        return;
      }
      if (a.querySelector("svg, img, .nav-illust")) return;
      const next = unavailableServiceLabel(file, a.textContent);
      if (next) a.textContent = next;
    });
    document.querySelectorAll(".page-hero h1 span").forEach(function (span) {
      const text = String(span.textContent || "").trim();
      if (/^swap$/i.test(text)) span.textContent = "Swap (Indisponible)";
      if (/^transfer$/i.test(text)) span.textContent = "Transfer (Indisponible)";
    });
  }

  /** Toast visible + rafraîchissement liste (la persistance DB vient du trigger SQL / RPC) */
  function showToast(title, body) {
    try {
      var existing = document.getElementById("dcs-toast");
      if (existing) existing.remove();
      var el = document.createElement("div");
      el.id = "dcs-toast";
      el.className = "dcs-toast";
      el.setAttribute("role", "status");
      el.innerHTML =
        "<strong>" +
        String(title || "Notification").replace(/</g, "&lt;") +
        "</strong>" +
        (body
          ? "<span>" + String(body).replace(/</g, "&lt;") + "</span>"
          : "");
      document.body.appendChild(el);
      requestAnimationFrame(function () {
        el.classList.add("show");
      });
      setTimeout(function () {
        el.classList.remove("show");
        setTimeout(function () {
          if (el.parentNode) el.parentNode.removeChild(el);
        }, 350);
      }, 4500);
    } catch (e) {}
  }

  function pushTxNotice(title, body, kind) {
    showToast(title, body);
    if (!window.DCS || !DCS.backend) return Promise.resolve();
    var chain = Promise.resolve();
    if (typeof DCS.backend.notifyMe === "function") {
      chain = DCS.backend.notifyMe(title, body || "", kind || "tx").catch(function () {});
    }
    return chain.then(function () {
      if (typeof DCS.backend.loadNotifications !== "function") return;
      return DCS.backend.loadNotifications().then(function () {
        if (typeof renderNotifications === "function") renderNotifications();
      });
    });
  }

  /** Conformité listing Pi Ecosystem : auth Pi + transactions Pi only. */
  function applyEcosystemCompliance() {
    if (!isEcosystemMode()) return;

    /* Swap + Transfer réactivés. Auth reste Pi-only. */
    document.querySelectorAll("#main-nav a, .footer-col a, .footer-bottom a").forEach(function (a) {
      const href = (a.getAttribute("href") || "").toLowerCase();
      if (/signup\.html/.test(href)) {
        a.setAttribute("href", "signin.html");
        if (/inscri/i.test(a.textContent || "")) a.textContent = "Connexion Pi";
      }
    });

    document.querySelectorAll(".module-link").forEach(function (a) {
      const href = (a.getAttribute("href") || "").toLowerCase();
      if (/profil/.test(href)) {
        const p = a.querySelector("p");
        if (p) p.textContent = "Profil Pioneer Pi, avatar et préférences.";
      }
    });

    /* Profil : masquer e-mail / téléphone / mot de passe / KYC (lignes, pas tout le panneau) */
    /* (appliqué plus bas après le wallet, pour garder l’upload avatar) */

    /* Contact : pas de collecte e-mail */
    const contactEmail = document.getElementById("contact-email");
    if (contactEmail) {
      const g = contactEmail.closest(".form-group");
      if (g) g.style.display = "none";
      contactEmail.required = false;
    }

    /* Wallet : masquer seulement le dépôt manuel / adresse hors SDK — PAS le bouton Pi */
    const manualDeposit = document.getElementById("deposit-request-form");
    if (manualDeposit) manualDeposit.style.display = "none";

    const depAddr = document.getElementById("deposit-address");
    if (depAddr) {
      const addrBox = depAddr.closest(".ref-code-box") || depAddr.parentElement;
      const addrPanel = depAddr.closest(".panel");
      /* Ne cacher que le sous-bloc adresse, jamais #wallet-deposit (qui contient le bouton Pi) */
      if (addrPanel && addrPanel.id !== "wallet-deposit" && !addrPanel.querySelector("#pi-deposit-btn")) {
        addrPanel.style.display = "none";
      } else if (addrBox) {
        const hint = document.getElementById("deposit-hint");
        addrBox.style.display = "none";
        if (hint) hint.style.display = "none";
        const label = addrPanel && addrPanel.querySelector("div");
        if (label && /ID de dépôt/i.test(label.textContent || "")) label.style.display = "none";
      }
    }

    const piBtn = document.getElementById("pi-deposit-btn");
    const walletDep = document.getElementById("wallet-deposit");
    if (walletDep) walletDep.style.display = "";
    if (piBtn) {
      piBtn.style.display = "";
      const piWrap = piBtn.closest(".panel");
      if (piWrap) piWrap.style.display = "";
    }

    /* Profil : ne pas cacher tout le panneau sécurité (avatar upload) — masquer les lignes ciblées */
    ["link-gmail", "link-phone"].forEach(function (id) {
      const el = document.getElementById(id);
      if (!el) return;
      const row = el.closest(".status-row") || el.parentElement;
      if (row) row.style.display = "none";
    });
    const pwForm = document.getElementById("change-password-form");
    if (pwForm) pwForm.style.display = "none";
    const startKyc = document.getElementById("start-kyc");
    if (startKyc) {
      const kycRow = startKyc.closest(".status-row") || startKyc.parentElement;
      if (kycRow) kycRow.style.display = "none";
    }
    const resetKyc = document.getElementById("reset-kyc");
    if (resetKyc) resetKyc.style.display = "none";
    document.querySelectorAll(".kyc-steps").forEach(function (el) {
      const panel = el.closest(".panel");
      if (panel) panel.style.display = "none";
    });
    const editEmail = document.getElementById("edit-email");
    if (editEmail) {
      const eg = editEmail.closest(".form-group");
      if (eg) eg.style.display = "none";
    }
    const forgotPanel = document.getElementById("forgot-password-panel");
    if (forgotPanel) forgotPanel.style.display = "none";
    const pwChangePanel = document.getElementById("change-password-form");
    if (pwChangePanel) {
      const panel = pwChangePanel.closest(".panel");
      if (panel) panel.style.display = "none";
    }
    document.querySelectorAll(".module-link h3").forEach(function (h) {
      if (/KYC/i.test(h.textContent || "")) h.textContent = "Profil";
    });
  }

  function sparkPath(seed, up, flat) {
    const pts = [];
    let y = 16;
    for (let i = 0; i < 12; i++) {
      if (flat) {
        y = 14 + Math.sin(i * 0.4) * 0.6;
      } else {
        const wave = Math.sin(i * 0.9 + seed) * 6;
        const trend = up ? -i * 0.35 : i * 0.35;
        y = Math.max(4, Math.min(24, 14 + wave + trend));
      }
      pts.push(`${i * 8},${y}`);
    }
    return pts.join(" ");
  }

  function coinLogo(item, sizeClass) {
    const src = item.logo || (item.iconClass ? "assets/coins/" + item.iconClass + ".svg" : "");
    const alt = item.symbol || item.name || "coin";
    const piClass = item.symbol === "PI" || item.iconClass === "pi" ? "pi" : "";
    if (src) {
      const resolved = item.symbol === "PI" || item.iconClass === "pi"
        ? "assets/coins/pi.png"
        : src;
      return `<span class="coin-icon ${piClass} ${sizeClass || ""}"><img src="${resolved}" alt="${alt}" width="34" height="34" /></span>`;
    }
    return `<span class="coin-icon ${item.iconClass || ""} ${sizeClass || ""}">${item.iconText || "?"}</span>`;
  }

  function renderTicker() {
    const el = document.getElementById("ticker-track");
    if (!el || !window.DCS) return;
    const items = DCS.markets
      .map((m) => {
        if (m.symbol === "PI") {
          const cls = m.change24h >= 0 ? "up" : "down";
          const label = Number(m.price) > 0 ? fmt.piUsd(m.price) : "…";
          return `<span class="ticker-item"><strong>${m.pair}</strong> ${label} <span class="${cls}">${fmt.change(m.change24h)}</span></span>`;
        }
        if (m.stable) {
          const label =
            m.symbol === "XOF" || m.symbol === "XAF"
              ? "≈ " + DCS.CFA_PER_USD + "/$"
              : fmt.usd(m.price);
          return `<span class="ticker-item"><strong>${m.pair}</strong> ${label} <span class="up">Stable</span></span>`;
        }
        const cls = m.change24h >= 0 ? "up" : "down";
        return `<span class="ticker-item"><strong>${m.pair}</strong> ${fmt.usd(m.price)} <span class="${cls}">${fmt.change(m.change24h)}</span></span>`;
      })
      .join("");
    /* Double le contenu pour un défilement infini fluide */
    el.innerHTML = items + items;
  }

  function renderPiSpotlight() {
    const priceEl = document.getElementById("pi-price");
    const changeEl = document.getElementById("pi-change");
    const highEl = document.getElementById("pi-high");
    const lowEl = document.getElementById("pi-low");
    const volEl = document.getElementById("pi-vol");
    const usdPegEl = document.getElementById("pi-usd-peg");
    if (!window.DCS) return;
    const peg = Number(DCS.PI_PRICE) || 0;
    const pegLabel = fmt.piUsd(peg);
    if (priceEl) priceEl.textContent = peg > 0 ? pegLabel : "…";
    if (usdPegEl) usdPegEl.textContent = pegLabel;
    const pi = DCS.markets.find((m) => m.id === "pi");
    const ch = pi ? Number(pi.change24h) || 0 : 0;
    const cls = ch >= 0 ? "up" : "down";
    if (changeEl) {
      changeEl.innerHTML = peg > 0
        ? `<span class="${cls}">${fmt.change(ch)}</span><span style="color:var(--muted)">24h</span>`
        : `<span style="color:var(--muted)">…</span>`;
    }
    if (highEl) highEl.textContent = peg > 0 ? fmt.piUsd(pi && pi.high > 0 ? pi.high : peg) : "…";
    if (lowEl) lowEl.textContent = peg > 0 ? fmt.piUsd(pi && pi.low > 0 ? pi.low : peg) : "…";
    if (volEl) volEl.textContent = pi && pi.volume > 0 ? fmt.vol(pi.volume) : "—";
    const statEl = document.getElementById("pi-stat-price");
    if (statEl) statEl.textContent = peg > 0 ? pegLabel : "…";
    const footEl = document.getElementById("pi-footer-price");
    if (footEl) footEl.textContent = peg > 0 ? "PI COIN · " + pegLabel : "PI COIN";
    const rateEl = document.getElementById("wallet-pi-rate");
    if (rateEl) rateEl.textContent = peg > 0 ? "1 PI = " + pegLabel : "1 PI = …";
    const feedPrice = document.getElementById("wallet-pi-feed-price");
    if (feedPrice) feedPrice.textContent = peg > 0 ? pegLabel : "…";

    const xofEl = document.getElementById("pi-xof");
    const xafEl = document.getElementById("pi-xaf");
    const cfa = peg > 0
      ? (peg * (DCS.CFA_PER_USD || 600)).toLocaleString("fr-FR", { maximumFractionDigits: 0 })
      : "";
    if (xofEl) xofEl.textContent = cfa ? cfa + " XOF" : "—";
    if (xafEl) xafEl.textContent = cfa ? cfa + " XAF" : "—";
  }

  function renderMarkets(filter) {
    const tbody = document.getElementById("markets-body");
    if (!tbody || !window.DCS) return;
    const q = (filter || "").trim().toLowerCase();
    const visible = DCS.markets.filter((m) => {
      if (isEcosystemMode() && m.symbol !== "PI") return false;
      if (!q) return true;
      if (q === "fiat" || q === "cfa") return !!m.fiat || m.symbol === "USDT";
      return (
        m.symbol.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        m.pair.toLowerCase().includes(q)
      );
    });
    const existing = tbody.querySelectorAll("tr[data-id]");
    const sameRows =
      existing.length === visible.length &&
      visible.every((m, i) => existing[i].getAttribute("data-id") === m.id);
    if (sameRows) {
      visible.forEach((m, i) => {
        const up = m.change24h >= 0;
        const changeCls = m.stable ? "change-up" : up ? "change-up" : "change-down";
        const changeLabel = m.stable ? "0,00 % · Stable" : fmt.change(m.change24h);
        const cells = existing[i].children;
        if (cells[1]) cells[1].textContent = fmt.price(m);
        if (cells[2]) {
          cells[2].className = changeCls;
          cells[2].textContent = changeLabel;
        }
        if (cells[3]) cells[3].textContent = fmt.vol(m.volume);
        const line = existing[i].querySelector("polyline");
        if (line) {
          line.setAttribute("stroke", m.stable ? "#d4af37" : up ? "#0ecb81" : "#f6465d");
          line.setAttribute("points", sparkPath(m.symbol.charCodeAt(0), up, !!m.stable));
        }
      });
      return;
    }
    const rows = visible
      .map((m) => {
        const up = m.change24h >= 0;
        const changeCls = m.stable ? "change-up" : up ? "change-up" : "change-down";
        const changeLabel = m.stable ? "0,00 % · Stable" : fmt.change(m.change24h);
        const featured = m.featured ? "featured" : "";
        const stroke = m.stable ? "#d4af37" : up ? "#0ecb81" : "#f6465d";
        const badge = m.stable
          ? `<small>${m.name}${m.featured ? " · PI COIN DCS" : " · Stable"}</small>`
          : `<small>${isEcosystemMode() && m.symbol === "PI" ? m.name : m.name + " · " + m.pair}</small>`;
        return `<tr class="${featured}" data-id="${m.id}">
          <td>
            <div class="coin-cell">
              ${coinLogo(m)}
              <div class="coin-name">${m.symbol}${m.featured ? " ★" : ""}${badge}</div>
            </div>
          </td>
          <td class="price-cell">${fmt.price(m)}</td>
          <td class="${changeCls}">${changeLabel}</td>
          <td>${fmt.vol(m.volume)}</td>
          <td>
            <svg class="spark" viewBox="0 0 88 28" aria-hidden="true">
              <polyline fill="none" stroke="${stroke}" stroke-width="1.8" points="${sparkPath(m.symbol.charCodeAt(0), up, !!m.stable)}" />
            </svg>
          </td>
          <td>${isEcosystemMode() && m.symbol === "PI" ? "" : `<button class="trade-btn" type="button" data-swap="${m.symbol}"${isEcosystemMode() ? " disabled" : ""}>${isEcosystemMode() ? "Indisponible" : "Swap"}</button>`}</td>
        </tr>`;
      })
      .join("");
    tbody.innerHTML = rows || `<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:2rem">Aucun marché trouvé</td></tr>`;

    tbody.querySelectorAll("[data-swap]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (isEcosystemMode()) return;
        const to = btn.dataset.swap;
        const from = to === "PI" ? "XOF" : "PI";
        location.href = "swap.html?from=" + encodeURIComponent(from) + "&to=" + encodeURIComponent(to);
      });
    });
  }

  function getWalletAssets() {
    if (!window.DCS) return [];
    const bySymbol = {};
    (DCS.wallet || []).forEach((w) => {
      bySymbol[w.symbol] = w;
    });
    const markets = (Array.isArray(DCS.markets) && DCS.markets.length
      ? DCS.markets
      : [{ symbol: "PI", name: "PI COIN", iconClass: "pi", logo: "assets/coins/pi.png" }]
    );
    let assets = markets.map((m) => {
      const held = bySymbol[m.symbol];
      return {
        symbol: m.symbol,
        name: m.name,
        amount: held ? Number(held.amount) || 0 : 0,
        iconClass: m.iconClass || "",
        iconText: m.iconText || "",
        logo: m.logo || (held && held.logo) || ""
      };
    });
    /* Si PI n’est pas dans markets (filtre trop agressif), le rajouter depuis le wallet */
    if (!assets.some((a) => a.symbol === "PI")) {
      const held = bySymbol.PI;
      assets.unshift({
        symbol: "PI",
        name: (held && held.name) || "PI COIN",
        amount: held ? Number(held.amount) || 0 : 0,
        iconClass: "pi",
        iconText: "",
        logo: "assets/coins/pi.png"
      });
    }
    if (isEcosystemMode()) assets = assets.filter((a) => a.symbol === "PI");
    return assets;
  }

  function isBalanceHidden() {
    try {
      return localStorage.getItem("dcs_hide_balance") === "1";
    } catch (e) {
      return false;
    }
  }

  function setBalanceHidden(hidden) {
    try {
      localStorage.setItem("dcs_hide_balance", hidden ? "1" : "0");
    } catch (e) {}
  }

  function syncBalanceToggleUi() {
    const btn = document.getElementById("toggle-hide-balance");
    const label = document.getElementById("toggle-hide-balance-label");
    const icon = document.getElementById("toggle-hide-balance-icon");
    const hidden = isBalanceHidden();
    if (btn) {
      btn.setAttribute("aria-pressed", hidden ? "true" : "false");
      btn.setAttribute("aria-label", hidden ? "Afficher le solde" : "Masquer le solde");
      btn.title = hidden ? "Afficher le solde" : "Masquer le solde";
    }
    if (label) label.textContent = hidden ? "Afficher" : "Masquer";
    if (icon) icon.textContent = hidden ? "👁‍🗨" : "👁";
  }

  function setupWalletBalanceToggle() {
    const btn = document.getElementById("toggle-hide-balance");
    if (!btn || btn.dataset.bound === "1") return;
    btn.dataset.bound = "1";
    syncBalanceToggleUi();
    btn.addEventListener("click", function () {
      setBalanceHidden(!isBalanceHidden());
      syncBalanceToggleUi();
      renderWallet();
    });
  }

  /** Affiche le pseudo de session sous le solde (vérifier amie100002 vs autre profil). */
  function syncWalletSessionHint() {
    var el = document.getElementById("wallet-session-hint");
    if (!el) return;
    var u = (window.DCS && DCS.user) || {};
    var name = String(u.piUsername || u.username || u.displayName || "").replace(/^@+/, "");
    if (u.loggedIn && u.id && name) {
      el.textContent = "Compte connecté : @" + name;
      el.style.display = "";
    } else if (u.loggedIn && u.id) {
      el.textContent = "Compte connecté (id " + String(u.id).slice(0, 8) + "…)";
      el.style.display = "";
    } else {
      el.textContent = "Non connecté — Allow Testnet pour charger les soldes.";
      el.style.display = "";
    }
  }

  function renderWallet() {
    const list = document.getElementById("wallet-assets");
    const piBalEl = document.getElementById("wallet-pi-balance");
    const piUsdEl = document.getElementById("wallet-pi-usd");
    const totalEl = document.getElementById("wallet-total");
    const countEl = document.getElementById("wallet-assets-count");
    if (!window.DCS) return;

    const hide = isBalanceHidden();
    syncBalanceToggleUi();

    const assets = getWalletAssets();
    const piFromWallet = (DCS.wallet || []).find((w) => w.symbol === "PI");
    const piAsset = assets.find((w) => w.symbol === "PI");
    const piAmount = piFromWallet
      ? Number(piFromWallet.amount) || 0
      : piAsset
        ? piAsset.amount
        : 0;
    const piPrice = Number(DCS.PI_PRICE) || 0;
    const piUsd = piAmount * piPrice;

    if (piBalEl) {
      piBalEl.textContent = hide
        ? "•••••• PI"
        : Number(piAmount).toLocaleString("fr-FR", {
            maximumFractionDigits: 7
          }) + " PI";
      piBalEl.classList.toggle("is-hidden-balance", hide);
    }
    if (piUsdEl) {
      piUsdEl.textContent = hide ? "≈ $••••" : piPrice > 0 ? "≈ " + fmt.usd(piUsd, 2) : "≈ …";
    }

    if (!list) {
      if (totalEl) totalEl.textContent = hide ? "$••••" : fmt.usd(piUsd, 2);
      return;
    }

    let total = 0;
    const assetKey = assets.map((a) => a.symbol).join("|");
    const existingRows = list.querySelectorAll(".asset-row");
    const sameAssets = list.dataset.assetKey === assetKey && existingRows.length === assets.length;
    function assetFigures(a) {
      const market = DCS.markets.find((m) => m.symbol === a.symbol);
      const price = market ? market.price : a.symbol === "PI" ? piPrice : 0;
      const value = a.amount * price;
      const amountLabel =
        a.symbol === "XOF" || a.symbol === "XAF"
          ? Number(a.amount).toLocaleString("fr-FR", { maximumFractionDigits: 0 })
          : fmt.amount(a.amount);
      const amountText = hide ? "•••• " + a.symbol : amountLabel + " " + a.symbol;
      const valueText = hide
        ? "$••••"
        : (a.symbol === "PI" && price > 0 ? fmt.piUsd(price) + " · " : "") + fmt.usd(value, 2);
      return { value: value, amountText: amountText, valueText: valueText };
    }
    if (sameAssets) {
      assets.forEach((a, i) => {
        const fig = assetFigures(a);
        total += fig.value;
        const strong = existingRows[i].querySelector("strong");
        const val = existingRows[i].querySelector(".asset-usd");
        if (strong) strong.textContent = fig.amountText;
        if (val) val.textContent = fig.valueText;
      });
      if (countEl) countEl.textContent = isEcosystemMode() ? "" : assets.length + " jetons";
      if (totalEl) totalEl.textContent = hide ? "$••••" : fmt.usd(total, 2);
      return;
    }
    list.dataset.assetKey = assetKey;
    list.innerHTML = assets
      .map((a) => {
        const fig = assetFigures(a);
        total += fig.value;
        return (
          '<div class="asset-row">' +
          '<div class="coin-cell">' +
          coinLogo(a) +
          '<div class="coin-name">' +
          a.symbol +
          "<small>" +
          a.name +
          "</small></div>" +
          "</div>" +
          '<div style="text-align:right">' +
          "<strong>" +
          fig.amountText +
          "</strong>" +
          '<div class="asset-usd" style="font-size:0.75rem;color:var(--muted)">' +
          fig.valueText +
          "</div>" +
          "</div>" +
          "</div>"
        );
      })
      .join("");
    if (countEl) countEl.textContent = isEcosystemMode() ? "" : assets.length + " jetons";
    if (totalEl) totalEl.textContent = hide ? "$••••" : fmt.usd(total, 2);
  }

  function setupDeposit() {
    const addressEl = document.getElementById("deposit-address");
    const copyBtn = document.getElementById("copy-deposit-address");
    const hint = document.getElementById("deposit-hint");
    if (!addressEl || !copyBtn) return;

    async function loadAddress() {
      let addr = "";
      if (window.DCS && DCS.backend && DCS.backend.ensureDepositAddress) {
        const res = await DCS.backend.ensureDepositAddress();
        addr = (res && res.address) || "";
      }
      if (!addr && DCS.user && DCS.user.id) {
        addr =
          "DCS-PI-" +
          String(DCS.user.id).replace(/-/g, "").toUpperCase().slice(0, 16);
      }
      addressEl.value = addr || "Connexion requise";
      if (hint) {
        hint.innerHTML = addr
          ? "Utilisez <strong>Déposer via Pi Browser</strong> pour créditer votre wallet."
          : "Connectez-vous pour obtenir votre ID de dépôt.";
      }
    }

    copyBtn.addEventListener("click", () => {
      const val = addressEl.value;
      if (!val || val === "Connexion requise") {
        alert("Aucune adresse à copier.");
        return;
      }
      addressEl.select();
      navigator.clipboard.writeText(val).then(
        () => alert("ID de dépôt copié :\n" + val),
        () => alert(val)
      );
    });

    loadAddress();
  }

  function setupPiDeposit() {
    const MIN_DEPOSIT_PI = 0.0000001;
    const btn = document.getElementById("pi-deposit-btn");
    const amountEl = document.getElementById("pi-deposit-amount");
    const status = document.getElementById("pi-deposit-status");
    if (!btn || btn.dataset.piBound === "1") return;
    btn.dataset.piBound = "1";

    function setStatus(msg, isErr) {
      if (!status) return;
      status.hidden = false;
      status.style.display = "block";
      status.textContent = msg;
      status.style.color = isErr ? "#f6465d" : "var(--gold-bright)";
    }

    async function startDeposit() {
      if (!window.DCS || !DCS.pi) {
        setStatus("Module Pi non chargé. Rechargez la page dans le Pi Browser.", true);
        alert("Module Pi non chargé. Rechargez dans le Pi Browser.");
        return;
      }
      if (typeof DCS.pi.isAvailable === "function" && !DCS.pi.isAvailable()) {
        setStatus(
          "Connexion Pi indisponible. Ouvrez DCS dans le Pi Browser.",
          true
        );
        alert("Ouvrez DCS dans le Pi Browser pour déposer.");
        return;
      }
      if (!(DCS.user && DCS.user.id && DCS.user.loggedIn)) {
        setStatus("Connectez-vous avec Pi avant de déposer.", true);
        alert("Connectez-vous avec Pi, puis réessayez Déposer.");
        return;
      }
      const amount = parseFloat(amountEl && amountEl.value) || 0;
      if (!(amount >= MIN_DEPOSIT_PI)) {
        setStatus("Montant minimum : 0,0000001 PI.", true);
        alert("Montant minimum de dépôt : 0,0000001 PI.");
        return;
      }
      const prevLabel = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Ouverture Pi…";
      setStatus(
        "1) Fenêtre Allow / paiement Pi… 2) Validez dans Pi. Ne changez pas d’onglet."
      );
      let res;
      try {
        res = await Promise.race([
          DCS.pi.depositWithPi(amount),
          new Promise(function (resolve) {
            setTimeout(function () {
              resolve({
                ok: false,
                error:
                  "Délai dépassé (2 min). Rechargez DCS via PiApps, Allow une fois, puis Déposer."
              });
            }, 120000);
          })
        ]);
      } catch (err) {
        res = { ok: false, error: (err && err.message) || String(err) };
      }
      btn.disabled = false;
      btn.textContent = prevLabel || "Déposer via Pi Browser";
      if (!res || !res.ok) {
        setStatus((res && res.error) || "Échec du dépôt Pi.", true);
        if (!(res && res.cancelled)) alert((res && res.error) || "Échec du dépôt Pi.");
        return;
      }
      setStatus("Dépôt confirmé : +" + res.amount + " PI" + (res.piUser ? " · @" + res.piUser : ""));
      if (DCS.backend) {
        await Promise.all([
          DCS.backend.loadWallet(),
          DCS.backend.loadHistory(),
          DCS.backend.loadNotifications ? DCS.backend.loadNotifications() : Promise.resolve()
        ]);
      }
      if (typeof renderWallet === "function") renderWallet();
      if (typeof renderHistory === "function") renderHistory();
      if (typeof renderNotifications === "function") renderNotifications();
      showToast("Dépôt Pi confirmé", "+" + res.amount + " PI crédités");
      alert("Dépôt Pi réussi : +" + res.amount + " PI crédités sur votre wallet DCS.");
    }

    btn.addEventListener("click", function (e) {
      e.preventDefault();
      startDeposit();
    });

    const clearBtn = document.getElementById("pi-clear-pending-btn");
    if (clearBtn && clearBtn.dataset.piBound !== "1") {
      clearBtn.dataset.piBound = "1";
      clearBtn.addEventListener("click", async function (e) {
        e.preventDefault();
        if (!(DCS.pi && (DCS.pi.clearPendingDeposit || DCS.pi.authenticate))) {
          setStatus("Module Pi indisponible.", true);
          return;
        }
        clearBtn.disabled = true;
        setStatus("Déblocage : Allow Pi puis annulation du paiement en attente…");
        try {
          var clearRes;
          if (typeof DCS.pi.clearPendingDeposit === "function") {
            clearRes = await Promise.race([
              DCS.pi.clearPendingDeposit(),
              new Promise(function (resolve) {
                setTimeout(function () {
                  resolve({
                    ok: false,
                    error:
                      "Délai dépassé (45 s) pendant le déblocage. Réessayez « Débloquer dépôt »."
                  });
                }, 45000);
              })
            ]);
          } else {
            await DCS.pi.authenticate(["username", "payments", "wallet_address"]);
            clearRes = { ok: true };
          }
          if (!clearRes || !clearRes.ok) {
            var clearErr =
              (clearRes && clearRes.error) ||
              "Déblocage impossible. Réessayez.";
            setStatus(clearErr, true);
            alert(clearErr);
          } else {
            setStatus(
              "Déblocage OK. Réessayez « Déposer via Pi Browser »."
            );
            alert(
              "Déblocage terminé.\n\nRéessayez maintenant « Déposer via Pi Browser ».\nSi l’erreur « pending payment » revient, Débloquer une 2ᵉ fois."
            );
          }
        } catch (err) {
          const msg =
            (err && err.message) ||
            String(err) ||
            "Déblocage impossible.";
          var mapped = msg;
          if (/pending payment|needs to be handled|Pi API 400/i.test(msg)) {
            mapped =
              "Paiement Pi encore bloqué (pending / 400). Réessayez Débloquer ; si besoin redéployez pi-payment.";
          }
          setStatus(mapped, true);
          alert(mapped);
        }
        clearBtn.disabled = false;
      });
    }

    /* Lien « Dépôt Pi » du haut : scroll + focus sur le vrai bouton */
    document.querySelectorAll('a[href="#wallet-deposit"]').forEach(function (a) {
      a.addEventListener("click", function () {
        setTimeout(function () {
          const panel = document.getElementById("wallet-deposit");
          if (panel) panel.style.display = "";
          btn.scrollIntoView({ behavior: "smooth", block: "center" });
          setStatus("Choisissez le montant puis appuyez sur « Déposer via Pi Browser ».");
        }, 50);
      });
    });

    if (DCS.pi && DCS.pi.init) {
      DCS.pi.init().then(
        function () {
          setStatus("Prêt. Appuyez sur « Déposer via Pi Browser ».");
        },
        function () {
          setStatus(
            "Ouvrez cette page dans le Pi Browser pour activer les paiements.",
            true
          );
        }
      );
    }
  }

  function setupPiWithdraw() {
    const MIN_PI = 0.0000001;
    const btn = document.getElementById("pi-withdraw-btn");
    const amountEl = document.getElementById("pi-withdraw-amount");
    const status = document.getElementById("pi-withdraw-status");
    if (!btn || btn.dataset.piBound === "1") return;
    btn.dataset.piBound = "1";

    function setStatus(msg, isErr) {
      if (!status) return;
      status.hidden = false;
      status.style.display = "block";
      status.textContent = msg;
      status.style.color = isErr ? "#f6465d" : "var(--gold-bright)";
    }

    async function startWithdraw() {
      if (isEcosystemMode()) {
        setStatus("Les paiements sont indisponibles tant que l’approbation du portefeuille sortant est en cours.", true);
        return;
      }
      if (!(DCS.user && DCS.user.id && DCS.user.loggedIn)) {
        setStatus("Connectez-vous avec Pi avant de retirer.", true);
        alert("Connectez-vous avec Pi (Allow), puis réessayez Retirer.");
        return;
      }
      if (!(DCS.pi && typeof DCS.pi.withdrawWithPi === "function")) {
        setStatus("Module retrait Pi indisponible. Rechargez la page.", true);
        return;
      }
      const amount = parseFloat(amountEl && amountEl.value) || 0;
      if (!(amount >= MIN_PI)) {
        setStatus("Montant minimum : 0,0000001 PI.", true);
        alert("Montant minimum de retrait : 0,0000001 PI.");
        return;
      }
      var piAvail = 0;
      try {
        var piRow =
          (DCS.wallet || []).find(function (w) {
            return w && w.symbol === "PI";
          }) || null;
        piAvail = piRow ? Number(piRow.amount) || 0 : 0;
      } catch (eBal) {}
      if (!(piAvail >= amount)) {
        setStatus(
          "Solde DCS insuffisant (" + piAvail + " PI). Déposez d’abord via Pi Browser.",
          true
        );
        alert(
          "Solde DCS insuffisant (" +
            piAvail +
            " PI).\n\nAprès Allow Testnet le solde est 0 — " +
            "il faut d’abord réussir « Déposer via Pi Browser », puis Retirer."
        );
        return;
      }
      if (
        !confirm(
          "Retirer " +
            amount +
            " Test-Pi vers votre wallet Pi ?\n\n" +
            "• Débite votre solde DCS\n" +
            "• Envoi vers votre wallet Pi (Testnet)\n" +
            "• Compte déjà autorisé : pas de nouvel Allow"
        )
      ) {
        return;
      }
      /* Retrait A2U = app Testnet Develop (réseau natif), pas sandbox.minepi.com. */
      try {
        if (DCS.pi && typeof DCS.pi.markTestnetEntry === "function") {
          DCS.pi.markTestnetEntry();
        } else {
          window.__dcsTestnetEntry = true;
          localStorage.setItem("dcs_testnet_entry", "1");
          sessionStorage.setItem("dcs_testnet_entry", "1");
          localStorage.removeItem("dcs_pi_sandbox");
          sessionStorage.removeItem("dcs_pi_sandbox");
          window.__dcsPiSandboxForced = false;
          if (window.DCS_CONFIG) window.DCS_CONFIG.piSandbox = false;
        }
      } catch (eForceSb) {}
      var authPromise = null;
      var liveAuth = null;
      try {
        if (DCS.pi && typeof DCS.pi.authenticate === "function") {
          /* Réseau natif app Testnet → uid connu de PI_A2U_API_KEY */
          authPromise = DCS.pi.authenticate(
            ["username", "payments", "wallet_address"],
            { forceNativeAppNetwork: true, forceTestnetUid: true }
          );
        }
      } catch (eAuth) {
        authPromise = Promise.reject(eAuth);
      }
      const prevLabel = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Retrait en cours…";
      setStatus("Compte déjà autorisé. Mise à jour de l’identifiant Pi…");
      function resetWithdrawBtn() {
        btn.disabled = false;
        btn.textContent = prevLabel || "Retirer vers mon wallet Pi";
      }
      try {
        if (authPromise && DCS.pi.sessionFromPiAuth) {
          const refreshed = await Promise.race([
            authPromise.then(function (auth) {
              liveAuth = auth;
              return DCS.pi.sessionFromPiAuth(auth, {
                forceNativeAppNetwork: true,
                forceTestnetUid: true
              });
            }),
            new Promise(function (resolve) {
              setTimeout(function () {
                resolve({
                  ok: false,
                  error:
                    "Délai dépassé (45 s) sur l’autorisation Pi. S’il y a un paiement en attente, utilisez « Débloquer dépôt », puis réessayez Retirer."
                });
              }, 45000);
            })
          ]);
          if (!refreshed || !refreshed.ok) {
            resetWithdrawBtn();
            var authFail =
              (refreshed && refreshed.error) || "Identifiant Pi non mis à jour.";
            if (/pending payment|needs to be handled|Pi API 400/i.test(authFail)) {
              authFail =
                "Paiement Pi en attente : utilisez « Débloquer dépôt », puis réessayez Retirer.";
            }
            setStatus(authFail, true);
            alert(authFail);
            return;
          }
          if (refreshed.piUid || refreshed.accessToken) {
            liveAuth = {
              user: { uid: refreshed.piUid || (liveAuth && liveAuth.user && liveAuth.user.uid) },
              accessToken: refreshed.accessToken || (liveAuth && (liveAuth.accessToken || liveAuth.access_token))
            };
          }
        }
      } catch (eRefresh) {
        resetWithdrawBtn();
        var refreshMsg =
          (eRefresh && eRefresh.message) || "Identifiant Pi non mis à jour.";
        if (/pending payment|needs to be handled|Pi API 400/i.test(refreshMsg)) {
          refreshMsg =
            "Paiement Pi en attente : utilisez « Débloquer dépôt », puis réessayez Retirer.";
        }
        setStatus(refreshMsg, true);
        alert(refreshMsg);
        return;
      }
      setStatus("Retrait Testnet en cours…");
      let res;
      try {
        var withdrawOpts = {
          piUid:
            (liveAuth && liveAuth.user && liveAuth.user.uid) ||
            "",
          accessToken:
            (liveAuth && (liveAuth.accessToken || liveAuth.access_token)) ||
            ""
        };
        res = await Promise.race([
          DCS.pi.withdrawWithPi(amount, withdrawOpts),
          new Promise(function (resolve) {
            setTimeout(function () {
              resolve({
                ok: false,
                error:
                  "Délai dépassé (60 s) sur le retrait. Réessayez Retirer ; si ça bloque encore, Débloquer dépôt d’abord."
              });
            }, 60000);
          })
        ]);
      } catch (err) {
        res = { ok: false, error: (err && err.message) || String(err) };
      } finally {
        resetWithdrawBtn();
      }
      if (!res || !res.ok) {
        try {
          console.warn("[DCS withdraw]", {
            error: res && res.error,
            stage: res && res.stage,
            detail: res && res.detail,
            triedUid: res && res.triedUid,
            paymentId: res && res.paymentId,
            txid: res && res.txid
          });
        } catch (eLog) {}
        var rawErr = String((res && res.error) || "");
        var userMsg = "Retrait impossible. Réessayez.";
        if (/missing_scope|wallet_address/i.test(rawErr)) {
          userMsg =
            "Autorisation Pi incomplète. Reconnectez-vous avec Pi, puis réessayez.";
        } else if (/pending payment|needs to be handled|Pi API 400/i.test(rawErr)) {
          userMsg =
            "Paiement Pi en attente : utilisez « Débloquer dépôt », puis réessayez Retirer.";
        } else if (
          /allow_network_mainnet|connu de l’app Production|Allow Mainnet/i.test(
            rawErr
          )
        ) {
          userMsg =
            "Ouvrez DCS via le lien Testnet, reconnectez-vous avec Pi, puis réessayez.";
        } else if (
          /was not found|user_not_found|pi_uid_not_found|Uid du Allow inconnu/i.test(
            rawErr
          )
        ) {
          userMsg =
            "Identifiant Pi non reconnu. Reconnectez-vous avec Pi, puis réessayez.";
        } else if (
          /horizon_load_account|introuvable|op_underfunded|underfunded/i.test(
            rawErr
          )
        ) {
          userMsg = "Retrait temporairement indisponible. Réessayez plus tard.";
        } else if (
          /feature is not available|feature_not_available|ongoing_payment|payment_created_on_mainnet/i.test(
            rawErr
          )
        ) {
          userMsg = "Retrait refusé. Reconnectez-vous avec Pi, puis réessayez.";
        } else if (/Délai dépassé/i.test(rawErr)) {
          userMsg = rawErr;
        } else if (rawErr && rawErr.length < 160 && !/[\[\{]|stage|horizon|A2U/i.test(rawErr)) {
          userMsg = rawErr;
        }
        setStatus(userMsg, true);
        alert(userMsg);
        return;
      }
      if (!res.txid) {
        try {
          console.warn("[DCS withdraw] missing txid", res);
        } catch (eLog2) {}
        setStatus("Retrait non confirmé. Réessayez.", true);
        alert("Retrait non confirmé. Réessayez.");
        return;
      }
      var txShort = String(res.txid).slice(0, 10) + "…";
      setStatus("Retrait réussi : −" + res.amount + " PI · tx " + txShort);
      if (DCS.backend) {
        await Promise.all([
          DCS.backend.loadWallet(),
          DCS.backend.loadHistory(),
          DCS.backend.loadNotifications ? DCS.backend.loadNotifications() : Promise.resolve()
        ]);
      }
      if (typeof renderWallet === "function") renderWallet();
      if (typeof renderHistory === "function") renderHistory();
      if (typeof renderNotifications === "function") renderNotifications();
      showToast("Retrait envoyé", "−" + res.amount + " PI · tx " + txShort);
      alert("Retrait confirmé : −" + res.amount + " PI.");
    }

    btn.addEventListener("click", function (e) {
      e.preventDefault();
      startWithdraw();
    });
  }

  function txStatusKind(status) {
    const s = String(status || "").toLowerCase();
    if (/attente|pending|queue|file|ouvert|processing|en cours/.test(s)) return "pending";
    if (/confirm|envoy|reçu|recu|payé|paye|prélev|prelev|complet|success|ok|reçu/.test(s)) return "confirmed";
    return "pending";
  }

  function txStatusLabel(status) {
    return txStatusKind(status) === "confirmed" ? "Confirmé" : "En attente";
  }

  function txStatusBadge(status) {
    const kind = txStatusKind(status);
    const label = txStatusLabel(status);
    const dot = kind === "confirmed" ? "on" : "off";
    return (
      '<span class="tx-status is-' +
      kind +
      '"><span class="status-dot ' +
      dot +
      '"></span>' +
      label +
      "</span>"
    );
  }

  function isTransferHistoryRow(h) {
    const t = String((h && h.type) || "").toLowerCase();
    return /transfer|transfert|réception|reception|frais|payout|retrait/.test(t);
  }

  function isTransferNotification(n) {
    const kind = String((n && n.kind) || "").toLowerCase();
    const title = String((n && n.title) || "").toLowerCase();
    const body = String((n && n.body) || "").toLowerCase();
    if (/transfer|payout|retrait/.test(kind)) return true;
    return /transfert|payout|retrait|réception|reception|mobile money/.test(title + " " + body);
  }

  function renderHistory() {
    const el = document.getElementById("history-body");
    if (!el || !window.DCS) return;
    const onTransferPage = !!document.getElementById("tr-asset");
    const filterBtn = document.querySelector("#tr-history-filters .tx-filter-btn.active");
    const filter = (filterBtn && filterBtn.getAttribute("data-filter")) || "all";
    let rows = DCS.history || [];
    if (onTransferPage) rows = rows.filter(isTransferHistoryRow);
    if (onTransferPage && filter === "pending") {
      rows = rows.filter((h) => txStatusKind(h.status) === "pending");
    } else if (onTransferPage && filter === "confirmed") {
      rows = rows.filter((h) => txStatusKind(h.status) === "confirmed");
    }
    if (!rows.length) {
      el.innerHTML =
        '<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:1.25rem">' +
        (onTransferPage ? "Aucun transfert pour ce filtre." : "Aucune opération.") +
        "</td></tr>";
      return;
    }
    el.innerHTML = rows
      .map(
        (h) => `<tr>
          <td>${h.type || "—"}</td>
          <td>${h.detail || "—"}</td>
          <td>${h.amount || "—"}</td>
          <td>${txStatusBadge(h.status)}</td>
          <td>${h.date || "—"}</td>
        </tr>`
      )
      .join("");
  }

  function renderNotifications() {
    const walletEl = document.getElementById("wallet-notifications");
    const transferEl = document.getElementById("transfer-notifications");
    if (!walletEl && !transferEl) return;
    const list = DCS.notifications || [];

    if (walletEl) {
      if (!list.length) {
        walletEl.innerHTML =
          `<div class="feed-post"><div class="meta">Info</div><p>PI COIN : <strong id="wallet-pi-feed-price" style="color:var(--gold-bright)">${fmt.piUsd()}</strong> · aucune notification récente.</p></div>`;
      } else {
        walletEl.innerHTML = list
          .slice(0, 8)
          .map((n) => {
            const when = n.created_at ? new Date(n.created_at).toLocaleString("fr-FR") : "";
            return `<div class="feed-post" style="margin-top:0.55rem"><div class="meta">${when}</div><p><strong>${n.title}</strong>${n.body ? " — " + n.body : ""}</p></div>`;
          })
          .join("");
      }
    }

    if (transferEl) {
      const nFilterBtn = document.querySelector("#tr-notif-filters .tx-filter-btn.active");
      const nFilter = (nFilterBtn && nFilterBtn.getAttribute("data-nfilter")) || "all";
      let rows = list.filter(isTransferNotification);
      if (nFilter === "pending") {
        rows = rows.filter((n) =>
          /attente|pending|file|queue|payout|retrait/i.test(
            String(n.title || "") + " " + String(n.body || "") + " " + String(n.kind || "")
          )
        );
      } else if (nFilter === "confirmed") {
        rows = rows.filter((n) =>
          /confirm|envoy|reçu|recu|p2p|fonds reçus/i.test(
            String(n.title || "") + " " + String(n.body || "")
          )
        );
      }
      if (!rows.length) {
        transferEl.innerHTML =
          '<div class="feed-post"><div class="meta">Info</div><p>Aucune notification de transfert pour ce filtre.</p></div>';
      } else {
        transferEl.innerHTML = rows
          .slice(0, 12)
          .map((n) => {
            const when = n.created_at ? new Date(n.created_at).toLocaleString("fr-FR") : "";
            const pending = /attente|pending|file|queue|payout|retrait/i.test(
              String(n.title || "") + " " + String(n.body || "") + " " + String(n.kind || "")
            );
            const badge = txStatusBadge(pending ? "En attente" : "Confirmé");
            return `<div class="feed-post" style="margin-top:0.55rem"><div class="meta">${when} · ${badge}</div><p><strong>${n.title}</strong>${n.body ? " — " + n.body : ""}</p></div>`;
          })
          .join("");
      }
    }
  }

  function formatCoursePricePi(n) {
    const v = Number(n);
    if (!isFinite(v) || v <= 0) return "0,00 π";
    return (
      v.toLocaleString("fr-FR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 8
      }) + " π"
    );
  }

  function stripLegacyPiPeg(text) {
    return String(text || "")
      .replace(/\$?\s*314[\s\u00a0\u202f]?159/g, "")
      .replace(/ adapté aux corridors CFA/g, "")
      .replace(/PI \/ XOF \/ XAF/g, "PI COIN")
      .replace(/[ \t]{2,}/g, " ");
  }

  function renderCourses() {
    const el = document.getElementById("courses-list");
    if (!el || !window.DCS) return;
    const list = DCS.courses || [];
    if (!list.length) {
      el.innerHTML = `<p style="color:var(--muted)">Aucun cours pour le moment.</p>`;
      return;
    }
    el.innerHTML = list
      .map(function (c) {
        var body = "";
        if (c.enrolled) {
          if (c.videoUrl && safeUrl(c.videoUrl)) {
            body +=
              '<div class="course-video-wrap">' +
              '<video class="course-video" controls playsinline preload="metadata" src="' +
              escapeHtml(safeUrl(c.videoUrl)) +
              '">Votre navigateur ne lit pas cette vidéo.</video>' +
              "</div>";
          } else if (c.videoPath) {
            body +=
              '<p class="panel-note" style="margin-top:0.55rem">Vidéo en cours de chargement ou indisponible. Rechargez la page.</p>';
          }
          if (c.content) {
            body +=
              '<p class="course-unlocked" style="margin-top:0.55rem;font-size:0.82rem;white-space:pre-wrap;color:var(--text)">' +
              escapeHtml(stripLegacyPiPeg(c.content)) +
              "</p>";
          }
        }
        return (
          '<article class="course-item">' +
          "<div>" +
          "<h4>" +
          escapeHtml(c.title) +
          "</h4>" +
          "<p>" +
          escapeHtml(c.level) +
          " · " +
          escapeHtml(stripLegacyPiPeg(c.desc || "")) +
          "</p>" +
          body +
          "</div>" +
          '<div style="text-align:right">' +
          '<div class="price-pi">' +
          formatCoursePricePi(c.pricePi) +
          "</div>" +
          '<button class="trade-btn" type="button" data-enroll="' +
          escapeHtml(c.id || "") +
          '" ' +
          (c.enrolled ? "disabled" : "") +
          ">" +
          (c.enrolled ? "Débloqué" : "Acheter") +
          "</button>" +
          "</div>" +
          "</article>"
        );
      })
      .join("");
    el.querySelectorAll("[data-enroll]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-enroll");
        if (!id) {
          alert("Service temporairement indisponible. Réessayez plus tard.");
          return;
        }
        const course = (DCS.courses || []).find((x) => x.id === id);
        if (!course) return;
        if (
          !confirm(
            "Acheter « " +
              course.title +
              " » pour " +
              formatCoursePricePi(course.pricePi) +
              " ?"
          )
        )
          return;
        btn.disabled = true;
        const res = await DCS.backend.enrollCourse(id);
        btn.disabled = false;
        if (!res.ok) {
          alert(res.error || "Inscription impossible.");
          return;
        }
        renderCourses();
        pushTxNotice("Cours débloqué", course.title, "academy");
        alert("Cours débloqué : " + course.title);
      });
    });
  }

  function renderArticles() {
    const el = document.getElementById("articles-list");
    if (!el || !window.DCS) return;
    const list = (DCS.articles || []).filter(
      (a) => !isEcosystemMode() || !/XOF|XAF|CFA|UEMOA|CEMAC|Mobile Money/i.test((a.title || "") + " " + (a.body || ""))
    );
    if (!list.length) {
      el.innerHTML = `<p style="color:var(--muted)">Aucun article pour le moment.</p>`;
      return;
    }
    el.innerHTML = list
      .map(function (a) {
        return (
          '<article class="course-item">' +
          "<div>" +
          "<h4>" +
          escapeHtml(a.title) +
          "</h4>" +
          "<p>" +
          escapeHtml(a.tag || "") +
          " · " +
          escapeHtml(a.date || "") +
          "</p>" +
          '<div class="article-body" data-article-body="' +
          escapeHtml(a.id || "") +
          '" hidden style="margin-top:0.65rem;font-size:0.88rem;white-space:pre-wrap">' +
          escapeHtml(stripLegacyPiPeg(a.body || "")) +
          "</div>" +
          "</div>" +
          '<button class="trade-btn" type="button" data-read="' +
          escapeHtml(a.id || "") +
          '">Lire</button>' +
          "</article>"
        );
      })
      .join("");
    el.querySelectorAll("[data-read]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-read");
        const body = el.querySelector('[data-article-body="' + id + '"]');
        if (!body) {
          alert("Contenu indisponible.");
          return;
        }
        const open = body.hidden;
        body.hidden = !open;
        btn.textContent = open ? "Fermer" : "Lire";
      });
    });
  }

  function escapeHtml(raw) {
    return String(raw == null ? "" : raw)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(raw) {
    var s = String(raw || "").trim();
    if (!s) return "";
    if (/^(https?:|data:image\/)/i.test(s)) return s;
    return "";
  }

  function renderCommunity() {
    const el = document.getElementById("community-feed");
    if (!el || !window.DCS) return;
    const list = DCS.community || [];
    if (!list.length) {
      el.innerHTML = `<p style="color:var(--muted)">Soyez le premier à publier.</p>`;
      return;
    }
    el.innerHTML = list
      .map(function (p) {
        return (
          '<article class="feed-post">' +
          '<div class="meta">' +
          escapeHtml(p.author) +
          " · " +
          escapeHtml(p.time) +
          "</div>" +
          "<p>" +
          escapeHtml(p.text) +
          "</p>" +
          "</article>"
        );
      })
      .join("");
  }

  function setupCommunity() {
    const btn = document.getElementById("community-publish");
    const ta = document.getElementById("community-text");
    if (!btn || !ta) return;
    btn.addEventListener("click", async () => {
      const text = ta.value.trim();
      if (!text) {
        alert("Écrivez un message.");
        return;
      }
      btn.disabled = true;
      const res = await DCS.backend.createPost(text);
      btn.disabled = false;
      if (!res.ok) {
        alert(res.error || "Publication impossible. Réessayez plus tard.");
        return;
      }
      ta.value = "";
      await DCS.backend.loadCommunity();
      renderCommunity();
      alert("Publication en ligne.");
    });
  }

  function setupDepositRequest() {
    const MIN_DEPOSIT_PI = 0.0000001;
    const form = document.getElementById("deposit-request-form");
    if (!form) return;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const amount = parseFloat(document.getElementById("deposit-req-amount").value) || 0;
      const note = (document.getElementById("deposit-req-note") || {}).value || "";
      if (!(amount >= MIN_DEPOSIT_PI)) {
        alert("Montant minimum de dépôt : 0,0000001 PI.");
        return;
      }
      const res = await DCS.backend.createDepositRequest(amount, note.trim());
      if (!res.ok) {
        alert(res.error || "Demande impossible. Réessayez plus tard.");
        return;
      }
      form.reset();
      pushTxNotice(
        "Demande de dépôt",
        amount + " PI · en attente de validation",
        "deposit"
      );
      alert(
        "Demande de dépôt enregistrée (#" +
          String(res.id).slice(0, 8) +
          "). Votre demande est en cours de traitement."
      );
      if (DCS.backend.loadNotifications) {
        await DCS.backend.loadNotifications();
        renderNotifications();
      }
    });
  }

  let marketFilter = { seller: "all", query: "", catalogMode: "merchants" };
  let activeArticleId = null;
  let activeSellerId = null;
  let activeChat = { peerId: null, listingId: null, peerLabel: "", listingTitle: "" };

  function conversationKey(peerId, listingId) {
    return String(peerId || "") + "::" + String(listingId || "");
  }

  function requireMarketLogin() {
    if (DCS.user && DCS.user.id) return true;
    alert("Connectez-vous avec Pi pour utiliser la messagerie Marketplace.");
    return false;
  }

  function peerLabelFromMessage(m, uid) {
    if (!m) return "Utilisateur";
    if (m.sender_id === uid) {
      const art = findArticle(m.listing_id);
      if (art && art.sellerId && art.sellerId !== uid) return art.author || "Vendeur";
      return "Contact";
    }
    return m.sender_label || "Utilisateur";
  }

  function buildConversations() {
    const uid = DCS.user && DCS.user.id;
    const msgs = DCS.marketplaceMessages || [];
    if (!uid) return [];
    const map = {};
    msgs.forEach(function (m) {
      const peerId = m.sender_id === uid ? m.recipient_id : m.sender_id;
      if (!peerId) return;
      const key = conversationKey(peerId, m.listing_id);
      const art = findArticle(m.listing_id);
      if (!map[key]) {
        map[key] = {
          key: key,
          peerId: peerId,
          listingId: m.listing_id || null,
          peerLabel: peerLabelFromMessage(m, uid),
          listingTitle: art ? art.title : "Article Marketplace",
          lastBody: m.body || "",
          lastAt: m.created_at,
          unread: 0
        };
      }
      map[key].lastBody = m.body || "";
      map[key].lastAt = m.created_at;
      if (m.sender_id !== uid && m.sender_label) map[key].peerLabel = m.sender_label;
      if (art && art.author && peerId === art.sellerId) map[key].peerLabel = art.author;
      if (m.recipient_id === uid && !m.read_at) map[key].unread += 1;
    });
    return Object.keys(map)
      .map(function (k) {
        return map[k];
      })
      .sort(function (a, b) {
        return new Date(b.lastAt || 0) - new Date(a.lastAt || 0);
      });
  }

  function threadMessages(peerId, listingId) {
    const uid = DCS.user && DCS.user.id;
    return (DCS.marketplaceMessages || []).filter(function (m) {
      if (!uid || !peerId) return false;
      const involves =
        (m.sender_id === uid && m.recipient_id === peerId) ||
        (m.sender_id === peerId && m.recipient_id === uid);
      if (!involves) return false;
      if (listingId) return m.listing_id === listingId;
      return !m.listing_id;
    });
  }

  async function refreshMarketplaceMessages() {
    if (!DCS.backend || !DCS.backend.loadMarketplaceMessages) return;
    if (!(DCS.user && DCS.user.id)) {
      DCS.marketplaceMessages = [];
      updateMessagesBadge();
      return;
    }
    try {
      await DCS.backend.loadMarketplaceMessages();
    } catch (e) {
      console.warn(e);
    }
    updateMessagesBadge();
  }

  function countUnreadMessages() {
    const uid = DCS.user && DCS.user.id;
    if (!uid) return 0;
    return (DCS.marketplaceMessages || []).filter(function (m) {
      return m.recipient_id === uid && !m.read_at;
    }).length;
  }

  function formatUnreadLabel(n) {
    if (n > 99) return "99+";
    return String(n);
  }

  function updateMessagesBadge() {
    const n = countUnreadMessages();
    const label = formatUnreadLabel(n);
    const badge = document.getElementById("messages-badge");
    const tab = document.getElementById("messages-tab-btn");
    const pill = document.getElementById("messages-unread-pill");
    const pillCount = document.getElementById("messages-unread-pill-count");
    if (badge) {
      badge.textContent = label;
      badge.hidden = n < 1;
      badge.setAttribute(
        "aria-label",
        n ? n + " message" + (n > 1 ? "s" : "") + " non lu" + (n > 1 ? "s" : "") : "Aucun non lu"
      );
    }
    if (tab) {
      tab.classList.toggle("has-unread", n > 0);
      tab.setAttribute(
        "title",
        n ? "Conversations · " + n + " non lu" + (n > 1 ? "s" : "") : "Conversations"
      );
    }
    if (pill) pill.hidden = n < 1;
    if (pillCount) pillCount.textContent = label;
  }

  function markLocalThreadRead(peerId, listingId) {
    const uid = DCS.user && DCS.user.id;
    if (!uid || !peerId) return;
    const now = new Date().toISOString();
    (DCS.marketplaceMessages || []).forEach(function (m) {
      if (m.recipient_id !== uid || m.sender_id !== peerId || m.read_at) return;
      if (listingId) {
        if (String(m.listing_id || "") !== String(listingId)) return;
      } else if (m.listing_id) {
        return;
      }
      m.read_at = now;
    });
    updateMessagesBadge();
  }

  function chatAvatarHtml(label, extraClass) {
    const initials = sellerInitials(label || "?");
    return (
      '<span class="fb-avatar' +
      (extraClass ? " " + extraClass : "") +
      '" aria-hidden="true">' +
      escapeHtml(initials) +
      "</span>"
    );
  }

  function setMessengerView(openThread) {
    const shell = document.getElementById("fb-messenger");
    const back = document.getElementById("fb-chat-back");
    if (!shell) return;
    shell.classList.toggle("is-thread-open", !!openThread);
    if (back) {
      back.hidden = !openThread;
      back.style.display = openThread ? "" : "none";
    }
  }

  function renderMarketConversations() {
    const list = document.getElementById("market-conv-list");
    if (!list) return;
    updateMessagesBadge();
    if (!(DCS.user && DCS.user.id)) {
      list.innerHTML =
        '<div class="fb-empty compact"><strong>Connexion requise</strong><p>Connectez-vous avec Pi pour voir vos discussions.</p></div>';
      return;
    }
    let convs = buildConversations();
    const qEl = document.getElementById("fb-conv-search");
    const q = ((qEl && qEl.value) || "").trim().toLowerCase();
    if (q) {
      convs = convs.filter(function (c) {
        return (
          String(c.peerLabel || "").toLowerCase().indexOf(q) !== -1 ||
          String(c.listingTitle || "").toLowerCase().indexOf(q) !== -1 ||
          String(c.lastBody || "").toLowerCase().indexOf(q) !== -1
        );
      });
    }
    if (!convs.length) {
      list.innerHTML =
        '<div class="fb-empty compact"><strong>Aucune discussion</strong><p>Ouvrez un article → <em>Message / RDV</em> pour démarrer.</p></div>';
      return;
    }
    list.innerHTML = convs
      .map(function (c) {
        const active =
          activeChat.peerId === c.peerId &&
          String(activeChat.listingId || "") === String(c.listingId || "");
        const when = c.lastAt
          ? new Date(c.lastAt).toLocaleString("fr-FR", {
              day: "2-digit",
              month: "short",
              hour: "2-digit",
              minute: "2-digit"
            })
          : "";
        return (
          '<button type="button" class="fb-conv' +
          (active ? " is-active" : "") +
          (c.unread ? " has-unread" : "") +
          '" data-peer="' +
          escapeHtml(c.peerId) +
          '" data-listing="' +
          escapeHtml(c.listingId || "") +
          '" data-peer-label="' +
          escapeHtml(c.peerLabel || "") +
          '" data-listing-title="' +
          escapeHtml(c.listingTitle || "") +
          '" role="listitem">' +
          chatAvatarHtml(c.peerLabel) +
          '<span class="fb-conv-body">' +
          '<span class="fb-conv-top">' +
          "<strong>" +
          escapeHtml(c.peerLabel || "Contact") +
          "</strong>" +
          (when ? "<time>" + escapeHtml(when) + "</time>" : "") +
          "</span>" +
          '<span class="fb-conv-sub">' +
          escapeHtml(c.listingTitle || "Marketplace") +
          "</span>" +
          '<span class="fb-conv-preview">' +
          escapeHtml((c.lastBody || "").slice(0, 90)) +
          "</span>" +
          "</span>" +
          (c.unread
            ? '<span class="fb-conv-badge" title="' +
              c.unread +
              " non lu" +
              (c.unread > 1 ? "s" : "") +
              '">' +
              formatUnreadLabel(c.unread) +
              "</span>"
            : '<span class="fb-conv-dot" aria-hidden="true"></span>') +
          "</button>"
        );
      })
      .join("");
    list.querySelectorAll(".fb-conv").forEach(function (btn) {
      btn.addEventListener("click", function () {
        openMarketThread(
          btn.getAttribute("data-peer"),
          btn.getAttribute("data-listing") || null,
          btn.getAttribute("data-peer-label") || "",
          btn.getAttribute("data-listing-title") || ""
        );
      });
    });
  }

  function renderMarketThread() {
    const box = document.getElementById("market-chat-msgs");
    const peerEl = document.getElementById("market-chat-peer");
    const listingEl = document.getElementById("market-chat-listing");
    const form = document.getElementById("market-chat-form");
    const avatarEl = document.getElementById("fb-thread-avatar");
    if (!box) return;
    if (!activeChat.peerId) {
      if (peerEl) peerEl.textContent = "Sélectionnez une discussion";
      if (listingEl) listingEl.textContent = "Vos messages apparaissent ici";
      if (avatarEl) avatarEl.textContent = "?";
      box.innerHTML =
        '<div class="fb-empty"><div class="fb-empty-icon" aria-hidden="true">💬</div><strong>Vos discussions</strong><p>Choisissez une conversation à gauche, ou ouvrez un article et tapez sur <em>Message / RDV</em>.</p></div>';
      if (form) form.hidden = true;
      setMessengerView(false);
      return;
    }
    if (peerEl) peerEl.textContent = activeChat.peerLabel || "Contact";
    if (listingEl) {
      listingEl.textContent = activeChat.listingTitle
        ? "À propos de : " + activeChat.listingTitle
        : "Discussion Marketplace";
    }
    if (avatarEl) avatarEl.textContent = sellerInitials(activeChat.peerLabel || "?");
    if (form) form.hidden = false;
    setMessengerView(true);
    const uid = DCS.user && DCS.user.id;
    const msgs = threadMessages(activeChat.peerId, activeChat.listingId);
    if (!msgs.length) {
      box.innerHTML =
        '<div class="fb-empty compact"><strong>Commencez la discussion</strong><p>Proposez un créneau ou un lieu de remise.</p></div>';
      return;
    }
    box.innerHTML = msgs
      .map(function (m, idx) {
        const mine = m.sender_id === uid;
        const when = m.created_at
          ? new Date(m.created_at).toLocaleString("fr-FR", {
              day: "2-digit",
              month: "short",
              hour: "2-digit",
              minute: "2-digit"
            })
          : "";
        const prev = msgs[idx - 1];
        const showDay =
          !prev ||
          new Date(prev.created_at || 0).toDateString() !==
            new Date(m.created_at || 0).toDateString();
        const dayLabel = m.created_at
          ? new Date(m.created_at).toLocaleDateString("fr-FR", {
              weekday: "short",
              day: "numeric",
              month: "short"
            })
          : "";
        return (
          (showDay
            ? '<div class="fb-day-sep"><span>' + escapeHtml(dayLabel) + "</span></div>"
            : "") +
          '<div class="fb-bubble-row' +
          (mine ? " is-mine" : "") +
          '">' +
          (mine ? "" : chatAvatarHtml(activeChat.peerLabel, "sm")) +
          '<div class="fb-bubble' +
          (mine ? " mine" : "") +
          '">' +
          "<p>" +
          escapeHtml(m.body || "") +
          "</p>" +
          "<time>" +
          escapeHtml(when) +
          "</time>" +
          "</div></div>"
        );
      })
      .join("");
    box.scrollTop = box.scrollHeight;
  }

  async function openMarketThread(peerId, listingId, peerLabel, listingTitle) {
    if (!peerId || !requireMarketLogin()) return;
    const art = listingId ? findArticle(listingId) : null;
    window.__dcsOpenMsgThread = true;
    activeChat = {
      peerId: peerId,
      listingId: listingId || null,
      peerLabel: peerLabel || (art && art.author) || "Contact",
      listingTitle: listingTitle || (art && art.title) || ""
    };
    markLocalThreadRead(peerId, listingId || null);
    setMessengerView(true);
    renderMarketConversations();
    renderMarketThread();
    try {
      await DCS.backend.markMarketplaceMessagesRead(peerId, listingId || null);
      await refreshMarketplaceMessages();
      renderMarketConversations();
      renderMarketThread();
    } catch (e) {
      updateMessagesBadge();
    }
  }

  function openComposeMessage(article) {
    if (!article || !requireMarketLogin()) return;
    if (!article.sellerId) {
      alert("Ce vendeur n’est pas joignable pour le moment.");
      return;
    }
    if (DCS.user.id === article.sellerId) {
      alert("C’est votre propre article. Les messages arrivent dans l’onglet Messages.");
      openMarketView("messages");
      return;
    }
    const modal = document.getElementById("compose-message-modal");
    if (!modal) return;
    document.getElementById("compose-msg-peer").textContent = article.author || "Vendeur";
    document.getElementById("compose-msg-article").textContent = article.title || "—";
    document.getElementById("compose-msg-listing-id").value = article.id || "";
    document.getElementById("compose-msg-recipient-id").value = article.sellerId;
    const body = document.getElementById("compose-msg-body");
    if (body) body.value = "";
    modal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeComposeMessage() {
    const modal = document.getElementById("compose-message-modal");
    if (modal) modal.hidden = true;
    const articleModal = document.getElementById("article-modal");
    if (!articleModal || articleModal.hidden) {
      document.body.style.overflow = "";
    }
  }

  async function sendComposeMessage(e) {
    if (e) e.preventDefault();
    if (!requireMarketLogin()) return;
    const recipientId = (document.getElementById("compose-msg-recipient-id") || {}).value;
    const listingId = (document.getElementById("compose-msg-listing-id") || {}).value || null;
    const body = ((document.getElementById("compose-msg-body") || {}).value || "").trim();
    if (!recipientId || !body) {
      alert("Écrivez un message.");
      return;
    }
    const label =
      (DCS.user && (DCS.user.displayName || DCS.user.piUsername || DCS.user.username)) || null;
    const res = await DCS.backend.sendMarketplaceMessage(listingId, recipientId, body, label);
    if (!res.ok) {
      alert(
        res.error || "Envoi impossible. Vérifiez que la messagerie est activée côté serveur."
      );
      return;
    }
    closeComposeMessage();
    closeArticleModal();
    await refreshMarketplaceMessages();
    window.__dcsOpenMsgThread = true;
    openMarketView("messages");
    const art = listingId ? findArticle(listingId) : null;
    await openMarketThread(
      recipientId,
      listingId,
      art ? art.author : "Vendeur",
      art ? art.title : ""
    );
    alert("Message envoyé. Suivez la conversation dans Conversations.");
  }

  async function sendThreadReply(e) {
    if (e) e.preventDefault();
    if (!requireMarketLogin() || !activeChat.peerId) return;
    const input = document.getElementById("market-chat-input");
    const body = ((input && input.value) || "").trim();
    if (!body) {
      alert("Écrivez un message.");
      return;
    }
    const label =
      (DCS.user && (DCS.user.displayName || DCS.user.piUsername || DCS.user.username)) || null;
    const res = await DCS.backend.sendMarketplaceMessage(
      activeChat.listingId,
      activeChat.peerId,
      body,
      label
    );
    if (!res.ok) {
      alert(res.error || "Envoi impossible.");
      return;
    }
    if (input) input.value = "";
    await refreshMarketplaceMessages();
    renderMarketConversations();
    renderMarketThread();
  }

  function setupMarketplaceMessaging() {
    const form = document.getElementById("market-chat-form");
    if (form && form.dataset.bound !== "1") {
      form.dataset.bound = "1";
      form.addEventListener("submit", sendThreadReply);
    }
    const input = document.getElementById("market-chat-input");
    if (input && input.dataset.bound !== "1") {
      input.dataset.bound = "1";
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          if (form) form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event("submit", { cancelable: true }));
        }
      });
      input.addEventListener("input", function () {
        input.style.height = "auto";
        input.style.height = Math.min(110, input.scrollHeight) + "px";
      });
    }
    document.querySelectorAll("#market-chat-quick [data-quick]").forEach(function (btn) {
      if (btn.dataset.bound === "1") return;
      btn.dataset.bound = "1";
      btn.addEventListener("click", function () {
        const el = document.getElementById("market-chat-input");
        if (el) {
          el.value = btn.getAttribute("data-quick") || "";
          el.focus();
          el.dispatchEvent(new Event("input"));
        }
      });
    });
    const backBtn = document.getElementById("fb-chat-back");
    if (backBtn && backBtn.dataset.bound !== "1") {
      backBtn.dataset.bound = "1";
      backBtn.addEventListener("click", function () {
        activeChat = { peerId: null, listingId: null, peerLabel: "", listingTitle: "" };
        setMessengerView(false);
        renderMarketConversations();
        renderMarketThread();
      });
    }
    const search = document.getElementById("fb-conv-search");
    if (search && search.dataset.bound !== "1") {
      search.dataset.bound = "1";
      search.addEventListener("input", function () {
        renderMarketConversations();
      });
    }
    const composeForm = document.getElementById("compose-message-form");
    if (composeForm && composeForm.dataset.bound !== "1") {
      composeForm.dataset.bound = "1";
      composeForm.addEventListener("submit", sendComposeMessage);
    }
    const closeBtn = document.getElementById("compose-msg-close");
    const cancelBtn = document.getElementById("compose-msg-cancel");
    if (closeBtn && closeBtn.dataset.bound !== "1") {
      closeBtn.dataset.bound = "1";
      closeBtn.addEventListener("click", closeComposeMessage);
    }
    if (cancelBtn && cancelBtn.dataset.bound !== "1") {
      cancelBtn.dataset.bound = "1";
      cancelBtn.addEventListener("click", closeComposeMessage);
    }
    const composeModal = document.getElementById("compose-message-modal");
    if (composeModal && composeModal.dataset.bound !== "1") {
      composeModal.dataset.bound = "1";
      composeModal.addEventListener("click", function (e) {
        if (e.target === composeModal) closeComposeMessage();
      });
    }
    document.querySelectorAll("[data-compose-quick]").forEach(function (btn) {
      if (btn.dataset.bound === "1") return;
      btn.dataset.bound = "1";
      btn.addEventListener("click", function () {
        const body = document.getElementById("compose-msg-body");
        if (body) {
          body.value = btn.getAttribute("data-compose-quick") || "";
          body.focus();
        }
      });
    });
    updateMessagesBadge();
    if (!window.__dcsMsgBadgeTimer) {
      window.__dcsMsgBadgeTimer = setInterval(function () {
        if (!(DCS.user && DCS.user.id)) {
          updateMessagesBadge();
          return;
        }
        if (document.hidden) return;
        refreshMarketplaceMessages().then(function () {
          if (document.querySelector('[data-view-panel="messages"]:not([hidden])')) {
            renderMarketConversations();
            if (activeChat.peerId) renderMarketThread();
          } else {
            updateMessagesBadge();
          }
        });
      }, 20000);
    }
  }

  function getSellers() {
    const map = {};
    (DCS.marketplace || []).forEach((a) => {
      if (!map[a.author]) map[a.author] = 0;
      map[a.author] += 1;
    });
    return Object.keys(map)
      .sort((a, b) => a.localeCompare(b, "fr"))
      .map((name) => ({ name, count: map[name] }));
  }

  function getMerchants() {
    const map = {};
    (DCS.marketplace || []).forEach(function (a) {
      const key = a.sellerId || "name:" + (a.author || "inconnu");
      if (!map[key]) {
        map[key] = {
          key: key,
          sellerId: a.sellerId || null,
          shopName: a.author || "Boutique",
          country: a.sellerCountry || "",
          city: a.sellerCity || "",
          count: 0,
          minPrice: Infinity,
          maxPrice: 0,
          categories: {},
          cover: "",
          sampleTitle: a.title || ""
        };
      }
      const m = map[key];
      m.count += 1;
      if (!m.country && a.sellerCountry) m.country = a.sellerCountry;
      if (!m.city && a.sellerCity) m.city = a.sellerCity;
      const price = Number(a.pricePi) || 0;
      if (price > 0 && price < m.minPrice) m.minPrice = price;
      if (price > m.maxPrice) m.maxPrice = price;
      if (a.category) m.categories[a.category] = true;
      if (!m.cover && a.photos && a.photos[0]) m.cover = a.photos[0];
      if (!m.sampleTitle && a.title) m.sampleTitle = a.title;
    });
    return Object.keys(map)
      .map(function (k) {
        const m = map[k];
        if (m.minPrice === Infinity) m.minPrice = 0;
        m.categoryList = Object.keys(m.categories);
        const st = (DCS.sellerStats && m.sellerId && DCS.sellerStats[m.sellerId]) || null;
        m.sales = st ? st.sales : 0;
        if (st && st.minPrice != null) m.minPrice = st.minPrice;
        if (st && st.maxPrice != null) m.maxPrice = st.maxPrice;
        return m;
      })
      .sort(function (a, b) {
        if (b.sales !== a.sales) return b.sales - a.sales;
        return (a.shopName || "").localeCompare(b.shopName || "", "fr");
      });
  }

  function sellerInitials(name) {
    const s = String(name || "?").trim();
    if (!s) return "?";
    const parts = s.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return s.slice(0, 2).toUpperCase();
  }

  function countryToIso(country) {
    const n = String(country || "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    const map = {
      benin: "bj",
      senegal: "sn",
      "cote d'ivoire": "ci",
      "cote divoire": "ci",
      "ivory coast": "ci",
      cameroun: "cm",
      cameroon: "cm",
      gabon: "ga",
      togo: "tg",
      mali: "ml",
      "burkina faso": "bf",
      niger: "ne",
      tchad: "td",
      chad: "td",
      congo: "cg",
      "congo-brazzaville": "cg",
      "republique du congo": "cg",
      "rd congo": "cd",
      rdc: "cd",
      "republique democratique du congo": "cd",
      "democratic republic of the congo": "cd",
      guinee: "gn",
      guinea: "gn",
      "guinee-bissau": "gw",
      "guinee bissau": "gw",
      "guinea-bissau": "gw",
      "guinee equatoriale": "gq",
      "guinee equatoriale": "gq",
      "equatorial guinea": "gq",
      france: "fr",
      nigeria: "ng",
      ghana: "gh",
      maroc: "ma",
      morocco: "ma",
      "centrafrique": "cf",
      "republique centrafricaine": "cf",
      "cabo verde": "cv",
      "cap-vert": "cv",
      "cap vert": "cv",
      gambie: "gm",
      gambia: "gm",
      liberia: "lr",
      "sierra leone": "sl",
      burundi: "bi",
      djibouti: "dj",
      erythree: "er",
      eritrea: "er",
      ethiopie: "et",
      ethiopia: "et",
      kenya: "ke",
      ouganda: "ug",
      uganda: "ug",
      rwanda: "rw",
      seychelles: "sc",
      somalie: "so",
      somalia: "so",
      soudan: "sd",
      sudan: "sd",
      "soudan du sud": "ss",
      "south sudan": "ss",
      tanzanie: "tz",
      tanzania: "tz",
      angola: "ao",
      "sao tome-et-principe": "st",
      "sao tome et principe": "st",
      "afrique du sud": "za",
      "south africa": "za",
      botswana: "bw",
      eswatini: "sz",
      swaziland: "sz",
      lesotho: "ls",
      malawi: "mw",
      mozambique: "mz",
      namibie: "na",
      namibia: "na",
      zambie: "zm",
      zambia: "zm",
      zimbabwe: "zw",
      algerie: "dz",
      algeria: "dz",
      egypte: "eg",
      egypt: "eg",
      libye: "ly",
      libya: "ly",
      mauritanie: "mr",
      mauritania: "mr",
      tunisie: "tn",
      tunisia: "tn",
      comores: "km",
      madagascar: "mg",
      maurice: "mu",
      mauritius: "mu"
    };
    return map[n] || "";
  }

  function isoToFlagEmoji(iso) {
    const code = String(iso || "").toLowerCase();
    if (!/^[a-z]{2}$/.test(code)) return "";
    return String.fromCodePoint(
      0x1f1e6 + (code.charCodeAt(0) - 97),
      0x1f1e6 + (code.charCodeAt(1) - 97)
    );
  }

  function countryFlagHtml(country) {
    const label = String(country || "").trim();
    if (!label || /^autre$/i.test(label)) {
      return (
        '<span class="seller-flag seller-flag-unknown" title="International" aria-label="International">🌐</span>'
      );
    }
    const iso = countryToIso(label);
    if (!iso) {
      return (
        '<span class="seller-flag seller-flag-unknown" title="' +
        escapeHtml(label) +
        '" aria-label="' +
        escapeHtml(label) +
        '">🏳️</span>'
      );
    }
    const emoji = isoToFlagEmoji(iso);
    /* Image d’abord : les emoji drapeaux ne s’affichent pas sur Windows / certains WebView */
    return (
      '<span class="seller-flag-wrap" title="' +
      escapeHtml(label) +
      '">' +
      '<img class="seller-flag seller-flag-img" src="https://flagcdn.com/w40/' +
      iso +
      '.png" alt="' +
      escapeHtml(label) +
      '" width="22" height="16" loading="lazy" referrerpolicy="no-referrer"' +
      " onerror=\"this.style.display='none';if(this.nextSibling)this.nextSibling.style.display='inline-block';\" />" +
      '<span class="seller-flag seller-flag-emoji" style="display:none" aria-hidden="true">' +
      emoji +
      "</span>" +
      "</span>"
    );
  }

  /** Pays vendeur : profil public OU dénormalisé sur l’annonce (visible pour tous) */
  function resolveSellerCountry(sellerId, hint) {
    const fromHint = hint && (hint.country || hint.sellerCountry);
    if (fromHint) return String(fromHint).trim();
    const prof =
      sellerId && DCS.sellerProfiles && DCS.sellerProfiles[sellerId]
        ? DCS.sellerProfiles[sellerId]
        : null;
    if (prof && prof.country) return String(prof.country).trim();
    if (!sellerId) return "";
    const listing = (DCS.marketplace || []).find(function (a) {
      return a.sellerId === sellerId && a.sellerCountry;
    });
    return listing ? String(listing.sellerCountry).trim() : "";
  }

  function resolveSellerCity(sellerId, hint) {
    const fromHint = hint && (hint.city || hint.sellerCity);
    if (fromHint) return String(fromHint).trim();
    const prof =
      sellerId && DCS.sellerProfiles && DCS.sellerProfiles[sellerId]
        ? DCS.sellerProfiles[sellerId]
        : null;
    if (prof && prof.city) return String(prof.city).trim();
    if (!sellerId) return "";
    const listing = (DCS.marketplace || []).find(function (a) {
      return a.sellerId === sellerId && a.sellerCity;
    });
    return listing ? String(listing.sellerCity).trim() : "";
  }

  function populateCountrySelects() {
    const names = ((DCS.africaPayout || []).map(function (c) {
      return c.name;
    }) || []).concat(["France", "Autre"]);
    const unique = [];
    const seen = {};
    names.forEach(function (name) {
      if (!name || seen[name]) return;
      seen[name] = true;
      unique.push(name);
    });
    ["sv-country", "edit-country", "su-country"].forEach(function (id) {
      const el = document.getElementById(id);
      if (!el || el.tagName !== "SELECT") return;
      const prev = el.value;
      const first = el.querySelector('option[value=""]');
      const placeholder = first
        ? first.outerHTML
        : '<option value="">— Sélectionner —</option>';
      el.innerHTML =
        placeholder +
        unique
          .map(function (name) {
            return (
              '<option value="' + escapeHtml(name) + '">' + escapeHtml(name) + "</option>"
            );
          })
          .join("");
      if (prev) el.value = prev;
    });
  }

  function kycLabel(kyc) {
    const k = String(kyc || "none").toLowerCase();
    if (k === "verified" || k === "approved" || k === "ok") return "Vérifié";
    if (k === "pending") return "KYC en cours";
    return "";
  }

  function setCatalogMode(mode) {
    marketFilter.catalogMode = mode === "articles" ? "articles" : "merchants";
    document.querySelectorAll("[data-catalog-mode]").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-catalog-mode") === marketFilter.catalogMode);
    });
    const merchantsView = document.getElementById("merchants-p2p-view");
    const articlesView = document.getElementById("articles-catalog-view");
    if (merchantsView) merchantsView.hidden = marketFilter.catalogMode !== "merchants";
    if (articlesView) articlesView.hidden = marketFilter.catalogMode !== "articles";
    if (marketFilter.catalogMode === "merchants") renderMerchantsP2P();
    else {
      renderSellers();
      renderMarketplace();
    }
  }

  async function refreshSellerDirectory() {
    const ids = (DCS.marketplace || [])
      .map(function (a) {
        return a.sellerId;
      })
      .filter(Boolean);
    try {
      if (DCS.backend.loadSellerStats) await DCS.backend.loadSellerStats();
    } catch (e) {}
    try {
      if (DCS.backend.loadSellerPublicProfiles) await DCS.backend.loadSellerPublicProfiles(ids);
    } catch (e) {}
    /* Re-render après chargement pays / drapeaux (tous les visiteurs) */
    if (marketFilter.catalogMode === "merchants") renderMerchantsP2P();
    else {
      renderSellers();
      renderMarketplace();
    }
  }

  function renderMerchantsP2P() {
    const list = document.getElementById("merchants-p2p-list");
    const hint = document.getElementById("merchants-hint");
    if (!list) return;
    const q = (marketFilter.query || "").trim().toLowerCase();
    let merchants = getMerchants();
    if (q) {
      merchants = merchants.filter(function (m) {
        const profile = (m.sellerId && DCS.sellerProfiles && DCS.sellerProfiles[m.sellerId]) || null;
        const hay = [
          m.shopName,
          m.sampleTitle,
          (m.categoryList || []).join(" "),
          m.city,
          m.country,
          resolveSellerCity(m.sellerId, m),
          resolveSellerCountry(m.sellerId, m),
          profile && profile.username,
          profile && profile.piUsername,
          profile && profile.bio
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.indexOf(q) !== -1;
      });
    }
    if (hint) {
      hint.textContent =
        merchants.length +
        " vendeur(s) · paiement exclusif en PI COIN";
    }
    if (!merchants.length) {
      list.innerHTML =
        '<p class="panel-note" style="padding:1rem 0">Aucun marchand pour le moment. Publiez depuis l’espace vendeur.</p>';
      return;
    }
    list.innerHTML = merchants
      .map(function (m) {
        const profile = (m.sellerId && DCS.sellerProfiles && DCS.sellerProfiles[m.sellerId]) || null;
        const display =
          (profile && (profile.displayName || profile.piUsername)) || m.shopName;
        const avatarUrl = profile && profile.avatar ? safeUrl(profile.avatar) : "";
        const verified = profile ? kycLabel(profile.kyc) : "";
        const country = resolveSellerCountry(m.sellerId, m);
        const city = resolveSellerCity(m.sellerId, m);
        const cityLine = [city, country].filter(Boolean).join(", ");
        const flagHtml = countryFlagHtml(country);
        const priceLabel =
          m.minPrice === m.maxPrice
            ? String(m.minPrice) + " π"
            : m.minPrice + " – " + m.maxPrice + " π";
        const completion =
          m.sales > 0 ? Math.min(99, 85 + Math.min(14, m.sales)) + "%" : "—";
        const cats = (m.categoryList || []).slice(0, 3);
        const avatarHtml = avatarUrl
          ? '<img src="' + escapeHtml(avatarUrl) + '" alt="" />'
          : escapeHtml(sellerInitials(display));
        return (
          '<article class="p2p-merchant-row is-clickable" role="button" tabindex="0" data-open-merchant="' +
          escapeHtml(m.sellerId || "") +
          '" data-open-shop="' +
          escapeHtml(m.shopName) +
          '" title="Voir toutes les infos du vendeur">' +
          '<div class="p2p-col p2p-col-merchant">' +
          '<div class="p2p-avatar">' +
          avatarHtml +
          "</div>" +
          '<div class="p2p-merchant-meta">' +
          '<div class="p2p-merchant-name">' +
          flagHtml +
          "<strong>" +
          escapeHtml(display) +
          "</strong>" +
          (verified
            ? '<span class="p2p-badge verified">' + escapeHtml(verified) + "</span>"
            : '<span class="p2p-badge">Vendeur DCS</span>') +
          "</div>" +
          '<div class="p2p-merchant-sub">' +
          escapeHtml(m.shopName) +
          (cityLine ? " · " + escapeHtml(cityLine) : "") +
          "</div>" +
          '<div class="p2p-merchant-stats">' +
          "<span>" +
          m.sales +
          " vente(s)</span>" +
          "<span>Taux " +
          completion +
          "</span>" +
          "<span>" +
          m.count +
          " annonce(s)</span>" +
          "</div>" +
          (cats.length
            ? '<div class="p2p-tags">' +
              cats
                .map(function (c) {
                  return '<span class="p2p-tag">' + escapeHtml(c) + "</span>";
                })
                .join("") +
              "</div>"
            : "") +
          '<p class="p2p-tap-hint">Touchez pour voir le profil complet</p>' +
          "</div></div>" +
          '<div class="p2p-col p2p-col-price">' +
          '<div class="p2p-price">' +
          escapeHtml(priceLabel) +
          "</div>" +
          '<div class="p2p-price-note">' +
          escapeHtml(m.sampleTitle || "Catalogue boutique") +
          "</div>" +
          "</div>" +
          '<div class="p2p-col p2p-col-limit">' +
          "<strong>" +
          m.count +
          "</strong> article(s)<br />" +
          "<span class=\"panel-note\">" +
          m.sales +
          " commande(s)</span>" +
          "</div>" +
          '<div class="p2p-col p2p-col-pay">' +
          '<span class="p2p-pay-pill">PI COIN</span>' +
          '<span class="p2p-pay-pill soft">RDV livraison</span>' +
          "</div>" +
          '<div class="p2p-col p2p-col-actions" data-stop-row="1">' +
          '<button type="button" class="btn btn-gold" data-p2p-trade="' +
          escapeHtml(m.sellerId || m.shopName) +
          '" data-p2p-shop="' +
          escapeHtml(m.shopName) +
          '">Articles</button>' +
          '<button type="button" class="btn btn-outline" data-p2p-profile="' +
          escapeHtml(m.sellerId || "") +
          '" data-p2p-shop="' +
          escapeHtml(m.shopName) +
          '">Fiche complète</button>' +
          '<button type="button" class="btn btn-outline" data-p2p-message="' +
          escapeHtml(m.sellerId || "") +
          '" data-p2p-shop="' +
          escapeHtml(m.shopName) +
          '">Message</button>' +
          "</div>" +
          "</article>"
        );
      })
      .join("");

    function bindOpenMerchant(el) {
      const sid = el.getAttribute("data-open-merchant") || "";
      const shop = el.getAttribute("data-open-shop") || "";
      openSellerProfile(sid, shop);
    }
    list.querySelectorAll("[data-open-merchant]").forEach(function (row) {
      row.addEventListener("click", function (e) {
        if (e.target && e.target.closest && e.target.closest("[data-stop-row]")) return;
        bindOpenMerchant(row);
      });
      row.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          bindOpenMerchant(row);
        }
      });
    });
    list.querySelectorAll("[data-p2p-profile]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        openSellerProfile(btn.getAttribute("data-p2p-profile"), btn.getAttribute("data-p2p-shop"));
      });
    });
    list.querySelectorAll("[data-p2p-trade]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        const sid = btn.getAttribute("data-p2p-trade");
        const shop = btn.getAttribute("data-p2p-shop");
        const merchant = getMerchants().find(function (m) {
          return (m.sellerId && m.sellerId === sid) || m.shopName === shop || m.shopName === sid;
        });
        if (merchant && merchant.sellerId) {
          marketFilter.seller = merchant.shopName;
          setCatalogMode("articles");
        } else if (shop) {
          marketFilter.seller = shop;
          setCatalogMode("articles");
        }
      });
    });
    list.querySelectorAll("[data-p2p-message]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        const sid = btn.getAttribute("data-p2p-message");
        const shop = btn.getAttribute("data-p2p-shop");
        const article =
          (DCS.marketplace || []).find(function (a) {
            return a.sellerId && a.sellerId === sid;
          }) ||
          (DCS.marketplace || []).find(function (a) {
            return a.author === shop;
          });
        if (article) openComposeMessage(article);
        else alert("Aucun article de ce vendeur pour démarrer la conversation.");
      });
    });
  }

  function closeSellerProfile() {
    const modal = document.getElementById("seller-profile-modal");
    if (modal) modal.hidden = true;
    activeSellerId = null;
    const articleModal = document.getElementById("article-modal");
    if (!articleModal || articleModal.hidden) document.body.style.overflow = "";
  }

  async function openSellerProfile(sellerId, shopName) {
    const modal = document.getElementById("seller-profile-modal");
    if (!modal) return;
    let merchant =
      getMerchants().find(function (m) {
        return (sellerId && m.sellerId === sellerId) || (shopName && m.shopName === shopName);
      }) || null;
    if (!merchant) {
      alert("Profil vendeur introuvable.");
      return;
    }
    activeSellerId = merchant.sellerId || null;
    /* Recharger le profil public pour afficher toutes les infos à jour */
    if (merchant.sellerId && DCS.backend && DCS.backend.loadSellerPublicProfiles) {
      try {
        await DCS.backend.loadSellerPublicProfiles([merchant.sellerId]);
      } catch (eLoad) {}
    }
    merchant =
      getMerchants().find(function (m) {
        return (
          (merchant.sellerId && m.sellerId === merchant.sellerId) ||
          m.shopName === merchant.shopName
        );
      }) || merchant;
    const profile =
      (merchant.sellerId && DCS.sellerProfiles && DCS.sellerProfiles[merchant.sellerId]) || null;
    const fullName = [profile && profile.firstName, profile && profile.lastName]
      .filter(Boolean)
      .join(" ")
      .trim();
    const display =
      fullName ||
      (profile && (profile.displayName || profile.piUsername || profile.username)) ||
      merchant.shopName;
    const avatarEl = document.getElementById("sp-avatar");
    const avatarUrl = profile && profile.avatar ? safeUrl(profile.avatar) : "";
    if (avatarEl) {
      avatarEl.innerHTML = avatarUrl
        ? '<img src="' + escapeHtml(avatarUrl) + '" alt="" />'
        : escapeHtml(sellerInitials(display));
    }
    const badges = document.getElementById("sp-badges");
    if (badges) {
      const verified = profile ? kycLabel(profile.kyc) : "";
      badges.innerHTML =
        '<span class="p2p-badge">Vendeur DCS</span>' +
        (verified ? '<span class="p2p-badge verified">' + escapeHtml(verified) + "</span>" : "") +
        (profile && profile.phone
          ? '<span class="p2p-badge">Tél. renseigné</span>'
          : "") +
        (profile && profile.city
          ? '<span class="p2p-badge">Lieu OK</span>'
          : "");
    }
    document.getElementById("sp-shop-name").textContent = display;
    document.getElementById("sp-handle").textContent =
      "@" +
      ((profile && (profile.piUsername || profile.username)) || merchant.shopName) +
      " · Boutique « " +
      merchant.shopName +
      " »";
    const country = resolveSellerCountry(merchant.sellerId, merchant);
    const city = resolveSellerCity(merchant.sellerId, merchant);
    const loc = [city, country].filter(Boolean).join(", ");
    const locEl = document.getElementById("sp-location");
    if (locEl) {
      locEl.innerHTML = loc
        ? countryFlagHtml(country) +
          ' <span class="sp-loc-text">' +
          escapeHtml(loc) +
          "</span>"
        : '<span class="sp-loc-text">Lieu non renseigné — convenez d’un RDV via Messages</span>';
    }
    const sales = merchant.sales || 0;
    const completion = sales > 0 ? Math.min(99, 85 + Math.min(14, sales)) + "%" : "Nouveau";
    const stats = document.getElementById("sp-stats");
    if (stats) {
      stats.innerHTML =
        '<div class="seller-profile-stat"><span>Annonces</span><strong>' +
        merchant.count +
        "</strong></div>" +
        '<div class="seller-profile-stat"><span>Ventes</span><strong>' +
        sales +
        "</strong></div>" +
        '<div class="seller-profile-stat"><span>Taux</span><strong>' +
        completion +
        "</strong></div>" +
        '<div class="seller-profile-stat"><span>Prix</span><strong>' +
        (merchant.minPrice === merchant.maxPrice
          ? merchant.minPrice + " π"
          : merchant.minPrice + "–" + merchant.maxPrice + " π") +
        "</strong></div>";
    }
    document.getElementById("sp-bio").textContent =
      (profile && profile.bio && profile.bio.trim()) ||
      "Ce vendeur n’a pas encore renseigné sa présentation.";
    const info = document.getElementById("sp-info");
    if (info) {
      const rows = [
        ["Boutique", merchant.shopName],
        ["Nom complet", fullName || "—"],
        ["Prénom", (profile && profile.firstName) || "—"],
        ["Nom", (profile && profile.lastName) || "—"],
        ["Identifiant Pi", (profile && (profile.piUsername || profile.username)) || "—"],
        ["Membre depuis", (profile && profile.joined) || "—"],
        ["Pays", country || "—", "country"],
        ["Ville / lieu", city || "—"],
        ["Adresse / remise", (profile && profile.address) || "—"],
        ["Téléphone", (profile && profile.phone) || "—"],
        ["Catégories", (merchant.categoryList || []).join(", ") || "—"],
        [
          "Fourchette de prix",
          merchant.minPrice === merchant.maxPrice
            ? merchant.minPrice + " π"
            : merchant.minPrice + " – " + merchant.maxPrice + " π"
        ],
        ["Paiement accepté", "PI COIN uniquement"],
        ["Livraison", "Rendez-vous via Messages Marketplace"]
      ];
      info.innerHTML = rows
        .map(function (r) {
          var valueHtml =
            r[2] === "country" && r[1] && r[1] !== "—"
              ? countryFlagHtml(r[1]) +
                ' <span class="sp-country-name">' +
                escapeHtml(String(r[1])) +
                "</span>"
              : escapeHtml(String(r[1]));
          return (
            '<div class="seller-profile-info-row"><span>' +
            escapeHtml(r[0]) +
            "</span><strong class=\"seller-profile-info-val\">" +
            valueHtml +
            "</strong></div>"
          );
        })
        .join("");
    }
    const listingsEl = document.getElementById("sp-listings");
    const mine = (DCS.marketplace || []).filter(function (a) {
      if (merchant.sellerId) return a.sellerId === merchant.sellerId;
      return a.author === merchant.shopName;
    });
    if (listingsEl) {
      listingsEl.className = "mkt-product-grid mkt-product-grid-compact";
      listingsEl.innerHTML = mine.length
        ? mine
            .map(function (a) {
              const thumb = a.photos && a.photos[0] ? safeUrl(a.photos[0]) : "";
              return (
                '<article class="mkt-card mkt-card-mini">' +
                '<button type="button" class="mkt-card-media" data-sp-open="' +
                escapeHtml(a.id) +
                '">' +
                (thumb
                  ? '<img src="' + escapeHtml(thumb) + '" alt="" loading="lazy" />'
                  : '<div class="mkt-card-placeholder">π</div>') +
                "</button>" +
                '<div class="mkt-card-body">' +
                '<span class="ref-badge">' +
                escapeHtml(a.category || "Divers") +
                "</span>" +
                "<h4>" +
                escapeHtml(a.title) +
                "</h4>" +
                '<div class="mkt-card-footer">' +
                '<span class="price-pi">' +
                escapeHtml(String(a.pricePi)) +
                " π</span>" +
                '<button type="button" class="btn btn-outline" data-sp-open="' +
                escapeHtml(a.id) +
                '">Voir</button>' +
                "</div></div></article>"
              );
            })
            .join("")
        : '<p class="panel-note">Aucun article actif.</p>';
      listingsEl.querySelectorAll("[data-sp-open]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          closeSellerProfile();
          openArticle(btn.getAttribute("data-sp-open"));
        });
      });
    }
    const msgBtn = document.getElementById("sp-message");
    if (msgBtn) {
      msgBtn.disabled = !merchant.sellerId || (DCS.user && DCS.user.id === merchant.sellerId);
    }
    modal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function setupSellerProfileModal() {
    const modal = document.getElementById("seller-profile-modal");
    const closeBtn = document.getElementById("seller-profile-close");
    const closeBtn2 = document.getElementById("sp-close-btn");
    if (closeBtn) closeBtn.addEventListener("click", closeSellerProfile);
    if (closeBtn2) closeBtn2.addEventListener("click", closeSellerProfile);
    if (modal) {
      modal.addEventListener("click", function (e) {
        if (e.target === modal) closeSellerProfile();
      });
    }
    const viewBtn = document.getElementById("sp-view-articles");
    if (viewBtn) {
      viewBtn.addEventListener("click", function () {
        const merchant = getMerchants().find(function (m) {
          return m.sellerId && m.sellerId === activeSellerId;
        });
        if (merchant) marketFilter.seller = merchant.shopName;
        closeSellerProfile();
        setCatalogMode("articles");
        openMarketView("buy");
      });
    }
    const msgBtn = document.getElementById("sp-message");
    if (msgBtn) {
      msgBtn.addEventListener("click", function () {
        const article = (DCS.marketplace || []).find(function (a) {
          return a.sellerId && a.sellerId === activeSellerId;
        });
        if (article) {
          closeSellerProfile();
          openComposeMessage(article);
        }
      });
    }
    const reportBtn = document.getElementById("sp-report");
    if (reportBtn) {
      reportBtn.addEventListener("click", function () {
        const merchant = getMerchants().find(function (m) {
          return m.sellerId && m.sellerId === activeSellerId;
        });
        if (merchant) {
          closeSellerProfile();
          openReportSeller(merchant.shopName, null);
        }
      });
    }
    document.querySelectorAll("[data-catalog-mode]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setCatalogMode(btn.getAttribute("data-catalog-mode"));
      });
    });
  }

  function findArticle(id) {
    return (DCS.marketplace || []).find((a) => String(a.id) === String(id));
  }

  function isPurchased(articleId) {
    return (DCS.purchases || []).some((p) => String(p.articleId) === String(articleId));
  }

  function cartStorageKey() {
    const id = DCS.user && DCS.user.id;
    return id ? "dcs_cart_" + id : "dcs_cart_guest";
  }

  function loadCart() {
    try {
      const raw = localStorage.getItem(cartStorageKey());
      const parsed = raw ? JSON.parse(raw) : [];
      DCS.cart = Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      DCS.cart = [];
    }
    updateCartBadge();
  }

  function saveCart() {
    try {
      localStorage.setItem(cartStorageKey(), JSON.stringify(DCS.cart || []));
    } catch (e) {}
    updateCartBadge();
  }

  function updateCartBadge() {
    const badge = document.getElementById("cart-badge");
    const n = (DCS.cart || []).length;
    if (!badge) return;
    badge.textContent = String(n);
    badge.hidden = n < 1;
  }

  function cartTotalPi() {
    return (DCS.cart || []).reduce(function (sum, item) {
      return sum + (Number(item.pricePi) || 0);
    }, 0);
  }

  function isInCart(articleId) {
    return (DCS.cart || []).some(function (item) {
      return String(item.id) === String(articleId);
    });
  }

  function addToCart(id) {
    const article = findArticle(id);
    if (!article) return;
    if (isPurchased(article.id)) {
      alert("Vous avez déjà acheté cet article.");
      return;
    }
    if (DCS.user && DCS.user.id && article.sellerId === DCS.user.id) {
      alert("Vous ne pouvez pas ajouter votre propre article au panier.");
      return;
    }
    if (isInCart(article.id)) {
      alert("Cet article est déjà dans votre panier.");
      openMarketView("cart");
      return;
    }
    if (!article.id || typeof article.id === "number") {
      alert(
        "Cet article n’est pas encore synchronisé avec la base. Rechargez après publication."
      );
      return;
    }
    const photos = article.photos || [];
    DCS.cart.push({
      id: article.id,
      title: article.title || "Article",
      author: article.author || "Vendeur",
      pricePi: Number(article.pricePi) || 0,
      sellerId: article.sellerId || "",
      photo: photos[0] || "",
      addedAt: Date.now(),
    });
    saveCart();
    renderCart();
    alert("Ajouté au panier · « " + (article.title || "Article") + " »");
  }

  function removeFromCart(id) {
    DCS.cart = (DCS.cart || []).filter(function (item) {
      return String(item.id) !== String(id);
    });
    saveCart();
    renderCart();
  }

  function clearCart() {
    if (!(DCS.cart || []).length) return;
    if (!confirm("Vider entièrement le panier ?")) return;
    DCS.cart = [];
    saveCart();
    renderCart();
  }

  function renderCart() {
    const list = document.getElementById("cart-list");
    const countEl = document.getElementById("cart-stat-count");
    const totalEl = document.getElementById("cart-stat-total");
    const checkoutTotal = document.getElementById("cart-checkout-total");
    const bar = document.getElementById("cart-checkout-bar");
    if (!list) return;
    const items = DCS.cart || [];
    const total = cartTotalPi();
    if (countEl) countEl.textContent = String(items.length);
    if (totalEl) totalEl.textContent = total.toLocaleString("fr-FR") + " π";
    if (checkoutTotal) checkoutTotal.textContent = total.toLocaleString("fr-FR") + " π";
    if (bar) bar.hidden = items.length < 1;
    if (!items.length) {
      list.innerHTML =
        '<div class="mkt-empty"><p class="panel-note">Votre panier est vide. Parcourez le catalogue et ajoutez des articles.</p>' +
        '<button type="button" class="btn btn-gold" data-open-view="buy" style="margin-top:0.75rem">Voir le catalogue</button></div>';
      list.querySelectorAll("[data-open-view]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          openMarketView(btn.getAttribute("data-open-view"));
        });
      });
      return;
    }
    list.innerHTML = items
      .map(function (item) {
        const thumb = safeUrl(item.photo);
        const live = findArticle(item.id);
        const unavailable = !live;
        return (
          '<article class="cart-item' +
          (unavailable ? " is-unavailable" : "") +
          '">' +
          '<div class="cart-item-media">' +
          (thumb
            ? '<img src="' + escapeHtml(thumb) + '" alt="" loading="lazy" />'
            : '<div class="mkt-card-placeholder">π</div>') +
          "</div>" +
          '<div class="cart-item-body">' +
          "<h4>" +
          escapeHtml(item.title || "Article") +
          "</h4>" +
          '<p class="panel-note">' +
          escapeHtml(item.author || "Vendeur") +
          (unavailable ? " · indisponible" : "") +
          "</p>" +
          '<div class="cart-item-meta">' +
          '<span class="price-pi">' +
          escapeHtml(String(item.pricePi || 0)) +
          " π</span>" +
          '<div class="cart-item-actions">' +
          (unavailable
            ? ""
            : '<button type="button" class="btn btn-outline" data-cart-visit="' +
              escapeHtml(item.id) +
              '">Détails</button>') +
          '<button type="button" class="btn btn-outline" data-cart-remove="' +
          escapeHtml(item.id) +
          '">Retirer</button>' +
          "</div></div></div></article>"
        );
      })
      .join("");
    list.querySelectorAll("[data-cart-remove]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        removeFromCart(btn.getAttribute("data-cart-remove"));
      });
    });
    list.querySelectorAll("[data-cart-visit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        openArticle(btn.getAttribute("data-cart-visit"));
      });
    });
  }

  async function checkoutCart() {
    const items = (DCS.cart || []).slice();
    if (!items.length) {
      alert("Votre panier est vide.");
      return;
    }
    if (!(DCS.user && DCS.user.id && DCS.user.loggedIn)) {
      alert("Connectez-vous avec Pi pour payer le panier.");
      return;
    }
    const payable = items.filter(function (item) {
      const a = findArticle(item.id);
      return a && !isPurchased(a.id) && a.sellerId !== DCS.user.id;
    });
    if (!payable.length) {
      alert("Aucun article achetable dans le panier (déjà achetés ou indisponibles).");
      renderCart();
      return;
    }
    const total = payable.reduce(function (sum, item) {
      return sum + (Number(item.pricePi) || 0);
    }, 0);
    const recipients = payable
      .map(function (item) {
        const article = findArticle(item.id);
        const seller = (article && article.author) || item.author || "Vendeur";
        return seller + " · " + formatPiAmount(item.pricePi);
      })
      .join("\n");
    const ok = confirm(
      "Payer " +
        payable.length +
        " article(s) ?\n\nDestinataires :\n" +
        recipients +
        "\n\nMontant : " +
        formatPiAmount(total) +
        "\nFrais : " +
        formatPiAmount(purchaseFeePi()) +
        "\nTotal : " +
        formatPiAmount(total + purchaseFeePi()) +
        "\n\nPaiement exclusivement en PI COIN."
    );
    if (!ok) return;
    const checkoutBtn = document.getElementById("cart-checkout-btn");
    if (checkoutBtn) checkoutBtn.disabled = true;
    let okCount = 0;
    let failMsg = "";
    try {
      await DCS.withTimeout(
        (async function () {
          for (let i = 0; i < payable.length; i++) {
            const item = payable[i];
            const article = findArticle(item.id);
            if (!article) continue;
            const res = await DCS.backend.buyListing(article.id);
            if (!res || !res.ok) {
              failMsg = (res && res.error) || "Achat impossible pour « " + article.title + " ».";
              break;
            }
            okCount += 1;
            removeFromCart(article.id);
            pushTxNotice(
              "Achat Marketplace",
              article.title + " · " + article.pricePi + " PI",
              "market"
            );
          }
        })(),
        DCS.ACTION_TIMEOUT_MS || 5000,
        "Paiement trop long (5 s). Réessayez avec moins d’articles."
      );
    } catch (errCart) {
      failMsg = (errCart && errCart.message) || "Paiement trop long (5 s). Réessayez.";
    }
    if (checkoutBtn) checkoutBtn.disabled = false;
    renderMarketplace();
    renderBuyerOrders();
    renderCart();
    if (okCount && !failMsg) {
      alert(
        "Panier payé.\n" +
          okCount +
          " article(s) · " +
          total +
          " PI COIN.\nRetrouvez-les dans « Mes achats »."
      );
      openMarketView("orders");
    } else if (okCount && failMsg) {
      alert(okCount + " achat(s) OK, puis interruption :\n" + failMsg);
    } else {
      alert(failMsg || "Paiement du panier impossible.");
    }
  }

  function filteredArticles() {
    const q = (marketFilter.query || "").trim().toLowerCase();
    return (DCS.marketplace || []).filter((a) => {
      if (marketFilter.seller !== "all" && a.author !== marketFilter.seller) return false;
      if (!q) return true;
      return (
        (a.title || "").toLowerCase().includes(q) ||
        (a.author || "").toLowerCase().includes(q) ||
        (a.category || "").toLowerCase().includes(q) ||
        (a.excerpt || "").toLowerCase().includes(q)
      );
    });
  }

  function openLightbox(src) {
    const overlay = document.createElement("div");
    overlay.className = "photo-lightbox";
    overlay.innerHTML =
      '<img src="' +
      src +
      '" alt="Aperçu" /><button type="button" class="photo-lightbox-close" aria-label="Fermer">×</button>';
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay || e.target.classList.contains("photo-lightbox-close")) {
        overlay.remove();
      }
    });
    document.body.appendChild(overlay);
  }

  function renderSellers() {
    const list = document.getElementById("sellers-list");
    const allCount = document.getElementById("seller-count-all");
    if (!list || !window.DCS) return;
    const sellers = getSellers();
    if (allCount) allCount.textContent = String((DCS.marketplace || []).length);
    const allChip = document.querySelector('.mkt-filter-chip[data-seller="all"]');
    if (allChip) allChip.classList.toggle("active", marketFilter.seller === "all");
    list.innerHTML =
      sellers
        .map(function (s) {
          const active = s.name === marketFilter.seller;
          return (
            '<button type="button" class="mkt-filter-chip' +
            (active ? " active" : "") +
            '" data-seller="' +
            escapeHtml(s.name) +
            '">' +
            escapeHtml(s.name) +
            " <span>" +
            s.count +
            "</span></button>"
          );
        })
        .join("") || "";

    document.querySelectorAll(".mkt-filter-chip[data-seller]").forEach(function (btn) {
      const name = btn.getAttribute("data-seller") || "all";
      btn.classList.toggle("active", name === marketFilter.seller);
      btn.onclick = function () {
        marketFilter.seller = name;
        renderSellers();
        renderMarketplace();
      };
    });
  }

  function renderMarketplace() {
    const el = document.getElementById("marketplace-list");
    const hint = document.getElementById("catalog-hint");
    if (!el || !window.DCS) return;
    const items = filteredArticles();
    if (hint) {
      hint.textContent =
        marketFilter.seller === "all"
          ? items.length + " article(s) · paiement en PI COIN"
          : "Boutique « " + marketFilter.seller + " » · " + items.length + " article(s)";
    }
    if (!items.length) {
      el.innerHTML =
        '<div class="mkt-empty"><p class="panel-note">Aucun article trouvé pour ce filtre.</p></div>';
      return;
    }
    el.innerHTML = items
      .map(function (a) {
        const photos = a.photos || [];
        const owned = isPurchased(a.id);
        const coverSrc = safeUrl(photos[0]);
        const photoCount = photos.filter(function (p) {
          return !!safeUrl(p);
        }).length;
        const excerpt = String(a.excerpt || "").trim();
        const short =
          excerpt.length > 110 ? excerpt.slice(0, 107).trim() + "…" : excerpt;
        const sellerProf =
          (a.sellerId && DCS.sellerProfiles && DCS.sellerProfiles[a.sellerId]) || null;
        const shopFlag = countryFlagHtml(resolveSellerCountry(a.sellerId, a));
        return (
          '<article class="mkt-card' +
          (owned ? " is-owned" : "") +
          '">' +
          '<button type="button" class="mkt-card-media" data-visit="' +
          escapeHtml(a.id) +
          '" aria-label="Voir ' +
          escapeHtml(a.title) +
          '">' +
          (coverSrc
            ? '<img src="' + escapeHtml(coverSrc) + '" alt="" loading="lazy" />'
            : '<div class="mkt-card-placeholder">π</div>') +
          (photoCount > 1
            ? '<span class="mkt-card-photos">' + photoCount + " photos</span>"
            : "") +
          (owned ? '<span class="mkt-card-owned">Acheté</span>' : "") +
          "</button>" +
          '<div class="mkt-card-body">' +
          '<div class="mkt-card-top">' +
          '<span class="ref-badge">' +
          escapeHtml(a.category || "Divers") +
          "</span>" +
          '<button type="button" class="mkt-card-shop" data-open-seller="' +
          escapeHtml(a.sellerId || "") +
          '" data-open-shop="' +
          escapeHtml(a.author || "") +
          '">' +
          shopFlag +
          " " +
          escapeHtml(a.author || "Vendeur") +
          "</button>" +
          "</div>" +
          "<h4>" +
          escapeHtml(a.title) +
          "</h4>" +
          (short ? '<p class="mkt-card-excerpt">' + escapeHtml(short) + "</p>" : "") +
          '<div class="mkt-card-footer">' +
          '<div class="mkt-card-price"><span class="price-pi">' +
          escapeHtml(String(a.pricePi)) +
          " π</span><small>PI COIN</small></div>" +
          '<div class="mkt-card-actions">' +
          '<button type="button" class="btn btn-outline" data-visit="' +
          escapeHtml(a.id) +
          '">Détails</button>' +
          (owned
            ? '<button type="button" class="btn btn-outline" disabled>Acheté</button>'
            : '<button type="button" class="btn btn-outline" data-add-cart="' +
              escapeHtml(a.id) +
              '">' +
              (isInCart(a.id) ? "Dans le panier" : "Panier") +
              "</button>" +
              '<button type="button" class="btn btn-gold" data-buy="' +
              escapeHtml(a.id) +
              '">Acheter</button>') +
          "</div></div>" +
          '<div class="mkt-card-links">' +
          '<button type="button" data-message="' +
          escapeHtml(a.id) +
          '">Message / RDV</button>' +
          '<button type="button" class="is-muted" data-report="' +
          escapeHtml(a.id) +
          '">Signaler</button>' +
          "</div></div></article>"
        );
      })
      .join("");

    el.querySelectorAll("[data-visit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        openArticle(btn.getAttribute("data-visit"));
      });
    });
    el.querySelectorAll("[data-buy]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        buyArticle(btn.getAttribute("data-buy"));
      });
    });
    el.querySelectorAll("[data-add-cart]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        addToCart(btn.getAttribute("data-add-cart"));
        renderMarketplace();
      });
    });
    el.querySelectorAll("[data-message]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const article = findArticle(btn.getAttribute("data-message"));
        if (article) openComposeMessage(article);
      });
    });
    el.querySelectorAll("[data-report]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const article = findArticle(btn.getAttribute("data-report"));
        if (article) openReportSeller(article.author, article.id);
      });
    });
    el.querySelectorAll("[data-open-seller]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        openSellerProfile(
          btn.getAttribute("data-open-seller") || "",
          btn.getAttribute("data-open-shop") || ""
        );
      });
    });
  }

  function renderBuyerOrders() {
    const body = document.getElementById("buyer-orders-body");
    const countEl = document.getElementById("buyer-stat-count");
    const piEl = document.getElementById("buyer-stat-pi");
    if (!body) return;
    const list = DCS.purchases || [];
    const totalPi = list.reduce((sum, p) => sum + (Number(p.pricePi) || 0), 0);
    if (countEl) countEl.textContent = String(list.length);
    if (piEl) piEl.textContent = totalPi.toLocaleString("fr-FR") + " π";
    if (!list.length) {
      body.innerHTML =
        '<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:1.25rem">Aucun achat pour le moment. Parcourez le catalogue.</td></tr>';
      return;
    }
    body.innerHTML = list
      .map(
        (p) =>
          "<tr>" +
          "<td>" +
          (p.title || "Article") +
          "</td>" +
          "<td>" +
          (p.author || "—") +
          "</td>" +
          "<td>" +
          (p.pricePi || 0) +
          " π</td>" +
          '<td><span class="tx-status is-confirmed"><span class="status-dot on"></span>Confirmé</span></td>' +
          "<td>" +
          (p.date || "—") +
          "</td>" +
          "<td>" +
          (p.articleId
            ? '<button type="button" class="btn btn-outline" data-visit-order="' +
              p.articleId +
              '" style="padding:0.35rem 0.65rem;font-size:0.75rem">Ouvrir</button>' +
              (p.sellerId
                ? ' <button type="button" class="btn btn-outline" data-message-order="' +
                  p.articleId +
                  '" style="padding:0.35rem 0.65rem;font-size:0.75rem">RDV</button>'
                : "")
            : "—") +
          "</td>" +
          "</tr>"
      )
      .join("");
    body.querySelectorAll("[data-visit-order]").forEach((btn) => {
      btn.addEventListener("click", () => openArticle(btn.getAttribute("data-visit-order")));
    });
    body.querySelectorAll("[data-message-order]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const article = findArticle(btn.getAttribute("data-message-order"));
        if (article) openComposeMessage(article);
      });
    });
  }

  function renderSellerDashboard() {
    const box = document.getElementById("my-pubs");
    const countEl = document.getElementById("seller-stat-listings");
    const nameEl = document.getElementById("seller-stat-name");
    const sellerInput = document.getElementById("seller-name");
    if (!window.DCS) return;
    const uid = DCS.user && DCS.user.id;
    const mine = (DCS.marketplace || []).filter(
      (a) => (uid && a.sellerId === uid) || false
    );
    const shopName =
      (sellerInput && sellerInput.value.trim()) ||
      (mine[0] && mine[0].author) ||
      (DCS.user && (DCS.user.displayName || DCS.user.piUsername || DCS.user.username)) ||
      "—";
    if (countEl) countEl.textContent = String(mine.length);
    if (nameEl) nameEl.textContent = shopName;
    if (sellerInput && !sellerInput.value && shopName && shopName !== "—") {
      sellerInput.value = shopName;
    }
    if (!box) return;
    if (!mine.length) {
      box.innerHTML =
        '<p class="panel-note">Aucun article publié. Utilisez le formulaire pour mettre en vente.</p>';
      return;
    }
    box.className = "mkt-product-grid mkt-product-grid-compact";
    box.innerHTML = mine
      .map(function (a) {
        const thumb = a.photos && a.photos[0] ? safeUrl(a.photos[0]) : "";
        return (
          '<article class="mkt-card mkt-card-mini">' +
          '<div class="mkt-card-media" style="pointer-events:none">' +
          (thumb
            ? '<img src="' + escapeHtml(thumb) + '" alt="" loading="lazy" />'
            : '<div class="mkt-card-placeholder">π</div>') +
          '<span class="mkt-card-owned soft">Actif</span>' +
          "</div>" +
          '<div class="mkt-card-body">' +
          '<span class="ref-badge">' +
          escapeHtml(a.category || "Divers") +
          "</span>" +
          "<h4>" +
          escapeHtml(a.title) +
          "</h4>" +
          '<div class="mkt-card-footer">' +
          '<span class="price-pi">' +
          escapeHtml(String(a.pricePi)) +
          " π</span>" +
          '<button type="button" class="btn btn-outline" data-visit-mine="' +
          escapeHtml(a.id) +
          '">Voir</button>' +
          "</div></div></article>"
        );
      })
      .join("");
    box.querySelectorAll("[data-visit-mine]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        openArticle(btn.getAttribute("data-visit-mine"));
      });
    });
  }

  let sellerReceiptFilter = "all";

  function receiptIsOpen(row) {
    return String((row && row.status) || "paid") !== "resolved";
  }

  function renderSellerReceipts() {
    const body = document.getElementById("seller-receipts-body");
    const status = document.getElementById("seller-receipts-status");
    if (!body) return;
    if (!(DCS.user && DCS.user.id)) {
      body.innerHTML =
        '<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:1.25rem">Connectez-vous avec Pi pour voir vos reçus.</td></tr>';
      if (status) status.textContent = "";
      return;
    }
    const queryEl = document.getElementById("seller-receipt-search");
    const query = String((queryEl && queryEl.value) || "")
      .trim()
      .toLowerCase();
    const list = (DCS.sellerReceipts || []).filter(function (row) {
      if (sellerReceiptFilter === "open" && !receiptIsOpen(row)) return false;
      if (sellerReceiptFilter === "resolved" && receiptIsOpen(row)) return false;
      if (!query) return true;
      const hay = [row.title, row.buyerName, row.pricePi, row.date, row.status, row.id]
        .join(" ")
        .toLowerCase();
      return hay.indexOf(query) !== -1;
    });
    if (status && !status.dataset.lock) {
      const openCount = (DCS.sellerReceipts || []).filter(receiptIsOpen).length;
      status.textContent =
        (DCS.sellerReceipts || []).length +
        " reçu(s) · " +
        openCount +
        " commande(s) à traiter";
    }
    if (!list.length) {
      body.innerHTML =
        '<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:1.25rem">Aucun reçu pour cette recherche.</td></tr>';
      return;
    }
    body.innerHTML = list
      .map(function (row) {
        const open = receiptIsOpen(row);
        return (
          "<tr>" +
          "<td>" +
          escapeHtml(row.date || "—") +
          "</td>" +
          "<td>" +
          escapeHtml(row.title || "Article") +
          "</td>" +
          "<td>" +
          escapeHtml(row.buyerName || "Acheteur") +
          "</td>" +
          "<td>" +
          escapeHtml(String(row.pricePi || 0)) +
          " π</td>" +
          "<td>" +
          (open ? "À traiter" : "Résolu") +
          "</td>" +
          "<td>" +
          (open
            ? '<button type="button" class="btn btn-gold" data-resolve-order="' +
              escapeHtml(row.id) +
              '" style="padding:0.35rem 0.65rem;font-size:0.75rem">Marquer résolu</button>'
            : escapeHtml(row.resolvedDate || "Résolu")) +
          (row.listingId
            ? ' <button type="button" class="btn btn-outline" data-receipt-article="' +
              escapeHtml(row.listingId) +
              '" style="padding:0.35rem 0.65rem;font-size:0.75rem">Article</button>'
            : "") +
          "</td>" +
          "</tr>"
        );
      })
      .join("");
    body.querySelectorAll("[data-resolve-order]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        resolveSellerReceipt(btn.getAttribute("data-resolve-order"));
      });
    });
    body.querySelectorAll("[data-receipt-article]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        openArticle(btn.getAttribute("data-receipt-article"));
      });
    });
  }

  async function loadAndRenderSellerReceipts() {
    const status = document.getElementById("seller-receipts-status");
    if (!document.getElementById("seller-receipts-body")) return;
    if (!(DCS.user && DCS.user.id)) {
      DCS.sellerReceipts = [];
      renderSellerReceipts();
      return;
    }
    if (status) {
      status.dataset.lock = "1";
      status.textContent = "Chargement des reçus…";
    }
    let res = { ok: false, error: "Reçus indisponibles." };
    try {
      if (DCS.backend && typeof DCS.backend.loadSellerReceipts === "function") {
        res = await DCS.backend.loadSellerReceipts();
      }
    } catch (eLoad) {
      res = { ok: false, error: (eLoad && eLoad.message) || "Reçus indisponibles." };
    }
    if (status) delete status.dataset.lock;
    if (!res || !res.ok) {
      DCS.sellerReceipts = [];
      if (status) {
        status.textContent =
          (res && res.error) ||
          "Les reçus vendeur ne sont pas encore disponibles.";
      }
      renderSellerReceipts();
      return;
    }
    renderSellerReceipts();
  }

  async function resolveSellerReceipt(purchaseId) {
    if (!purchaseId) return;
    const row = (DCS.sellerReceipts || []).find(function (item) {
      return String(item.id) === String(purchaseId);
    });
    const note = prompt(
      "Marquer cette commande comme résolue ?\n" +
        ((row && row.title) || "Article") +
        "\nNote (optionnelle) :",
      (row && row.resolveNote) || ""
    );
    if (note == null) return;
    const status = document.getElementById("seller-receipts-status");
    if (status) {
      status.dataset.lock = "1";
      status.textContent = "Résolution en cours…";
    }
    let res = { ok: false, error: "Résolution impossible." };
    try {
      res = await DCS.backend.resolveSellerOrder(purchaseId, note);
    } catch (eRes) {
      res = { ok: false, error: (eRes && eRes.message) || "Résolution impossible." };
    }
    if (status) delete status.dataset.lock;
    if (!res || !res.ok) {
      if (status) status.textContent = (res && res.error) || "Résolution impossible.";
      return;
    }
    await loadAndRenderSellerReceipts();
  }

  function setupSellerReceipts() {
    const search = document.getElementById("seller-receipt-search");
    if (search && search.dataset.bound !== "1") {
      search.dataset.bound = "1";
      search.addEventListener("input", function () {
        renderSellerReceipts();
      });
    }
    document.querySelectorAll("[data-receipt-filter]").forEach(function (btn) {
      if (btn.dataset.bound === "1") return;
      btn.dataset.bound = "1";
      btn.addEventListener("click", function () {
        sellerReceiptFilter = btn.getAttribute("data-receipt-filter") || "all";
        document.querySelectorAll("[data-receipt-filter]").forEach(function (other) {
          other.classList.toggle("active", other === btn);
        });
        renderSellerReceipts();
      });
    });
  }

  function openArticle(id) {
    const article = findArticle(id);
    const modal = document.getElementById("article-modal");
    if (!article || !modal) return;
    activeArticleId = article.id;
    document.getElementById("modal-title").textContent = article.title;
    document.getElementById("modal-author").textContent = article.author;
    document.getElementById("modal-category").textContent = article.category;
    document.getElementById("modal-price").textContent = article.pricePi + " π";
    document.getElementById("modal-excerpt").textContent = article.excerpt || "";
    const owned = isPurchased(article.id);
    document.getElementById("modal-body").textContent =
      article.content || article.excerpt || "Contenu disponible après achat.";
    const buyBtn = document.getElementById("modal-buy");
    if (buyBtn) {
      buyBtn.disabled = owned;
      buyBtn.textContent = owned ? "Déjà acheté" : "Acheter en PI COIN";
    }
    const addCartBtn = document.getElementById("modal-add-cart");
    if (addCartBtn) {
      const isOwnListing = DCS.user && DCS.user.id && article.sellerId === DCS.user.id;
      const inCart = isInCart(article.id);
      addCartBtn.disabled = owned || !!isOwnListing;
      addCartBtn.textContent = owned
        ? "Déjà acheté"
        : isOwnListing
          ? "Votre article"
          : inCart
            ? "Dans le panier"
            : "Ajouter au panier";
    }
    const msgBtn = document.getElementById("modal-message");
    if (msgBtn) {
      const isOwn = DCS.user && DCS.user.id && article.sellerId === DCS.user.id;
      msgBtn.disabled = !article.sellerId || !!isOwn;
      msgBtn.textContent = isOwn ? "Vos messages" : "Message / RDV";
    }
    const gallery = document.getElementById("modal-gallery");
    const photos = article.photos || [];
    gallery.innerHTML = photos.length
      ? photos
          .map(
            (src) =>
              '<button type="button" class="article-photo" data-full="' +
              src +
              '"><img src="' +
              src +
              '" alt="" /></button>'
          )
          .join("")
      : '<div class="market-cover placeholder large">PI</div>';
    gallery.querySelectorAll(".article-photo").forEach((btn) => {
      btn.addEventListener("click", () => openLightbox(btn.getAttribute("data-full")));
    });
    modal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeArticleModal() {
    const modal = document.getElementById("article-modal");
    if (modal) modal.hidden = true;
    document.body.style.overflow = "";
    activeArticleId = null;
  }

  async function buyArticle(id) {
    const article = findArticle(id);
    if (!article) return;
    if (isPurchased(article.id)) {
      alert("Vous avez déjà acheté cet article.");
      openArticle(article.id);
      return;
    }
    const ok = confirm(
      "Acheter « " +
        article.title +
        " » ?\n\n" +
        purchaseConfirmText(article.author || "Vendeur", article.pricePi) +
        "\n\nPaiement exclusivement en PI COIN (" +
        fmt.piUsd() +
        ")."
    );
    if (!ok) return;
    if (!article.id || typeof article.id === "number") {
      alert(
        "Cet article n’est pas encore synchronisé avec la base. Rechargez après publication."
      );
      return;
    }
    const res = await DCS.backend.buyListing(article.id);
    if (!res.ok) {
      alert(res.error || "Achat impossible.");
      return;
    }
    pushTxNotice(
      "Achat Marketplace",
      article.title + " · " + article.pricePi + " PI",
      "market"
    );
    if (isInCart(article.id)) {
      DCS.cart = (DCS.cart || []).filter(function (item) {
        return String(item.id) !== String(article.id);
      });
      saveCart();
    }
    alert(
      "Achat confirmé.\nVous avez payé " +
        article.pricePi +
        " PI COIN à " +
        article.author +
        ".\nRetrouvez l’article dans « Mes achats »."
    );
    closeArticleModal();
    renderMarketplace();
    renderBuyerOrders();
    renderCart();
  }

  function sellerOnboardKey() {
    const id = DCS.user && DCS.user.id;
    return id ? "dcs_seller_onboarded_" + id : "";
  }

  function getSellerShopName() {
    try {
      const key = sellerOnboardKey();
      if (key) {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.shop) return String(parsed.shop);
        }
      }
    } catch (e) {}
    return (
      (DCS.user && (DCS.user.displayName || DCS.user.piUsername || DCS.user.username)) ||
      ""
    );
  }

  function isSellerOnboarded() {
    const u = DCS.user || {};
    if (!(u.id && u.loggedIn)) return false;
    const first = String(u.firstName || "").trim();
    const last = String(u.lastName || "").trim();
    const country = String(u.country || "").trim();
    const city = String(u.city || "").trim();
    const phone = String(u.phone || "").replace(/\s+/g, "");
    const address = String(u.address || "").trim();
    const shop = getSellerShopName().trim();
    if (!first || !last || !country || !city || !address || !shop) return false;
    if (phone.length < 8) return false;
    try {
      const key = sellerOnboardKey();
      if (key && localStorage.getItem(key)) return true;
    } catch (e) {}
    /* Profil déjà complet (ex. rempli ailleurs) → considérer inscrit */
    return !!(first && last && country && city && phone.length >= 8 && address);
  }

  function fillSellerOnboardForm() {
    const u = DCS.user || {};
    const set = function (id, val) {
      const el = document.getElementById(id);
      if (el) el.value = val || "";
    };
    set("sv-firstname", u.firstName);
    set("sv-lastname", u.lastName);
    set("sv-country", u.country);
    set("sv-city", u.city);
    set("sv-phone", u.phone);
    set("sv-address", u.address);
    set("sv-bio", u.bio);
    set("sv-shop", getSellerShopName());
    const status = document.getElementById("seller-onboard-status");
    if (status) {
      status.textContent = isSellerOnboarded()
        ? "Profil vendeur complet. Vous pouvez publier des articles."
        : "Tous les champs marqués * sont obligatoires.";
    }
  }

  function updateSellerSpaceUI(forceEdit) {
    const onboard = document.getElementById("seller-onboard-panel");
    const publish = document.getElementById("seller-publish-wrap");
    if (!onboard || !publish) return;
    const ready = !forceEdit && isSellerOnboarded();
    onboard.hidden = !!ready;
    publish.hidden = !ready;
    publish.style.display = ready ? "" : "none";
    fillSellerOnboardForm();
    if (ready) {
      const shopInput = document.getElementById("seller-name");
      const shop = getSellerShopName();
      if (shopInput && shop) shopInput.value = shop;
    }
  }

  function setupSellerOnboardForm() {
    const form = document.getElementById("seller-onboard-form");
    if (!form || form.dataset.bound === "1") return;
    form.dataset.bound = "1";
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!(DCS.user && DCS.user.id)) {
        alert("Connectez-vous avec Pi pour vous inscrire comme vendeur.");
        return;
      }
      const firstName = (document.getElementById("sv-firstname") || {}).value.trim();
      const lastName = (document.getElementById("sv-lastname") || {}).value.trim();
      const shop = (document.getElementById("sv-shop") || {}).value.trim();
      const country = (document.getElementById("sv-country") || {}).value.trim();
      const city = (document.getElementById("sv-city") || {}).value.trim();
      const phone = (document.getElementById("sv-phone") || {}).value.trim();
      const address = (document.getElementById("sv-address") || {}).value.trim();
      const bio = ((document.getElementById("sv-bio") || {}).value || "").trim();
      if (!firstName || !lastName || !shop || !country || !city || !phone || !address) {
        alert("Remplissez tous les champs obligatoires de l’inscription vendeur.");
        return;
      }
      if (phone.replace(/\s+/g, "").length < 8) {
        alert("Indiquez un numéro de téléphone valide (indicatif inclus).");
        return;
      }
      const btn = form.querySelector('button[type="submit"]');
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Enregistrement…";
      }
      const status = document.getElementById("seller-onboard-status");
      if (status) status.textContent = "Enregistrement en cours…";

      DCS.user.firstName = firstName;
      DCS.user.lastName = lastName;
      DCS.user.displayName = shop;
      DCS.user.country = country;
      DCS.user.city = city;
      DCS.user.phone = phone;
      DCS.user.address = address;
      if (bio) DCS.user.bio = bio;
      if (typeof DCS.buildShareLinks === "function") DCS.buildShareLinks();

      /* Débloquer l’étape 2 immédiatement (local) — sync serveur en fond */
      try {
        localStorage.setItem(
          sellerOnboardKey(),
          JSON.stringify({
            shop: shop,
            at: Date.now(),
            firstName: firstName,
            lastName: lastName,
            country: country,
            city: city
          })
        );
      } catch (eLs) {}
      const shopInput = document.getElementById("seller-name");
      if (shopInput) shopInput.value = shop;
      updateSellerSpaceUI(false);
      renderSellerDashboard();
      const publishNote = document.getElementById("seller-publish-ready-note");
      if (publishNote) {
        publishNote.textContent =
          "Inscription vendeur enregistrée. Vous pouvez publier vos articles.";
        publishNote.hidden = false;
      }

      const unlockBtn = function () {
        if (btn) {
          btn.disabled = false;
          btn.textContent = "Enregistrer et continuer";
        }
      };

      Promise.resolve()
        .then(function () {
          return DCS.backend.persistProfile();
        })
        .then(function (res) {
          unlockBtn();
          if (!res || !res.ok) {
            if (publishNote) {
              publishNote.textContent =
                "Inscription locale OK. Sync profil : " +
                ((res && res.error) || "réessayez plus tard depuis Profil.");
            }
            return;
          }
          if (publishNote) {
            publishNote.textContent =
              "Inscription vendeur synchronisée. Publiez vos articles ci-dessous.";
          }
        })
        .catch(function () {
          unlockBtn();
          if (publishNote) {
            publishNote.textContent =
              "Inscription locale OK. Sync profil différée — vous pouvez déjà publier.";
          }
        });
    });
    const editBtn = document.getElementById("seller-edit-onboard");
    if (editBtn && editBtn.dataset.bound !== "1") {
      editBtn.dataset.bound = "1";
      editBtn.addEventListener("click", function () {
        updateSellerSpaceUI(true);
        const panel = document.getElementById("seller-onboard-panel");
        if (panel && panel.scrollIntoView) panel.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }

  function setupMarketplaceForm() {
    const form = document.getElementById("seller-form");
    if (!form) return;
    setupSellerOnboardForm();
    updateSellerSpaceUI(false);

    const photoInput = document.getElementById("article-photos");
    const preview = document.getElementById("photo-preview");
    let pendingPhotos = [];

    function renderPreview() {
      if (!preview) return;
      if (!pendingPhotos.length) {
        preview.innerHTML = "";
        return;
      }
      preview.innerHTML = pendingPhotos
        .map(
          (p, i) =>
            '<div class="photo-preview-item">' +
            '<img src="' +
            p.url +
            '" alt="Aperçu ' +
            (i + 1) +
            '" />' +
            '<button type="button" class="photo-remove" data-i="' +
            i +
            '" aria-label="Retirer">×</button>' +
            "</div>"
        )
        .join("");
      preview.querySelectorAll(".photo-remove").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = parseInt(btn.getAttribute("data-i"), 10);
          pendingPhotos.splice(i, 1);
          renderPreview();
        });
      });
    }

    if (photoInput) {
      photoInput.addEventListener("change", () => {
        const files = Array.from(photoInput.files || []);
        const room = Math.max(0, 5 - pendingPhotos.length);
        if (!room) {
          alert("Maximum 5 photos par article.");
          photoInput.value = "";
          return;
        }
        const toAdd = files.slice(0, room);
        if (files.length > room) alert("Seules " + room + " photo(s) ont été ajoutées (max. 5).");
        toAdd.forEach((file) => {
          if (!file.type.startsWith("image/")) return;
          pendingPhotos.push({ file, url: URL.createObjectURL(file), name: file.name });
        });
        photoInput.value = "";
        renderPreview();
      });
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!isSellerOnboarded()) {
        alert("Complétez d’abord le formulaire d’inscription vendeur (étape 1).");
        updateSellerSpaceUI(true);
        return;
      }
      if (!(DCS.user && DCS.user.id)) {
        alert("Connectez-vous avec Pi pour publier.");
        return;
      }
      const name = document.getElementById("seller-name").value.trim() || getSellerShopName();
      const title = document.getElementById("article-title").value.trim();
      const price = parseFloat(document.getElementById("article-price").value) || 1;
      const excerpt = document.getElementById("article-excerpt").value.trim();
      const content = (document.getElementById("article-content") || {}).value || excerpt;
      const category = document.getElementById("article-category").value;
      if (!name || !title || !excerpt) {
        alert("Veuillez remplir tous les champs obligatoires.");
        return;
      }
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Publication…";
      }
      try {
        const res = await DCS.withTimeout(
          (async function () {
            const uploads = await Promise.all(
              pendingPhotos.map(function (item) {
                if (item.file && DCS.backend.uploadMarketplacePhoto) {
                  return DCS.backend.uploadMarketplacePhoto(item.file).then(function (up) {
                    if (up && up.ok && up.url) return up.url;
                    return item.url || "";
                  });
                }
                return Promise.resolve(item.url || "");
              })
            );
            const photoUrls = uploads.filter(Boolean);
            return DCS.backend.createListing({
              sellerName: name,
              title: title,
              pricePi: price,
              category: category,
              excerpt: excerpt,
              content: content.trim(),
              photos: photoUrls,
              sellerCountry: (DCS.user && DCS.user.country) || "",
              sellerCity: (DCS.user && DCS.user.city) || ""
            });
          })(),
          DCS.ACTION_TIMEOUT_MS || 5000,
          "Publication trop longue (5 s). Réessayez avec moins de photos."
        );
        if (!res || !res.ok) {
          alert((res && res.error) || "Publication impossible. Réessayez plus tard.");
          return;
        }
        pendingPhotos = [];
        renderPreview();
        await DCS.backend.loadListings();
        marketFilter.seller = "all";
        renderSellers();
        renderMarketplace();
        renderSellerDashboard();
        form.reset();
        if (document.getElementById("seller-name")) {
          document.getElementById("seller-name").value = name;
        }
        alert("Article publié. Il apparaît dans le catalogue et dans vos publications.");
        openMarketView("sell");
      } catch (errPub) {
        alert((errPub && errPub.message) || "Publication trop longue (5 s). Réessayez.");
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Publier l'article";
        }
      }
    });
  }

  function openMarketView(view) {
    const tabs = document.getElementById("market-tabs");
    if (!tabs) return;
    let target = "buy";
    if (view === "sell" || view === "vendeur") target = "sell";
    else if (view === "orders" || view === "achats") target = "orders";
    else if (view === "cart" || view === "panier") target = "cart";
    else if (view === "messages" || view === "message" || view === "msg") target = "messages";
    tabs.querySelectorAll("button").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-view") === target);
    });
    document.querySelectorAll("[data-view-panel]").forEach((panel) => {
      panel.hidden = panel.getAttribute("data-view-panel") !== target;
    });
    document.querySelectorAll(".market-role-btn").forEach((btn) => {
      const v = btn.getAttribute("data-open-view");
      btn.classList.toggle("active", (target === "sell" ? "sell" : "buy") === v);
    });
    const searchWrap = document.getElementById("buyer-search-wrap");
    if (searchWrap) searchWrap.style.display = target === "buy" ? "" : "none";
    if (target === "orders") renderBuyerOrders();
    if (target === "cart") renderCart();
    if (target === "sell") {
      updateSellerSpaceUI(false);
      renderSellerDashboard();
      setupSellerReceipts();
      loadAndRenderSellerReceipts();
    }
    if (target === "messages") {
      /* Toujours la liste d’abord ; le chat s’ouvre seulement après clic (openMarketThread) */
      if (!window.__dcsOpenMsgThread) {
        activeChat = { peerId: null, listingId: null, peerLabel: "", listingTitle: "" };
        setMessengerView(false);
      }
      window.__dcsOpenMsgThread = false;
      refreshMarketplaceMessages().then(function () {
        renderMarketConversations();
        renderMarketThread();
        updateMessagesBadge();
      });
    }
    try {
      const hash =
        target === "sell"
          ? "#espace-vendeur"
          : target === "orders"
            ? "#mes-achats"
            : target === "cart"
              ? "#panier"
              : target === "messages"
                ? "#messages"
                : "#catalogue";
      history.replaceState(null, "", hash);
    } catch (e) {}
  }

  function setupMarketplaceViews() {
    const tabs = document.getElementById("market-tabs");
    if (!tabs) return;

    loadCart();

    tabs.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => openMarketView(btn.getAttribute("data-view")));
    });

    document.querySelectorAll("[data-open-view]").forEach((btn) => {
      btn.addEventListener("click", () => openMarketView(btn.getAttribute("data-open-view")));
    });

    const clearBtn = document.getElementById("cart-clear-btn");
    const checkoutBtn = document.getElementById("cart-checkout-btn");
    if (clearBtn) clearBtn.addEventListener("click", clearCart);
    if (checkoutBtn) checkoutBtn.addEventListener("click", checkoutCart);

    const hash = (location.hash || "").toLowerCase();
    if (hash.includes("vendeur") || hash.includes("sell") || hash.includes("vendre")) {
      openMarketView("sell");
    } else if (hash.includes("panier") || hash.includes("cart")) {
      openMarketView("cart");
    } else if (hash.includes("achat") || hash.includes("order")) {
      openMarketView("orders");
    } else if (hash.includes("message")) {
      openMarketView("messages");
    } else {
      openMarketView("buy");
    }

    const search = document.getElementById("buyer-search");
    if (search) {
      search.addEventListener("input", () => {
        marketFilter.query = search.value;
        if (marketFilter.catalogMode === "merchants") renderMerchantsP2P();
        else renderMarketplace();
      });
    }

    const modal = document.getElementById("article-modal");
    const closeBtn = document.getElementById("article-modal-close");
    const backBtn = document.getElementById("modal-back");
    const buyBtn = document.getElementById("modal-buy");
    const addCartBtn = document.getElementById("modal-add-cart");
    const reportBtn = document.getElementById("modal-report");
    const messageBtn = document.getElementById("modal-message");
    if (closeBtn) closeBtn.addEventListener("click", closeArticleModal);
    if (backBtn) backBtn.addEventListener("click", closeArticleModal);
    if (buyBtn) {
      buyBtn.addEventListener("click", () => {
        if (activeArticleId != null) buyArticle(activeArticleId);
      });
    }
    if (addCartBtn) {
      addCartBtn.addEventListener("click", () => {
        if (activeArticleId == null) return;
        if (isInCart(activeArticleId)) {
          closeArticleModal();
          openMarketView("cart");
          return;
        }
        addToCart(activeArticleId);
        openArticle(activeArticleId);
        renderMarketplace();
      });
    }
    if (messageBtn) {
      messageBtn.addEventListener("click", () => {
        if (activeArticleId == null) return;
        const article = findArticle(activeArticleId);
        if (!article) return;
        if (DCS.user && DCS.user.id && article.sellerId === DCS.user.id) {
          openMarketView("messages");
          closeArticleModal();
          return;
        }
        openComposeMessage(article);
      });
    }
    if (reportBtn) {
      reportBtn.addEventListener("click", () => {
        if (activeArticleId == null) return;
        const article = findArticle(activeArticleId);
        if (article) openReportSeller(article.author, article.id);
      });
    }
    if (modal) {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeArticleModal();
      });
    }
    setupReportSeller();
    setupMarketplaceMessaging();
    renderBuyerOrders();
    renderSellerDashboard();
    renderCart();
  }

  function openReportSeller(sellerName, articleId) {
    const modal = document.getElementById("report-modal");
    if (!modal || !sellerName) return;
    const nameEl = document.getElementById("report-seller-name");
    const sellerInput = document.getElementById("report-seller");
    const articleInput = document.getElementById("report-article-id");
    if (nameEl) nameEl.textContent = sellerName;
    if (sellerInput) sellerInput.value = sellerName;
    if (articleInput) articleInput.value = articleId != null ? String(articleId) : "";
    const form = document.getElementById("report-seller-form");
    if (form) form.reset();
    if (sellerInput) sellerInput.value = sellerName;
    if (articleInput) articleInput.value = articleId != null ? String(articleId) : "";
    modal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeReportModal() {
    const modal = document.getElementById("report-modal");
    if (modal) modal.hidden = true;
    if (document.getElementById("article-modal") && !document.getElementById("article-modal").hidden) {
      /* keep body locked if article modal still open */
    } else {
      document.body.style.overflow = "";
    }
  }

  function setupReportSeller() {
    const form = document.getElementById("report-seller-form");
    if (!form) return;
    const closeBtn = document.getElementById("report-modal-close");
    const cancelBtn = document.getElementById("report-cancel");
    const modal = document.getElementById("report-modal");
    if (closeBtn) closeBtn.addEventListener("click", closeReportModal);
    if (cancelBtn) cancelBtn.addEventListener("click", closeReportModal);
    if (modal) {
      modal.addEventListener("click", (e) => {
        if (e.target === modal) closeReportModal();
      });
    }
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const seller = document.getElementById("report-seller").value;
      const reason = document.getElementById("report-reason").value;
      const details = document.getElementById("report-details").value.trim();
      const articleId = document.getElementById("report-article-id").value;
      if (!seller || !reason || !details) {
        alert("Complétez le motif et les détails.");
        return;
      }
      const reasonLabels = {
        fraude: "Fraude / arnaque",
        contenu: "Contenu trompeur ou illégal",
        prix: "Prix abusif / spam",
        harcelement: "Harcèlement",
        autre: "Autre"
      };
      const res = await DCS.backend.reportListing(
        articleId || null,
        reasonLabels[reason] || reason,
        details
      );
      if (!res.ok) {
        alert(res.error || "Signalement impossible. Réessayez plus tard.");
        return;
      }
      closeReportModal();
      alert("Signalement envoyé contre « " + seller + " ». L'équipe DCS examinera le dossier.");
    });
  }

  /** Icônes / illustrations du menu hamburger (modules) */
  function navModuleSvg(kind) {
    const stroke = 'fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"';
    const map = {
      home: `<svg viewBox="0 0 24 24" ${stroke}><path d="M4 11.5 12 5l8 6.5"/><path d="M7 10.5V19h10v-8.5"/></svg>`,
      /* Barres pleines : mieux visibles dans Pi Browser que des traits fins */
      markets: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3.5" y="12" width="4" height="8" rx="1"/><rect x="10" y="7" width="4" height="13" rx="1"/><rect x="16.5" y="4" width="4" height="16" rx="1"/></svg>`,
      wallet: `<svg viewBox="0 0 24 24" ${stroke}><rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18"/><circle cx="16" cy="14" r="1.25" fill="currentColor" stroke="none"/></svg>`,
      swap: `<svg viewBox="0 0 24 24" ${stroke}><path d="M7 7h11l-2.5-2.5M17 17H6l2.5 2.5"/><path d="M7 7v4M17 17v-4"/></svg>`,
      transfer: `<svg viewBox="0 0 24 24" ${stroke}><path d="M4 12h14"/><path d="M14 7l5 5-5 5"/></svg>`,
      market: `<svg viewBox="0 0 24 24" ${stroke}><path d="M4 9h16l-1.2 10.2a2 2 0 0 1-2 1.8H7.2a2 2 0 0 1-2-1.8L4 9z"/><path d="M8 9V7a4 4 0 0 1 8 0v2"/></svg>`,
      referral: `<svg viewBox="0 0 24 24" ${stroke}><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3.5 18.5c.8-3 2.8-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/></svg>`,
      profil: `<svg viewBox="0 0 24 24" ${stroke}><circle cx="12" cy="8" r="3.5"/><path d="M5 19.5c1.2-3.5 3.8-5 7-5s5.8 1.5 7 5"/></svg>`,
      academy: `<svg viewBox="0 0 24 24" ${stroke}><path d="M3 9.5 12 5l9 4.5-9 4.5L3 9.5z"/><path d="M6.5 12.2v4.3c0 .8 2.4 2.5 5.5 2.5s5.5-1.7 5.5-2.5v-4.3"/></svg>`,
      learning: `<svg viewBox="0 0 24 24" ${stroke}><path d="M5 5h10a2 2 0 0 1 2 2v12l-6-2.5L5 19V5z"/><path d="M17 7h2a2 2 0 0 1 2 2v10"/></svg>`,
      community: `<svg viewBox="0 0 24 24" ${stroke}><path d="M5 16.5V7.8A1.8 1.8 0 0 1 6.8 6h7.4A1.8 1.8 0 0 1 16 7.8v5.2A1.8 1.8 0 0 1 14.2 14.8H9l-4 3.2z"/></svg>`,
      contact: `<svg viewBox="0 0 24 24" ${stroke}><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg>`
    };
    return map[kind] || map.home;
  }

  function navKindFromHref(href, label) {
    const raw = String(href || "");
    const lab = String(label || "");
    if (/#markets/i.test(raw) || /march[eé]s|markets|mercados|أسواق/i.test(lab)) return "markets";
    const file = (raw.split("?")[0].split("#")[0].split("/").pop() || "index.html").toLowerCase();
    if (file === "index.html" || file === "" || file === "/") return "home";
    if (file.indexOf("wallet") === 0) return "wallet";
    if (file.indexOf("swap") === 0) return "swap";
    if (file.indexOf("transfer") === 0) return "transfer";
    if (file.indexOf("marketplace") === 0) return "market";
    if (file.indexOf("parrainage") === 0) return "referral";
    if (file.indexOf("profil") === 0) return "profil";
    if (file.indexOf("academy") === 0) return "academy";
    if (file.indexOf("learning") === 0) return "learning";
    if (file.indexOf("community") === 0) return "community";
    if (file.indexOf("contact") === 0) return "contact";
    return "home";
  }

  function decorateMainNavIllustrations() {
    const nav = document.getElementById("main-nav");
    if (!nav) return;
    nav.querySelectorAll("a").forEach(function (a) {
      const href = a.getAttribute("href") || "";
      const labelEl = a.querySelector(".nav-label");
      const label = (labelEl ? labelEl.textContent : a.textContent || "").trim() || "Menu";
      const kind = navKindFromHref(href, label);
      /* Toujours (re)appliquer l’icône — corrige Marchés si déjà décoré sans bonne clé */
      a.innerHTML =
        '<span class="nav-illust" aria-hidden="true">' +
        navModuleSvg(kind) +
        '</span><span class="nav-label">' +
        label.replace(/</g, "&lt;") +
        "</span>";
    });
    nav.dataset.illust = "1";
  }

  function setupNav() {
    decorateMainNavIllustrations();

    const path = location.pathname.split("/").pop() || "index.html";
    const hash = location.hash || "";
    document.querySelectorAll(".nav a").forEach((a) => {
      const href = a.getAttribute("href") || "";
      const labelEl = a.querySelector(".nav-label");
      const label = (labelEl ? labelEl.textContent : a.textContent || "").trim();
      a.classList.remove("active");
      if (path === "index.html" || path === "" || path === "/") {
        if (hash === "#markets" && href.includes("#markets")) a.classList.add("active");
        else if (!hash && (href === "index.html" || href === "./index.html") && label === "Accueil") {
          a.classList.add("active");
        }
      } else if (href === path || href.endsWith("/" + path)) {
        a.classList.add("active");
      }
    });
    const toggle = document.getElementById("menu-toggle");
    const nav = document.getElementById("main-nav");
    if (toggle && nav && toggle.dataset.bound !== "1") {
      toggle.dataset.bound = "1";
      toggle.addEventListener("click", () => nav.classList.toggle("open"));
    }

    updateAuthNav();

    /* Prefetch + feedback immédiat au clic (évite l'impression de latence) */
    const prefetched = new Set();
    function prefetch(url) {
      if (!url || prefetched.has(url) || url.startsWith("#") || url.startsWith("mailto:")) return;
      const clean = url.split("#")[0];
      if (!clean || prefetched.has(clean)) return;
      prefetched.add(clean);
      const link = document.createElement("link");
      link.rel = "prefetch";
      link.href = clean;
      document.head.appendChild(link);
    }
    document.querySelectorAll("a[href]").forEach((a) => {
      const href = a.getAttribute("href") || "";
      if (!href || href.startsWith("#") || href.startsWith("http") || href.startsWith("mailto:")) return;
      a.addEventListener("pointerenter", () => prefetch(href), { passive: true });
      a.addEventListener("touchstart", () => prefetch(href), { passive: true });
      a.addEventListener("click", () => {
        document.documentElement.classList.add("is-navigating");
        a.classList.add("is-pressed");
      });
    });
    document.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener(
        "pointerdown",
        () => {
          btn.classList.add("is-pressed");
        },
        { passive: true }
      );
      btn.addEventListener(
        "pointerup",
        () => {
          btn.classList.remove("is-pressed");
        },
        { passive: true }
      );
      btn.addEventListener(
        "pointerleave",
        () => {
          btn.classList.remove("is-pressed");
        },
        { passive: true }
      );
    });
  }

  function setupMarketSearch() {
    const input = document.getElementById("market-search");
    if (!input) return;
    input.addEventListener("input", () => renderMarkets(input.value));
    document.querySelectorAll(".tabs button").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tabs button").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const tab = btn.dataset.tab;
        if (tab === "pi") renderMarkets("pi");
        else if (tab === "cfa") renderMarkets("cfa");
        else if (tab === "gainers") {
          const backup = DCS.markets;
          DCS.markets = [...DCS.markets].sort((a, b) => b.change24h - a.change24h);
          renderMarkets("");
          DCS.markets = backup;
        } else renderMarkets("");
      });
    });
  }

  /* Prix live Binance (WebSocket temps réel) ; PI / XOF / XAF gérés DCS */
  const LIVE_BINANCE_MAP = {
    BTC: "BTCUSDT",
    ETH: "ETHUSDT",
    BNB: "BNBUSDT",
    SOL: "SOLUSDT",
    XRP: "XRPUSDT",
    XLM: "XLMUSDT",
    TRX: "TRXUSDT",
    USDT: "USDCUSDT"
  };
  const LIVE_PAIR_TO_SYM = {};
  Object.keys(LIVE_BINANCE_MAP).forEach((sym) => {
    LIVE_PAIR_TO_SYM[LIVE_BINANCE_MAP[sym]] = sym;
  });

  let marketsDirty = false;
  let marketsWs = null;
  let marketsWsRetry = null;
  let piWs = null;
  let piWsRetry = null;
  let piWsPing = null;

  function setMarketsLiveStatus(ok, detail) {
    const el = document.getElementById("markets-live-status");
    if (!el) return;
    el.textContent = ok ? "Live · " + (detail || "Binance") : detail || "Hors ligne · prix de secours";
    el.classList.toggle("is-live", !!ok);
    el.classList.toggle("is-offline", !ok);
  }

  function applyPiTicker(tick) {
    const price = Number(tick && tick.price);
    if (!(price > 0) || price > 1000) return false;
    DCS.PI_PRICE = price;
    if (tick.priceText) DCS.PI_PRICE_TEXT = String(tick.priceText);
    else DCS.PI_PRICE_TEXT = String(tick.price);
    DCS.PI_VENUE = tick.venue || DCS.PI_VENUE || "";
    const pi = DCS.markets && DCS.markets.find((x) => x.id === "pi" || x.symbol === "PI");
    if (pi) {
      pi.price = price;
      pi.change24h = Number(tick.change) || 0;
      pi.high = Number(tick.high) > 0 ? Number(tick.high) : price;
      pi.low = Number(tick.low) > 0 ? Number(tick.low) : price;
      if (Number(tick.vol) > 0) pi.volume = Number(tick.vol);
      pi.stable = false;
      pi.featured = true;
    }
    marketsDirty = true;
    return true;
  }

  async function refreshPiCex() {
    const sources = [
      {
        url: "https://api.gateio.ws/api/v4/spot/tickers?currency_pair=PI_USDT",
        parse: function (data) {
          const t = Array.isArray(data) ? data[0] : null;
          if (!t) return null;
          return {
            price: Number(t.last),
            priceText: String(t.last),
            change: Number(t.change_percentage),
            high: Number(t.high_24h),
            low: Number(t.low_24h),
            vol: Number(t.quote_volume),
            venue: "Gate"
          };
        }
      },
      {
        url: "https://api.mexc.com/api/v3/ticker/24hr?symbol=PIUSDT",
        parse: function (t) {
          if (!t || !t.lastPrice) return null;
          const last = Number(t.lastPrice);
          const open = Number(t.openPrice);
          return {
            price: last,
            priceText: String(t.lastPrice),
            change: open > 0 ? ((last - open) / open) * 100 : 0,
            high: Number(t.highPrice),
            low: Number(t.lowPrice),
            vol: Number(t.quoteVolume),
            venue: "MEXC"
          };
        }
      },
      {
        url: "https://www.okx.com/api/v5/market/ticker?instId=PI-USDT",
        parse: function (body) {
          const t = body && body.data && body.data[0];
          if (!t) return null;
          const last = Number(t.last);
          const open = Number(t.open24h);
          return {
            price: last,
            priceText: String(t.last),
            change: open > 0 ? ((last - open) / open) * 100 : 0,
            high: Number(t.high24h),
            low: Number(t.low24h),
            vol: Number(t.volCcy24h),
            venue: "OKX"
          };
        }
      }
    ];
    for (let i = 0; i < sources.length; i++) {
      try {
        const res = await fetch(sources[i].url);
        if (!res.ok) continue;
        const tick = sources[i].parse(await res.json());
        if (tick && applyPiTicker(tick)) {
          paintLiveMarkets();
          return true;
        }
      } catch (e) {}
    }
    return false;
  }

  function connectPiCexSocket() {
    if (piWs) {
      try {
        piWs.close();
      } catch (e) {}
      piWs = null;
    }
    if (piWsPing) {
      clearInterval(piWsPing);
      piWsPing = null;
    }
    try {
      piWs = new WebSocket("wss://api.gateio.ws/ws/v4/");
    } catch (e) {
      piWs = null;
      return;
    }
    piWs.onopen = function () {
      var now = Math.floor(Date.now() / 1000);
      piWs.send(JSON.stringify({
        time: now,
        channel: "spot.tickers",
        event: "subscribe",
        payload: ["PI_USDT"]
      }));
      piWsPing = setInterval(function () {
        if (!piWs || piWs.readyState !== 1) return;
        try {
          piWs.send(JSON.stringify({
            time: Math.floor(Date.now() / 1000),
            channel: "spot.ping"
          }));
        } catch (e) {}
      }, 10000);
    };
    piWs.onmessage = function (ev) {
      try {
        var msg = JSON.parse(ev.data);
        var t = msg && msg.result;
        if (!t || msg.channel !== "spot.tickers" || msg.event !== "update") return;
        if (t.currency_pair && t.currency_pair !== "PI_USDT") return;
        if (!t.last) return;
        applyPiTicker({
          price: Number(t.last),
          priceText: String(t.last),
          change: Number(t.change_percentage),
          high: Number(t.high_24h),
          low: Number(t.low_24h),
          vol: Number(t.quote_volume),
          venue: "Gate"
        });
        paintLiveMarkets();
      } catch (e) {}
    };
    piWs.onclose = function () {
      if (piWsPing) {
        clearInterval(piWsPing);
        piWsPing = null;
      }
      if (piWsRetry) clearTimeout(piWsRetry);
      piWsRetry = setTimeout(connectPiCexSocket, 2000);
    };
    piWs.onerror = function () {
      try {
        piWs.close();
      } catch (e) {}
    };
  }

  function lockCfaParity() {
    /* Parité indicative figée : 1 USD = 600 XOF/XAF (peg PI stable aussi en CFA) */
    DCS.CFA_PER_USD = 600;
    ["xof", "xaf"].forEach(function (id) {
      const m = DCS.markets && DCS.markets.find((x) => x.id === id);
      if (m) {
        m.price = 1 / 600;
        m.high = m.price;
        m.low = m.price;
        m.change24h = 0;
        m.stable = true;
      }
    });
  }

  function applyCfaFromEur(eurUsd) {
    /* 1 USD = 600 XOF/XAF, indicatif. Le cours PI vient des CEX. */
    void eurUsd;
    lockCfaParity();
  }

  function applyTickerToMarket(sym, price, change, high, low, vol) {
    if (sym === "PI") return;
    const m = DCS.markets.find((x) => x.symbol === sym);
    if (!m || !(price > 0)) return;
    if (m.id === "pi" || m.symbol === "PI") return;
    if (m.fiat) return;
    m.price = price;
    if (change != null && !isNaN(change)) m.change24h = change;
    if (high > 0) m.high = high;
    if (low > 0) m.low = low;
    if (vol > 0) m.volume = vol;
    marketsDirty = true;
  }

  function paintLiveMarkets() {
    if (!window.DCS || !DCS.markets) return;
    if (marketsDirty) {
      marketsDirty = false;
      lockCfaParity();
      DCS.marketsLiveAt = Date.now();
      setMarketsLiveStatus(true, new Date().toLocaleTimeString("fr-FR"));
      if (document.getElementById("ticker-track")) renderTicker();
      if (document.getElementById("markets-body")) {
        const input = document.getElementById("market-search");
        renderMarkets(input ? input.value : "");
      }
      if (document.getElementById("wallet-assets") && typeof renderWallet === "function") {
        renderWallet();
      }
    }
    renderPiSpotlight();
    if (typeof window.__dcsRefreshSwapQuote === "function") window.__dcsRefreshSwapQuote();
    if (typeof window.__dcsRefreshTransferQuote === "function") window.__dcsRefreshTransferQuote();
  }

  async function refreshLiveMarketsRest() {
    if (!window.DCS || !DCS.markets) return false;
    const symbols = Object.keys(LIVE_BINANCE_MAP).map((k) => LIVE_BINANCE_MAP[k]);
    const url =
      "https://api.binance.com/api/v3/ticker/24hr?symbols=" +
      encodeURIComponent(JSON.stringify(symbols.concat(["EURUSDT"])));
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const rows = await res.json();
      if (!Array.isArray(rows)) throw new Error("Réponse invalide");
      rows.forEach((tick) => {
        if (tick.symbol === "EURUSDT") {
          applyCfaFromEur(Number(tick.lastPrice));
          return;
        }
        const sym = LIVE_PAIR_TO_SYM[tick.symbol];
        if (!sym) return;
        applyTickerToMarket(
          sym,
          Number(tick.lastPrice),
          Number(tick.priceChangePercent),
          Number(tick.highPrice),
          Number(tick.lowPrice),
          Number(tick.quoteVolume)
        );
      });
      marketsDirty = true;
      paintLiveMarkets();
      return true;
    } catch (err) {
      setMarketsLiveStatus(false, "Prix de secours (API indisponible)");
      return false;
    }
  }

  function connectMarketsWebSocket() {
    if (marketsWs) {
      try {
        marketsWs.close();
      } catch (e) {}
      marketsWs = null;
    }
    const streams = Object.keys(LIVE_BINANCE_MAP)
      .map((sym) => LIVE_BINANCE_MAP[sym].toLowerCase() + "@ticker")
      .concat(["eurusdt@ticker"])
      .join("/");
    const wsUrl = "wss://stream.binance.com:9443/stream?streams=" + streams;
    try {
      marketsWs = new WebSocket(wsUrl);
    } catch (e) {
      setMarketsLiveStatus(false, "WebSocket indisponible");
      return;
    }
    marketsWs.onopen = () => {
      setMarketsLiveStatus(true, "temps réel");
    };
    marketsWs.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        const tick = msg.data || msg;
        if (!tick || !tick.s) return;
        if (tick.s === "EURUSDT") {
          applyCfaFromEur(Number(tick.c));
          marketsDirty = true;
          return;
        }
        const sym = LIVE_PAIR_TO_SYM[tick.s];
        if (!sym) return;
        applyTickerToMarket(
          sym,
          Number(tick.c),
          Number(tick.P),
          Number(tick.h),
          Number(tick.l),
          Number(tick.q)
        );
      } catch (e) {}
    };
    marketsWs.onclose = () => {
      setMarketsLiveStatus(false, "Reconnexion…");
      if (marketsWsRetry) clearTimeout(marketsWsRetry);
      marketsWsRetry = setTimeout(connectMarketsWebSocket, 2000);
    };
    marketsWs.onerror = () => {
      try {
        marketsWs.close();
      } catch (e) {}
    };
  }

  function startLiveMarkets() {
    lockCfaParity();
    refreshPiCex();
    connectPiCexSocket();
    refreshLiveMarketsRest();
    connectMarketsWebSocket();
    /* Le flux Gate pousse chaque changement. L'affichage suit à la seconde. */
    if (window.__dcsMarketsTimer) clearInterval(window.__dcsMarketsTimer);
    window.__dcsMarketsTimer = setInterval(paintLiveMarkets, 1000);
    if (window.__dcsMarketsRestTimer) clearInterval(window.__dcsMarketsRestTimer);
    window.__dcsMarketsRestTimer = setInterval(() => {
      refreshPiCex();
      if (!marketsWs || marketsWs.readyState !== 1) refreshLiveMarketsRest();
    }, 1000);
  }

  function getFeePercent(kind, usdValue) {
    if (DCS.fees && typeof DCS.fees.percent === "number") return DCS.fees.percent;
    const tiers = (DCS.fees && DCS.fees[kind]) || [];
    for (let i = 0; i < tiers.length; i++) {
      if (usdValue <= tiers[i].maxUsd) return tiers[i].percent;
    }
    return tiers.length ? tiers[tiers.length - 1].percent : 1;
  }

  /** Frais en PI uniquement + répartition commissions parrainage (prélevées sur les frais) */
  function calcTxFee(kind, usdValue) {
    const percent = getFeePercent(kind, usdValue);
    const feeUsd = (usdValue * percent) / 100;
    const piPrice = Number(DCS.PI_PRICE) || 0;
    const feePi = piPrice > 0 ? feeUsd / piPrice : 0;
    const rates = DCS.referralRates || [];
    const r1 = ((rates.find((r) => r.level === 1) || {}).rate || 5) / 100;
    const r2 = ((rates.find((r) => r.level === 2) || {}).rate || 3) / 100;
    const r3 = ((rates.find((r) => r.level === 3) || {}).rate || 1) / 100;
    const n1 = feePi * r1;
    const n2 = feePi * r2;
    const n3 = feePi * r3;
    return {
      percent,
      feeUsd,
      feePi,
      referral: { n1, n2, n3, total: n1 + n2 + n3 },
      platformPi: feePi - (n1 + n2 + n3)
    };
  }

  function formatPiFee(n) {
    if (!n || n === 0) return "0 PI";
    const digits = n < 0.0001 ? 8 : n < 0.01 ? 6 : 4;
    return (
      Number(n).toLocaleString("fr-FR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: digits
      }) + " PI"
    );
  }

  function deductPiFee(feePi, detail) {
    /* Les frais sont appliqués côté serveur (dcs_swap / dcs_transfer) */
    if (!window.DCS || !feePi || feePi <= 0) return true;
    const pi = (DCS.wallet || []).find((w) => w.symbol === "PI");
    if (!pi) {
      alert("Wallet PI COIN introuvable.");
      return false;
    }
    if (pi.amount < feePi) {
      alert(
        "Solde PI insuffisant pour les frais (" +
          formatPiFee(feePi) +
          " requis, " +
          fmt.amount(pi.amount) +
          " PI disponibles)."
      );
      return false;
    }
    return true;
  }

  function renderFeeBreakdown(el, fee, kindLabel) {
    if (!el || !fee) return;
    el.innerHTML = `
      <div class="fee-row"><span>Frais ${kindLabel} (${fee.percent.toLocaleString("fr-FR")} %)</span><strong>${formatPiFee(fee.feePi)}</strong></div>
      <div class="fee-row muted"><span>Dont commission N1 (5 %)</span><span>${formatPiFee(fee.referral.n1)}</span></div>
      <div class="fee-row muted"><span>Dont commission N2 (3 %)</span><span>${formatPiFee(fee.referral.n2)}</span></div>
      <div class="fee-row muted"><span>Dont commission N3 (1 %)</span><span>${formatPiFee(fee.referral.n3)}</span></div>
      <p class="fee-note">Frais payés en PI COIN uniquement. Les commissions de parrainage sont prélevées sur ces frais.</p>`;
  }

  function setupSwap() {
    const from = document.getElementById("swap-from");
    const to = document.getElementById("swap-to");
    const amount = document.getElementById("swap-amount");
    const result = document.getElementById("swap-result");
    const rateEl = document.getElementById("swap-rate");
    const feeBox = document.getElementById("swap-fee");
    const confirmBtn = document.getElementById("swap-confirm");
    const slipInput = document.getElementById("swap-slippage");
    const minOutEl = document.getElementById("swap-min-out");
    const balEl = document.getElementById("swap-from-balance");
    const usdEl = document.getElementById("swap-amount-usd");
    if (!from || !to || !amount || !result) return;

    const params = new URLSearchParams(location.search);
    if (!isEcosystemMode()) {
      if (params.get("from")) from.value = params.get("from");
      if (params.get("to")) to.value = params.get("to");
    }

    let lastFee = null;
    let lastOut = 0;
    let lastMinOut = 0;
    let lastSlip = 0.5;

    function marketPrice(sym) {
      if (sym === "PI") return Number(DCS.PI_PRICE) || 0;
      const m = DCS.markets && DCS.markets.find((x) => x.symbol === sym);
      return m && m.price > 0 ? m.price : 0;
    }

    function updateFromBalance() {
      if (!balEl) return;
      const sym = from.value;
      const row = (DCS.wallet || []).find((w) => w.symbol === sym);
      const qty = row ? Number(row.amount) || 0 : 0;
      const digits = sym === "XOF" || sym === "XAF" ? 0 : 6;
      let text =
        "Solde disponible : " +
        qty.toLocaleString("fr-FR", { maximumFractionDigits: digits }) +
        " " +
        sym;
      if (sym === "PI") {
        text += " · 1 PI = " + fmt.piUsd() + " · ≈ " + fmt.piUsd(qty * (Number(DCS.PI_PRICE) || 0));
      }
      balEl.textContent = text;
      balEl.classList.toggle("is-empty", !(qty > 0));
    }

    function getSlippage() {
      const v = parseFloat(slipInput && slipInput.value);
      if (isNaN(v) || v < 0) return 0.5;
      return Math.min(50, v);
    }

    function syncSlipButtons() {
      const slip = getSlippage();
      document.querySelectorAll(".slip-btn").forEach((btn) => {
        const val = parseFloat(btn.getAttribute("data-slip"));
        btn.classList.toggle("active", Math.abs(val - slip) < 0.001);
      });
    }

    function calc() {
      if (!window.DCS || !DCS.markets) {
        result.value = "";
        return;
      }
      updateFromBalance();
      const fromPrice = marketPrice(from.value);
      const toPrice = marketPrice(to.value);
      const qty = parseFloat(String(amount.value).replace(",", ".")) || 0;
      if (!(fromPrice > 0) || !(toPrice > 0)) {
        result.value = "";
        if (rateEl) rateEl.textContent = "";
        if (minOutEl) minOutEl.textContent = "";
        if (usdEl) usdEl.textContent = "";
        return;
      }
      const out = (qty * fromPrice) / toPrice;
      lastSlip = getSlippage();
      lastOut = out;
      lastMinOut = out * (1 - lastSlip / 100);
      const digits = to.value === "XOF" || to.value === "XAF" ? 0 : 6;
      if (qty > 0 && isFinite(out)) {
        result.value =
          out.toLocaleString("fr-FR", { maximumFractionDigits: digits }) + " " + to.value;
      } else {
        result.value = "";
      }
      if (usdEl) {
        const usdValue = qty * fromPrice;
        if (qty > 0 && isFinite(usdValue)) {
          if (from.value === "PI") {
            usdEl.textContent =
              "Valeur : " + fmt.piUsd(usdValue) + " (1 PI = " + fmt.piUsd() + ")";
          } else if (to.value === "PI") {
            usdEl.textContent =
              "≈ " +
              out.toLocaleString("fr-FR", { maximumFractionDigits: 6 }) +
              " PI · 1 PI = " +
              fmt.piUsd();
          } else {
            usdEl.textContent =
              "≈ " + usdValue.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " $";
          }
        } else {
          usdEl.textContent =
            from.value === "PI" || to.value === "PI" ? "1 PI = " + fmt.piUsd() : "";
        }
      }
      if (minOutEl) {
        minOutEl.textContent =
          qty > 0 && isFinite(lastMinOut)
            ? "Minimum reçu (slippage " +
              lastSlip.toLocaleString("fr-FR") +
              " %) : " +
              lastMinOut.toLocaleString("fr-FR", { maximumFractionDigits: digits }) +
              " " +
              to.value
            : "";
      }
      if (rateEl) {
        const rate = fromPrice / toPrice;
        const rateDigits = to.value === "XOF" || to.value === "XAF" ? 0 : 6;
        let rateText =
          "1 " +
          from.value +
          " ≈ " +
          rate.toLocaleString("fr-FR", { maximumFractionDigits: rateDigits }) +
          " " +
          to.value;
        if (from.value === "PI" || to.value === "PI") {
          rateText += " · PI COIN = " + fmt.piUsd();
        }
        rateEl.textContent = rateText;
      }

      const usdValue = qty * fromPrice;
      lastFee = calcTxFee("swap", usdValue);
      renderFeeBreakdown(feeBox, lastFee, "swap");
      syncSlipButtons();
    }

    window.__dcsRefreshSwapQuote = calc;
    [from, to, amount].forEach((el) => {
      el.addEventListener("input", calc);
      el.addEventListener("change", calc);
    });
    if (slipInput) {
      slipInput.addEventListener("input", calc);
      slipInput.addEventListener("change", calc);
    }
    document.querySelectorAll(".slip-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (slipInput) slipInput.value = btn.getAttribute("data-slip");
        calc();
      });
    });

    const flip = document.getElementById("swap-flip");
    if (flip) {
      flip.addEventListener("click", () => {
        const tmp = from.value;
        from.value = to.value;
        to.value = tmp;
        calc();
      });
    }

    if (confirmBtn) {
      confirmBtn.addEventListener("click", async () => {
        if (isEcosystemMode()) {
          alert("Indisponible. Les paiements sont indisponibles tant que l’approbation du portefeuille sortant est en cours.");
          return;
        }
        const qty = parseFloat(String(amount.value).replace(",", ".")) || 0;
        if (qty <= 0) {
          alert("Indiquez un montant valide.");
          return;
        }
        if (!lastFee) calc();
        const digits = to.value === "XOF" || to.value === "XAF" ? 0 : 6;
        const marketSlip = Math.random() * lastSlip;
        const executed = lastOut * (1 - marketSlip / 100);
        if (executed < lastMinOut - 1e-12) {
          alert(
            "Swap annulé : le prix a bougé au-delà de votre slippage (" +
              lastSlip +
              " %).\nMinimum attendu : " +
              lastMinOut.toLocaleString("fr-FR", { maximumFractionDigits: digits }) +
              " " +
              to.value
          );
          return;
        }
        const fromBal = (DCS.wallet || []).find((w) => w.symbol === from.value);
        if (!fromBal || fromBal.amount < qty) {
          alert("Solde " + from.value + " insuffisant.");
          return;
        }
        if (!deductPiFee(lastFee.feePi)) return;

        confirmBtn.disabled = true;
        const detail =
          from.value +
          " → " +
          to.value +
          " · slip " +
          marketSlip.toFixed(2) +
          "% · frais " +
          lastFee.percent +
          "%" +
          (from.value === "PI" || to.value === "PI" ? " · PI=" + fmt.piUsd() : "");
        const res = await DCS.backend.swap(
          from.value,
          to.value,
          qty,
          executed,
          lastFee.feePi || 0,
          detail
        );
        confirmBtn.disabled = false;
        if (!res.ok) {
          alert(res.error || "Swap impossible.");
          return;
        }
        updateFromBalance();
        if (typeof renderWallet === "function") renderWallet();
        if (typeof renderHistory === "function") renderHistory();
        pushTxNotice(
          "Swap confirmé",
          executed.toLocaleString("fr-FR", { maximumFractionDigits: digits }) +
            " " +
            to.value +
            " reçus",
          "swap"
        );
        alert(
          "Swap confirmé.\nReçu : " +
            executed.toLocaleString("fr-FR", { maximumFractionDigits: digits }) +
            " " +
            to.value +
            "\nSlippage appliqué : " +
            marketSlip.toFixed(2) +
            " % (max " +
            lastSlip +
            " %)\nFrais : " +
            formatPiFee(lastFee.feePi) +
            (from.value === "PI" || to.value === "PI" ? "\nPI COIN : " + fmt.piUsd() : "")
        );
      });
    }
    calc();
  }

  function setupTransfer() {
    const asset = document.getElementById("tr-asset");
    const country = document.getElementById("tr-country");
    const method = document.getElementById("tr-method");
    const methodHint = document.getElementById("tr-method-hint");
    const zoneHint = document.getElementById("tr-zone-hint");
    const receive = document.getElementById("tr-receive");
    const amount = document.getElementById("tr-amount");
    const feeBox = document.getElementById("tr-fee");
    const confirmBtn = document.getElementById("tr-confirm");
    const destInput = document.getElementById("tr-dest");
    const balEl = document.getElementById("tr-balance");
    if (!asset || !country) return;

    let lastFee = null;

    function formatAssetAmount(sym, qty) {
      const digits = sym === "XOF" || sym === "XAF" ? 0 : 6;
      return Number(qty || 0).toLocaleString("fr-FR", { maximumFractionDigits: digits });
    }

    function updateBalance() {
      if (!balEl) return;
      const sym = asset.value;
      const row = (DCS.wallet || []).find((w) => w.symbol === sym);
      const qty = row ? Number(row.amount) || 0 : 0;
      balEl.textContent = "Solde disponible : " + formatAssetAmount(sym, qty) + " " + sym;
      balEl.classList.toggle("is-empty", !(qty > 0));
    }

    function countriesForAsset(sym) {
      if (sym === "XOF" || sym === "XAF") {
        return DCS.corridors[sym] || [];
      }
      return (DCS.africaPayout || []).map((c) => c.name);
    }

    function fillMethods() {
      if (!method) return;
      if (isEcosystemMode()) {
        method.innerHTML = '<option value="PI">PI COIN</option>';
        if (methodHint) methodHint.textContent = "";
        if (destInput) destInput.placeholder = "Pseudo DCS du destinataire";
        return;
      }
      const info = DCS.getCountryInfo && DCS.getCountryInfo(country.value);
      const list = (info && info.methods) || ["Banque locale"];
      method.innerHTML = list
        .map((m) => `<option value="${m}">${m}</option>`)
        .join("");
      if (methodHint) {
        methodHint.textContent = info
          ? "Zone " +
            info.zone +
            " · devise locale indicative : " +
            info.currency +
            "."
          : "";
      }
      if (destInput) {
        const m = method.value || "";
        destInput.placeholder = /banque/i.test(m)
          ? "IBAN / compte bancaire"
          : "Pseudo DCS du destinataire";
      }
    }

    function fillCountries() {
      const sym = asset.value;
      const list = countriesForAsset(sym);
      const prev = country.value;
      country.innerHTML = list
        .map((c) => {
          const info = DCS.getCountryInfo && DCS.getCountryInfo(c);
          const label = info && !isEcosystemMode() ? c + " · " + info.zone : c;
          return `<option value="${c}">${label}</option>`;
        })
        .join("");
      if (prev && list.includes(prev)) country.value = prev;
      fillMethods();
      updateBalance();
      updateHint();
    }

    function updateHint() {
      const sym = asset.value;
      const dest = country.value;
      const info = DCS.getCountryInfo && DCS.getCountryInfo(dest);
      const inXof = (DCS.corridors.XOF || []).includes(dest);
      const inXaf = (DCS.corridors.XAF || []).includes(dest);
      let msg = "";
      if (sym === "XOF" && inXaf) {
        msg = "Transfert transfrontalier XOF → XAF (UEMOA → CEMAC). Conversion 1:1 indicative.";
      } else if (sym === "XAF" && inXof) {
        msg = "Transfert transfrontalier XAF → XOF (CEMAC → UEMOA). Conversion 1:1 indicative.";
      } else if (sym === "XOF" || sym === "XAF") {
        msg =
          "Transfert local " +
          sym +
          (info ? " · " + info.zone : "") +
          ".";
      } else if (sym === "PI") {
        msg =
          "Transfert en PI COIN (" + fmt.piUsd() + ") vers " +
          dest +
          ".";
      } else {
        msg =
          "Transfert en " +
          sym +
          " vers " +
          dest +
          (method && method.value ? " via " + method.value : "") +
          ".";
      }
      if (zoneHint) zoneHint.textContent = msg;

      const qty = parseFloat(String((amount && amount.value) || "").replace(",", ".")) || 0;
      if (receive && amount) {
        const fromM = DCS.markets.find((m) => m.symbol === sym);
        let outSym = sym;
        if (sym === "XOF" && inXaf) outSym = "XAF";
        if (sym === "XAF" && inXof) outSym = "XOF";
        if (isEcosystemMode()) {
          receive.value = qty ? fmt.amount(qty) + " PI" : "";
        } else if (sym === "PI" && (inXof || inXaf)) {
          outSym = inXof ? "XOF" : "XAF";
          const cfa = qty * DCS.PI_PRICE * (DCS.CFA_PER_USD || 600);
          receive.value = cfa
            ? cfa.toLocaleString("fr-FR", { maximumFractionDigits: 0 }) + " " + outSym
            : "";
        } else if (sym === "PI" && info && info.currency && info.currency !== "XOF" && info.currency !== "XAF") {
          receive.value = qty
            ? fmt.amount(qty) + " PI → payout " + info.currency + " (indicatif)"
            : "";
        } else if (fromM && (outSym === "XOF" || outSym === "XAF") && sym !== outSym && sym !== "PI") {
          const toM = DCS.markets.find((m) => m.symbol === outSym);
          const out = (qty * fromM.price) / toM.price;
          receive.value = out.toLocaleString("fr-FR", { maximumFractionDigits: 0 }) + " " + outSym;
        } else {
          receive.value = qty ? fmt.amount(qty) + " " + outSym : "";
        }
      }

      const fromM = DCS.markets.find((m) => m.symbol === sym);
      const usdValue = fromM ? qty * fromM.price : 0;
      lastFee = calcTxFee("transfer", usdValue);
      renderFeeBreakdown(feeBox, lastFee, "transfert");
    }

    window.__dcsRefreshTransferQuote = updateHint;
    asset.addEventListener("change", fillCountries);
    country.addEventListener("change", () => {
      fillMethods();
      updateHint();
    });
    if (method) method.addEventListener("change", updateHint);
    if (amount) amount.addEventListener("input", updateHint);

    document.querySelectorAll("#tr-history-filters .tx-filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#tr-history-filters .tx-filter-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        renderHistory();
      });
    });
    document.querySelectorAll("#tr-notif-filters .tx-filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#tr-notif-filters .tx-filter-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        renderNotifications();
      });
    });

    if (confirmBtn) {
      confirmBtn.addEventListener("click", async () => {
        if (isEcosystemMode()) {
          alert("Indisponible. Les paiements sont indisponibles tant que l’approbation du portefeuille sortant est en cours.");
          return;
        }
        const qty = parseFloat(String((amount && amount.value) || "").replace(",", ".")) || 0;
        const dest = (destInput && destInput.value) || "";
        const payMethod = (method && method.value) || "";
        if (qty <= 0) {
          alert("Indiquez un montant valide.");
          return;
        }
        if (!dest.trim()) {
          alert("Indiquez l'identifiant / numéro du destinataire.");
          return;
        }
        if (!payMethod) {
          alert("Choisissez un moyen de paiement.");
          return;
        }
        if (!lastFee) updateHint();
        const bal = (DCS.wallet || []).find((w) => w.symbol === asset.value);
        if (!bal || bal.amount < qty) {
          alert(
            "Solde " +
              asset.value +
              " insuffisant.\nDisponible : " +
              formatAssetAmount(asset.value, bal ? bal.amount : 0) +
              " " +
              asset.value
          );
          return;
        }
        if (!deductPiFee(lastFee.feePi)) return;
        confirmBtn.disabled = true;
        const detail =
          asset.value +
          " → " +
          country.value +
          " · " +
          payMethod +
          (dest ? " · " + dest.trim() : "");
        const res = await DCS.backend.transfer(
          asset.value,
          qty,
          lastFee.feePi || 0,
          detail,
          {
            destination: dest.trim(),
            country: country.value,
            method: payMethod
          }
        );
        confirmBtn.disabled = false;
        if (!res.ok) {
          alert(res.error || "Transfert impossible.");
          return;
        }
        updateBalance();
        renderHistory();
        if (typeof renderWallet === "function") renderWallet();
        if (typeof renderNotifications === "function") renderNotifications();
        const data = res.data || {};
        pushTxNotice(
          data.p2p ? "Transfert P2P confirmé" : "Transfert en attente",
          qty + " " + asset.value + " · " + country.value,
          data.p2p ? "transfer" : "payout"
        );
        alert(
          (data.p2p
            ? "Transfert P2P confirmé vers un membre DCS.\n"
            : "Transfert enregistré — statut : En attente (Mobile Money / banque).\n") +
            "Pays : " +
            country.value +
            "\nMoyen : " +
            payMethod +
            "\nDestinataire : " +
            dest.trim() +
            "\nFrais : " +
            formatPiFee(lastFee.feePi)
        );
      });
    }
    fillCountries();
    updateBalance();
  }

  function renderReferral() {
    if (!window.DCS || !DCS.user) return;
    if (typeof DCS.buildShareLinks === "function") DCS.buildShareLinks();
    const userEl = document.getElementById("ref-username");
    const codeEl = document.getElementById("ref-code");
    const linkEl = document.getElementById("ref-link");
    if (userEl) userEl.textContent = atHandle(primaryUsername(DCS.user) || displayUserLabel(DCS.user));
    if (codeEl) codeEl.value = typeof DCS.primaryInviteCode === "function" ? DCS.primaryInviteCode(DCS.user) : DCS.user.inviteCode;
    if (linkEl) linkEl.value = DCS.user.referralLink;

    const rates = document.getElementById("ref-rates");
    if (rates) {
      rates.innerHTML = DCS.referralRates
        .map(
          (r) => `<div class="ref-level">
            <div class="lvl">Niveau ${r.level}</div>
            <div class="pct">${r.rate}%</div>
            <p>${r.label}</p>
            <p style="font-size:0.72rem;color:var(--muted);margin-top:0.35rem">des frais filleuls</p>
          </div>`
        )
        .join("");
    }

    function fillLevel(id, list, showVia) {
      const el = document.getElementById(id);
      if (!el) return;
      if (!list.length) {
        el.innerHTML = `<p style="color:var(--muted);font-size:0.85rem">Aucun filleul pour l'instant.</p>`;
        return;
      }
      el.innerHTML = list
        .map(function (m) {
          var name = atHandle(m.username || m.piUsername || m.code);
          var meta = [];
          if (showVia && m.via) meta.push("via " + atHandle(m.via));
          if (m.date) meta.push(m.date);
          return (
            '<div class="member">' +
            "<div>" +
            "<strong>" +
            name +
            "</strong>" +
            (meta.length
              ? '<div style="font-size:0.75rem;color:var(--muted)">' +
                meta.join(" · ") +
                "</div>"
              : "") +
            "</div>" +
            '<div style="text-align:right">' +
            '<span class="ref-badge">+' +
            (m.earned || "—") +
            "</span>" +
            "</div>" +
            "</div>"
          );
        })
        .join("");
    }

    fillLevel("ref-l1", DCS.referrals.level1, false);
    fillLevel("ref-l2", DCS.referrals.level2, true);
    fillLevel("ref-l3", DCS.referrals.level3, true);

    const n1 = DCS.referrals.level1.length;
    const n2 = DCS.referrals.level2.length;
    const n3 = DCS.referrals.level3.length;
    const total = n1 + n2 + n3;

    const allNames = []
      .concat(DCS.referrals.level1 || [])
      .concat(DCS.referrals.level2 || [])
      .concat(DCS.referrals.level3 || [])
      .map(function (m) {
        return atHandle(m.username || m.piUsername || m.code);
      })
      .filter(Boolean);
    const namesEl = document.getElementById("ref-usernames-list");
    if (namesEl) {
      namesEl.innerHTML = allNames.length
        ? allNames
            .map(function (n) {
              return '<span class="ref-user-chip">' + n + "</span>";
            })
            .join("")
        : '<span style="color:var(--muted);font-size:0.85rem">Aucun filleul inscrit pour le moment.</span>';
    }

    function filleulLabel(n) {
      return n + " filleul" + (n > 1 ? "s" : "");
    }

    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    setText("ref-filleuls-total", String(total));
    setText("ref-count-l1", String(n1));
    setText("ref-count-l2", String(n2));
    setText("ref-count-l3", String(n3));
    setText("ref-pill-l1", filleulLabel(n1));
    setText("ref-pill-l2", filleulLabel(n2));
    setText("ref-pill-l3", filleulLabel(n3));

    const earnings = DCS.referralEarnings;
    if (earnings) {
      setText(
        "ref-earnings-total",
        (earnings.fromFeesPi != null ? earnings.fromFeesPi : earnings.totalPi) + " PI"
      );
      const list = document.getElementById("ref-earnings-list");
      if (list && earnings.recent) {
        list.innerHTML = earnings.recent
          .map(function (e) {
            return (
              '<div class="member">' +
              "<div>" +
              "<strong>" +
              atHandle(e.from) +
              "</strong>" +
              '<div style="font-size:0.75rem;color:var(--muted)">' +
              (e.type || "Frais") +
              " · N" +
              e.level +
              " · frais " +
              e.feePi +
              " PI · " +
              e.date +
              "</div>" +
              "</div>" +
              '<div style="text-align:right">' +
              '<span class="ref-badge">+' +
              e.commissionPi +
              " PI</span>" +
              "</div>" +
              "</div>"
            );
          })
          .join("");
      }
    }

    const stats = document.getElementById("ref-stats");
    if (stats) {
      stats.innerHTML = `
        <div class="stat-cell"><span>Filleuls N1</span><strong>${n1}</strong></div>
        <div class="stat-cell"><span>Filleuls N2</span><strong>${n2}</strong></div>
        <div class="stat-cell"><span>Filleuls N3</span><strong>${n3}</strong></div>
        <div class="stat-cell"><span>Total filleuls</span><strong>${total}</strong></div>`;
    }
  }

  function setupReferralActions() {
    function copyField(inputId, label) {
      const input = document.getElementById(inputId);
      if (!input) return;
      input.select();
      navigator.clipboard.writeText(input.value).then(
        () => alert(label + " copié !\n\n" + input.value),
        () => alert(label + " : " + input.value)
      );
    }
    const copyCode = document.getElementById("copy-ref-code");
    const copyLink = document.getElementById("copy-ref-link");
    if (copyCode) copyCode.addEventListener("click", () => copyField("ref-code", "Code d'invitation"));
    if (copyLink) copyLink.addEventListener("click", () => copyField("ref-link", "Lien d'invitation"));
  }

  function isSyntheticPiEmail(val) {
    return /@auth\.dcs(\.app)?$/i.test(String(val || "")) || /^pi\.[a-f0-9]{8,}@/i.test(String(val || ""));
  }

  /** Retire les @ en tête pour éviter @@ ou une lettre mangée */
  function bareUsername(raw) {
    return String(raw || "")
      .trim()
      .replace(/^@+/, "");
  }

  function atHandle(raw) {
    var s = bareUsername(raw);
    return s ? "@" + s : "—";
  }

  function primaryUsername(u) {
    if (!u) return "";
    if (u.piUsername) return bareUsername(u.piUsername);
    if (u.username && !/^pi\./i.test(u.username) && !isSyntheticPiEmail(u.username)) {
      return bareUsername(u.username);
    }
    if (u.displayName && !isSyntheticPiEmail(u.displayName) && !/\s/.test(u.displayName)) {
      return bareUsername(u.displayName);
    }
    return bareUsername(u.username || u.piUsername || "");
  }

  function displayUserLabel(u) {
    if (!u) return "—";
    if (u.piUsername) return atHandle(u.piUsername);
    if (u.displayName && !isSyntheticPiEmail(u.displayName)) return u.displayName;
    if (u.username && !/^pi\./i.test(u.username) && !isSyntheticPiEmail(u.username)) {
      return atHandle(u.username);
    }
    if (u.email && !isSyntheticPiEmail(u.email)) return u.email;
    return u.displayName && !isSyntheticPiEmail(u.displayName)
      ? u.displayName
      : atHandle(u.username || u.piUsername || "Pioneer");
  }

  function normalizeBirthDateClient(raw) {
    var s = String(raw || "").trim();
    if (!s) return "";
    var iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return iso[1] + "-" + iso[2] + "-" + iso[3];
    var fr = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/);
    if (fr) {
      return fr[3] + "-" + ("0" + fr[2]).slice(-2) + "-" + ("0" + fr[1]).slice(-2);
    }
    return "";
  }

  function initBirthdateSelects() {
    var dayEl = document.getElementById("edit-birth-day");
    var yearEl = document.getElementById("edit-birth-year");
    if (!dayEl || !yearEl) return;
    if (dayEl.options.length <= 1) {
      for (var d = 1; d <= 31; d++) {
        var od = document.createElement("option");
        od.value = ("0" + d).slice(-2);
        od.textContent = String(d);
        dayEl.appendChild(od);
      }
    }
    if (yearEl.options.length <= 1) {
      var yNow = new Date().getFullYear();
      for (var y = yNow - 13; y >= yNow - 100; y--) {
        var oy = document.createElement("option");
        oy.value = String(y);
        oy.textContent = String(y);
        yearEl.appendChild(oy);
      }
    }
  }

  function fillBirthdateSelects(raw) {
    initBirthdateSelects();
    var dayEl = document.getElementById("edit-birth-day");
    var monthEl = document.getElementById("edit-birth-month");
    var yearEl = document.getElementById("edit-birth-year");
    if (!dayEl || !monthEl || !yearEl) return;
    var iso = normalizeBirthDateClient(raw);
    if (!iso) {
      dayEl.value = "";
      monthEl.value = "";
      yearEl.value = "";
      return;
    }
    var parts = iso.split("-");
    yearEl.value = parts[0] || "";
    monthEl.value = parts[1] || "";
    dayEl.value = parts[2] || "";
  }

  function readBirthdateFromSelects() {
    var dayEl = document.getElementById("edit-birth-day");
    var monthEl = document.getElementById("edit-birth-month");
    var yearEl = document.getElementById("edit-birth-year");
    if (!dayEl || !monthEl || !yearEl) return "";
    var d = dayEl.value;
    var m = monthEl.value;
    var y = yearEl.value;
    if (!d || !m || !y) return "";
    var dim = new Date(Number(y), Number(m), 0).getDate();
    if (Number(d) > dim) d = ("0" + dim).slice(-2);
    return normalizeBirthDateClient(y + "-" + m + "-" + d);
  }

  function renderProfile() {
    if (!window.DCS || !DCS.user) return;
    const u = DCS.user;
    const set = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val || "";
    };
    const label = displayUserLabel(u);
    set("profile-displayname", u.displayName || u.piUsername || u.username || "—");
    set("profile-username", label);
    set("profile-joined", "Membre depuis " + u.joined);
    set("profile-invite", typeof DCS.primaryInviteCode === "function" ? DCS.primaryInviteCode(u) : u.inviteCode);
    const session = document.getElementById("session-label");
    if (session) session.textContent = u.loggedIn ? "Connecté · " + label : "Déconnecté";
    const loc = [u.city, u.country].filter(Boolean).join(", ");
    set("profile-location", loc || "Localisation non renseignée");

    setVal("edit-firstname", u.firstName);
    setVal("edit-lastname", u.lastName);
    setVal("edit-displayname", u.displayName);
    const emailField = document.getElementById("edit-email");
    if (emailField) {
      if (isSyntheticPiEmail(u.email)) {
        emailField.value = u.piUsername ? "Compte Pi · @" + u.piUsername : "Compte Pi (sans e-mail)";
        emailField.readOnly = true;
      } else {
        emailField.value = u.email || "";
      }
    }
    setVal("edit-gender", u.gender);
    setVal("edit-country", u.country);
    setVal("edit-city", u.city);
    setVal("edit-address", u.address);
    setVal("edit-bio", u.bio);
    fillBirthdateSelects(u.birthDate);

    const avatarImg = document.getElementById("profile-avatar");
    const avatarFb = document.getElementById("profile-avatar-fallback");
    if (avatarImg && avatarFb) {
      const showFallback = () => {
        avatarImg.removeAttribute("src");
        avatarImg.hidden = true;
        avatarFb.hidden = false;
        const initials = ((u.firstName || "")[0] || "") + ((u.lastName || "")[0] || "");
        avatarFb.textContent = (initials || u.piUsername || u.displayName || u.username || "PI")
          .replace(/^@/, "")
          .slice(0, 2)
          .toUpperCase();
      };
      const showPhoto = () => {
        avatarImg.hidden = false;
        avatarFb.hidden = true;
      };
      if (u.avatar && !String(u.avatar).startsWith("blob:")) {
        const raw = String(u.avatar);
        const displaySrc = /^https?:\/\//i.test(raw)
          ? raw.split("?")[0] + "?t=" + Date.now()
          : raw;
        avatarImg.onload = showPhoto;
        avatarImg.onerror = showFallback;
        avatarImg.src = displaySrc;
        if (avatarImg.complete && avatarImg.naturalWidth > 0) showPhoto();
      } else {
        showFallback();
      }
    }

    const kycEl = document.getElementById("kyc-status");
    const kycHint = document.getElementById("kyc-status-hint");
    const resetKycBtn = document.getElementById("reset-kyc");
    if (kycEl) {
      const map = {
        verified: ["on", "Vérifié"],
        pending: ["off", "En attente de revue"],
        none: ["off", "Non démarré"]
      };
      const key = u.kyc === "pending" || u.kyc === "verified" ? u.kyc : "none";
      const s = map[key];
      kycEl.innerHTML = `<span class="status-dot ${s[0]}"></span>${s[1]}`;
      if (kycHint) {
        if (key === "pending") {
          kycHint.textContent =
            "Dossier en attente de revue" +
            (u.kycDocType
              ? " (" +
                ({ cni: "CNI", passport: "Passeport", residence: "Titre de séjour", driving: "Permis" }[
                  u.kycDocType
                ] || u.kycDocType) +
                ")."
              : ".") +
            " Sans vrais documents, réinitialisez ci-dessous.";
        } else if (key === "verified") {
          kycHint.textContent = "Identité validée par l'équipe DCS.";
        } else {
          kycHint.textContent =
            "Choisissez le type de pièce, ajoutez le scan, puis prenez un selfie avec la caméra.";
        }
      }
      if (resetKycBtn) resetKycBtn.hidden = key === "none";
    }

    function linkStatus(id, linked, okLabel, koLabel) {
      const el = document.getElementById(id);
      if (!el) return;
      el.innerHTML = linked
        ? `<span class="status-dot on"></span>${okLabel}`
        : `<span class="status-dot off"></span>${koLabel}`;
    }
    linkStatus("gmail-status", u.gmailLinked, u.email || "E-mail vérifié", "E-mail non confirmé");
    if (u.phone && !u.phoneLinked) {
      const phoneEl = document.getElementById("phone-status");
      if (phoneEl) {
        phoneEl.innerHTML =
          `<span class="status-dot off"></span>${u.phone} · non vérifié`;
      }
    } else {
      linkStatus("phone-status", u.phoneLinked, u.phone || "Téléphone vérifié", "Non vérifié");
    }
    linkStatus("ga-status", u.googleAuth, "2FA actif", "Non activé");
    const gaBtn = document.getElementById("link-ga");
    if (gaBtn) gaBtn.textContent = u.googleAuth ? "Désactiver 2FA" : "Configurer 2FA";
  }

  function setupProfileForms() {
    initBirthdateSelects();
    const photoInput = document.getElementById("avatar-input");
    const changeBtn = document.getElementById("avatar-change-btn");
    if (changeBtn && photoInput) {
      changeBtn.addEventListener("click", function () {
        photoInput.click();
      });
    }
    if (photoInput) {
      photoInput.addEventListener("change", async () => {
        const file = photoInput.files && photoInput.files[0];
        if (!file) return;
        const typeOk =
          !file.type ||
          file.type.indexOf("image/") === 0 ||
          /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(file.name || "");
        if (!typeOk) {
          alert("Choisissez une image (JPG, PNG, WEBP…).");
          photoInput.value = "";
          return;
        }
        if (file.size > 12 * 1024 * 1024) {
          alert("Image trop lourde (max. 12 Mo).");
          photoInput.value = "";
          return;
        }
        if (!(DCS.user && DCS.user.id)) {
          alert("Connectez-vous avec Pi pour changer la photo de profil.");
          photoInput.value = "";
          return;
        }
        const wrap = document.getElementById("avatar-wrap") || document.querySelector(".avatar-wrap");
        const hint = document.getElementById("avatar-hint");
        const prevHint = hint ? hint.textContent : "";
        if (wrap) wrap.classList.add("is-uploading");
        if (changeBtn) changeBtn.disabled = true;
        if (hint) hint.textContent = "Envoi de la photo…";
        let res;
        try {
          res = await DCS.backend.uploadAvatar(file);
        } catch (err) {
          res = { ok: false, error: (err && err.message) || "Upload impossible." };
        }
        if (wrap) wrap.classList.remove("is-uploading");
        if (changeBtn) changeBtn.disabled = false;
        if (hint) hint.textContent = prevHint || "Touchez la photo pour la changer";
        photoInput.value = "";
        if (!res.ok) {
          alert(res.error || "Impossible d'enregistrer la photo.");
          return;
        }
        if (res.url) DCS.user.avatar = String(res.url).split("?")[0];
        renderProfile();
        if (hint) {
          hint.textContent = res.fallback
            ? "Photo enregistrée (mode secours)"
            : "Photo mise à jour";
        }
        setTimeout(function () {
          if (hint) hint.textContent = "Touchez la photo pour la changer";
        }, 2200);
      });
    }

    const gmailBtn = document.getElementById("link-gmail");
    if (gmailBtn) {
      gmailBtn.addEventListener("click", async () => {
        if (!DCS.backend || !DCS.backend.client) {
          alert("Backend non configuré.");
          return;
        }
        const { data, error } = await DCS.backend.client.auth.getUser();
        if (error || !data.user) {
          alert("Session invalide. Reconnectez-vous.");
          return;
        }
        await DCS.backend.syncSecurityFlags(data.user);
        renderProfile();
        if (DCS.user.gmailLinked) {
          alert(
            "E-mail vérifié : " +
              (DCS.user.email || data.user.email) +
              ".\nCet e-mail a été confirmé à l'inscription. Pour lier un compte Google séparé, activez le provider Google dans Supabase."
          );
        } else {
          alert(
            "E-mail pas encore confirmé. Vérifiez votre boîte mail (lien de confirmation) puis réessayez."
          );
        }
      });
    }

    const phoneBtn = document.getElementById("link-phone");
    if (phoneBtn) {
      phoneBtn.addEventListener("click", async () => {
        const phone = prompt(
          "Numéro international (ex. +229…).\nAttention : sans vérification SMS, le numéro sera enregistré mais restera « non vérifié ».",
          DCS.user.phone || ""
        );
        if (!phone) return;
        const res = await DCS.backend.savePhoneUnverified(phone);
        if (!res.ok) {
          alert(res.error || "Enregistrement impossible.");
          return;
        }
        renderProfile();
        alert(res.message);
      });
    }

    let pendingMfaFactorId = "";
    const mfaPanel = document.getElementById("mfa-enroll-panel");
    const mfaQr = document.getElementById("mfa-qr");
    const mfaSecret = document.getElementById("mfa-secret");
    const mfaErr = document.getElementById("mfa-error");
    const mfaCode = document.getElementById("mfa-code");

    function hideMfaPanel() {
      pendingMfaFactorId = "";
      if (mfaPanel) mfaPanel.hidden = true;
      if (mfaQr) {
        mfaQr.hidden = true;
        mfaQr.removeAttribute("src");
      }
      if (mfaSecret) {
        mfaSecret.hidden = true;
        mfaSecret.textContent = "";
      }
      if (mfaCode) mfaCode.value = "";
      if (mfaErr) {
        mfaErr.hidden = true;
        mfaErr.textContent = "";
      }
    }

    const gaBtn = document.getElementById("link-ga");
    if (gaBtn) {
      gaBtn.addEventListener("click", async () => {
        if (DCS.user.googleAuth) {
          const ok = confirm("Désactiver Google Authenticator (2FA) ?");
          if (!ok) return;
          const res = await DCS.backend.disableTotp();
          if (!res.ok) {
            alert(res.error || "Désactivation impossible.");
            return;
          }
          hideMfaPanel();
          renderProfile();
          alert("2FA désactivé.");
          return;
        }
        gaBtn.disabled = true;
        const enroll = await DCS.backend.startTotpEnroll();
        gaBtn.disabled = false;
        if (!enroll.ok) {
          alert(enroll.error || "Impossible de démarrer le 2FA.");
          return;
        }
        pendingMfaFactorId = enroll.factorId;
        if (mfaPanel) mfaPanel.hidden = false;
        if (mfaQr && enroll.qr) {
          mfaQr.src = enroll.qr;
          mfaQr.hidden = false;
        }
        if (mfaSecret && enroll.secret) {
          mfaSecret.hidden = false;
          mfaSecret.textContent = "Clé manuelle : " + enroll.secret;
        }
        if (mfaCode) mfaCode.focus();
      });
    }

    const mfaVerify = document.getElementById("mfa-verify");
    if (mfaVerify) {
      mfaVerify.addEventListener("click", async () => {
        if (!pendingMfaFactorId) {
          alert("Relancez la configuration 2FA.");
          return;
        }
        const code = (mfaCode && mfaCode.value) || "";
        if (!/^\d{6}$/.test(code.trim())) {
          if (mfaErr) {
            mfaErr.hidden = false;
            mfaErr.textContent = "Entrez le code à 6 chiffres.";
          }
          return;
        }
        mfaVerify.disabled = true;
        const res = await DCS.backend.verifyTotpEnroll(pendingMfaFactorId, code);
        mfaVerify.disabled = false;
        if (!res.ok) {
          if (mfaErr) {
            mfaErr.hidden = false;
            mfaErr.textContent = res.error || "Code incorrect.";
          }
          return;
        }
        hideMfaPanel();
        renderProfile();
        alert("2FA activé. Conservez votre application Authenticator.");
      });
    }

    const mfaCancel = document.getElementById("mfa-cancel");
    if (mfaCancel) {
      mfaCancel.addEventListener("click", async () => {
        if (pendingMfaFactorId) {
          await DCS.backend.disableTotp(pendingMfaFactorId);
        }
        hideMfaPanel();
      });
    }

    let kycSelfieDataUrl = "";
    let kycCameraStream = null;
    let kycCapturedBlobUrl = "";

    function stopKycCamera() {
      if (kycCameraStream) {
        kycCameraStream.getTracks().forEach((t) => t.stop());
        kycCameraStream = null;
      }
      const video = document.getElementById("kyc-camera-video");
      if (video) video.srcObject = null;
    }

    function setKycSelfiePreview(dataUrl) {
      kycSelfieDataUrl = dataUrl || "";
      const wrap = document.getElementById("kyc-selfie-preview-wrap");
      const img = document.getElementById("kyc-selfie-preview");
      const status = document.getElementById("kyc-selfie-status");
      if (wrap && img) {
        if (dataUrl) {
          img.src = dataUrl;
          wrap.hidden = false;
          if (status) status.textContent = "Selfie capturé";
        } else {
          img.removeAttribute("src");
          wrap.hidden = true;
          if (status) status.textContent = "Aucun selfie";
        }
      }
    }

    function closeKycCameraModal() {
      const modal = document.getElementById("kyc-camera-modal");
      if (modal) modal.hidden = true;
      stopKycCamera();
      const shot = document.getElementById("kyc-camera-shot");
      const video = document.getElementById("kyc-camera-video");
      const captureBtn = document.getElementById("kyc-camera-capture");
      const useBtn = document.getElementById("kyc-camera-use");
      const retryBtn = document.getElementById("kyc-camera-retry");
      const err = document.getElementById("kyc-camera-error");
      if (shot) {
        shot.hidden = true;
        shot.removeAttribute("src");
      }
      if (video) video.hidden = false;
      if (captureBtn) captureBtn.hidden = false;
      if (useBtn) useBtn.hidden = true;
      if (retryBtn) retryBtn.hidden = true;
      if (err) {
        err.hidden = true;
        err.textContent = "";
      }
      if (kycCapturedBlobUrl) {
        try {
          URL.revokeObjectURL(kycCapturedBlobUrl);
        } catch (e) {}
        kycCapturedBlobUrl = "";
      }
    }

    async function openKycCamera() {
      const modal = document.getElementById("kyc-camera-modal");
      const video = document.getElementById("kyc-camera-video");
      const shot = document.getElementById("kyc-camera-shot");
      const captureBtn = document.getElementById("kyc-camera-capture");
      const useBtn = document.getElementById("kyc-camera-use");
      const retryBtn = document.getElementById("kyc-camera-retry");
      const err = document.getElementById("kyc-camera-error");
      if (!modal || !video) return;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert("Votre navigateur ne permet pas l'accès à la caméra. Utilisez Chrome/Safari à jour, en HTTPS.");
        return;
      }
      modal.hidden = false;
      if (shot) {
        shot.hidden = true;
        shot.removeAttribute("src");
        delete shot.dataset.dataUrl;
      }
      video.hidden = false;
      if (captureBtn) captureBtn.hidden = false;
      if (useBtn) useBtn.hidden = true;
      if (retryBtn) retryBtn.hidden = true;
      if (err) {
        err.hidden = true;
        err.textContent = "";
      }
      try {
        stopKycCamera();
        kycCameraStream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: "user" },
            width: { ideal: 1280 },
            height: { ideal: 720 }
          }
        });
        video.srcObject = kycCameraStream;
        await video.play().catch(() => {});
      } catch (e) {
        const msg =
          e && e.name === "NotAllowedError"
            ? "Accès caméra refusé. Autorisez la caméra dans les paramètres du navigateur, puis réessayez."
            : "Impossible d'ouvrir la caméra. Vérifiez les permissions et que rien d'autre ne l'utilise.";
        if (err) {
          err.textContent = msg;
          err.hidden = false;
        } else {
          alert(msg);
        }
      }
    }

    function captureKycSelfieFrame() {
      const video = document.getElementById("kyc-camera-video");
      const canvas = document.getElementById("kyc-camera-canvas");
      const shot = document.getElementById("kyc-camera-shot");
      const captureBtn = document.getElementById("kyc-camera-capture");
      const useBtn = document.getElementById("kyc-camera-use");
      const retryBtn = document.getElementById("kyc-camera-retry");
      if (!video || !canvas || !shot) return;
      const w = video.videoWidth || 720;
      const h = video.videoHeight || 960;
      if (!w || !h) {
        alert("Caméra pas encore prête. Attendez une seconde et réessayez.");
        return;
      }
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      // Mirror horizontally to match preview
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, 0, 0, w, h);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
      shot.src = dataUrl;
      shot.hidden = false;
      video.hidden = true;
      if (captureBtn) captureBtn.hidden = true;
      if (useBtn) useBtn.hidden = false;
      if (retryBtn) retryBtn.hidden = false;
      stopKycCamera();
      shot.dataset.dataUrl = dataUrl;
    }

    const idFileInput = document.getElementById("kyc-id-file");
    if (idFileInput) {
      idFileInput.addEventListener("change", () => {
        const nameEl = document.getElementById("kyc-id-name");
        const f = idFileInput.files && idFileInput.files[0];
        if (nameEl) {
          if (f) {
            nameEl.textContent = "Fichier : " + f.name;
            nameEl.hidden = false;
          } else {
            nameEl.hidden = true;
            nameEl.textContent = "";
          }
        }
      });
    }

    const openCamBtn = document.getElementById("kyc-open-camera");
    if (openCamBtn) openCamBtn.addEventListener("click", () => openKycCamera());

    const closeCamBtn = document.getElementById("kyc-camera-close");
    if (closeCamBtn) closeCamBtn.addEventListener("click", () => closeKycCameraModal());

    const camModal = document.getElementById("kyc-camera-modal");
    if (camModal) {
      camModal.addEventListener("click", (e) => {
        if (e.target === camModal) closeKycCameraModal();
      });
    }

    const captureBtn = document.getElementById("kyc-camera-capture");
    if (captureBtn) captureBtn.addEventListener("click", () => captureKycSelfieFrame());

    const useBtn = document.getElementById("kyc-camera-use");
    if (useBtn) {
      useBtn.addEventListener("click", () => {
        const shot = document.getElementById("kyc-camera-shot");
        const dataUrl = shot && shot.dataset.dataUrl;
        if (!dataUrl) return;
        setKycSelfiePreview(dataUrl);
        closeKycCameraModal();
      });
    }

    const retryBtn = document.getElementById("kyc-camera-retry");
    if (retryBtn) {
      retryBtn.addEventListener("click", async () => {
        const shot = document.getElementById("kyc-camera-shot");
        const video = document.getElementById("kyc-camera-video");
        const capture = document.getElementById("kyc-camera-capture");
        const use = document.getElementById("kyc-camera-use");
        if (shot) {
          shot.hidden = true;
          shot.removeAttribute("src");
          delete shot.dataset.dataUrl;
        }
        if (capture) capture.hidden = false;
        if (use) use.hidden = true;
        retryBtn.hidden = true;
        if (video) video.hidden = false;
        await openKycCamera();
      });
    }

    const retakeBtn = document.getElementById("kyc-retake-selfie");
    if (retakeBtn) {
      retakeBtn.addEventListener("click", () => {
        setKycSelfiePreview("");
        openKycCamera();
      });
    }

    const DOC_LABELS = {
      cni: "CNI",
      passport: "Passeport",
      residence: "Titre de séjour",
      driving: "Permis de conduire"
    };

    const kycBtn = document.getElementById("start-kyc");
    if (kycBtn) {
      kycBtn.addEventListener("click", async () => {
        const docType = (document.getElementById("kyc-doc-type") || {}).value || "";
        const idFile = document.getElementById("kyc-id-file");
        const hasId = idFile && idFile.files && idFile.files[0];
        if (!docType) {
          alert("Choisissez le type de pièce d'identité (CNI, passeport, etc.).");
          return;
        }
        if (!hasId) {
          alert("Ajoutez la photo ou le scan de votre " + (DOC_LABELS[docType] || "pièce") + ".");
          return;
        }
        if (!kycSelfieDataUrl) {
          alert("Prenez un selfie avec la caméra avant de soumettre.");
          return;
        }
        kycBtn.disabled = true;
        const addressFile = document.getElementById("kyc-address-file");
        const res = await DCS.backend.submitKyc({
          docType: docType,
          idFile: idFile.files[0],
          selfieDataUrl: kycSelfieDataUrl,
          addressFile: addressFile && addressFile.files && addressFile.files[0]
        });
        kycBtn.disabled = false;
        if (!res.ok) {
          alert(res.error || "Action impossible. Réessayez plus tard.");
          return;
        }
        try {
          localStorage.setItem(
            "dcs_kyc_docs_" + (DCS.user.id || ""),
            JSON.stringify({
              docType: docType,
              idName: idFile.files[0].name,
              selfie: true,
              at: Date.now()
            })
          );
        } catch (e) {}
        renderProfile();
        alert(
          "Dossier KYC soumis (" +
            (DOC_LABELS[docType] || docType) +
            " + selfie) — pièces enregistrées, statut : en attente de revue."
        );
      });
    }

    const resetKycBtn = document.getElementById("reset-kyc");
    if (resetKycBtn) {
      resetKycBtn.addEventListener("click", async () => {
        const ok = confirm("Remettre le KYC à « Non démarré » ?");
        if (!ok) return;
        DCS.user.kyc = "none";
        DCS.user.kycDocType = "";
        setKycSelfiePreview("");
        const docSel = document.getElementById("kyc-doc-type");
        if (docSel) docSel.value = "";
        const idFile = document.getElementById("kyc-id-file");
        if (idFile) idFile.value = "";
        const idName = document.getElementById("kyc-id-name");
        if (idName) {
          idName.hidden = true;
          idName.textContent = "";
        }
        try {
          localStorage.removeItem("dcs_kyc_docs_" + (DCS.user.id || ""));
        } catch (e) {}
        if (window.DCS && DCS.auth) await DCS.auth.persistCurrentUser();
        renderProfile();
        alert("Statut KYC réinitialisé.");
      });
    }

    const forgot = document.getElementById("forgot-password-form");
    if (forgot) {
      forgot.addEventListener("submit", async (e) => {
        e.preventDefault();
        const email = document.getElementById("forgot-email").value.trim();
        if (!email) return;
        const res = await DCS.backend.sendPasswordReset(email);
        if (!res.ok) {
          alert(res.error || "Envoi impossible.");
          return;
        }
        alert("Si un compte existe pour " + email + ", un lien de réinitialisation a été envoyé.");
        forgot.reset();
      });
    }

    const pwdForm = document.getElementById("change-password-form");
    if (pwdForm) {
      pwdForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const cur = document.getElementById("pwd-current").value;
        const n = document.getElementById("pwd-new").value;
        const c = document.getElementById("pwd-confirm").value;
        if (n.length < 8) {
          alert("Le mot de passe doit contenir au moins 8 caractères.");
          return;
        }
        if (n !== c) {
          alert("Les mots de passe ne correspondent pas.");
          return;
        }
        if (window.DCS && DCS.auth) {
          const res = await DCS.auth.updatePassword(cur, n);
          if (!res.ok) {
            alert(res.error || "Impossible de changer le mot de passe.");
            return;
          }
        }
        alert("Mot de passe mis à jour.");
        pwdForm.reset();
      });
    }

    const userForm = document.getElementById("profile-user-form");
    if (userForm) {
      userForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const firstName = document.getElementById("edit-firstname").value.trim();
        const lastName = document.getElementById("edit-lastname").value.trim();
        const name = document.getElementById("edit-displayname").value.trim();
        DCS.user.firstName = firstName;
        DCS.user.lastName = lastName;
        DCS.user.birthDate = readBirthdateFromSelects();
        DCS.user.gender = document.getElementById("edit-gender").value;
        DCS.user.country = document.getElementById("edit-country").value;
        DCS.user.city = document.getElementById("edit-city").value.trim();
        DCS.user.address = document.getElementById("edit-address").value.trim();
        DCS.user.bio = document.getElementById("edit-bio").value.trim();
        if (name) DCS.user.displayName = name;
        else if (firstName || lastName) DCS.user.displayName = [firstName, lastName].filter(Boolean).join(" ");
        if (typeof DCS.buildShareLinks === "function") DCS.buildShareLinks();
        if (window.DCS && DCS.auth) await DCS.auth.persistCurrentUser();
        renderProfile();
        updateAuthNav();
        alert("Identité enregistrée avec succès.");
      });
    }

    const supportForm = document.getElementById("support-ticket-form");
    if (supportForm) {
      async function refreshTickets() {
        const rows = await DCS.backend.listTickets();
        const list = document.getElementById("support-tickets");
        if (!list) return;
        if (!rows.length) {
          list.innerHTML = "";
          return;
        }
        list.innerHTML =
          `<p style="font-size:0.78rem;color:var(--muted);margin-bottom:0.5rem">Tickets récents</p>` +
          rows
            .slice(0, 8)
            .map((t) => {
              const date = t.created_at
                ? new Date(t.created_at).toLocaleString("fr-FR")
                : "";
              const short = String(t.id || "").slice(0, 8);
              return `<div class="feed-post" style="margin-bottom:0.55rem"><div class="meta">${date} · ${t.status || "open"} · ${short}</div><p><strong style="color:var(--gold-bright)">${t.subject}</strong> — ${t.message}</p></div>`;
            })
            .join("");
      }
      refreshTickets();
      supportForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const topic = document.getElementById("support-topic").value;
        const message = document.getElementById("support-message").value.trim();
        if (!topic || !message) {
          alert("Indiquez un sujet et un message.");
          return;
        }
        const labels = {
          wallet: "Wallet / dépôt / retrait",
          swap: "Swap / conversion",
          transfer: "Transfer UEMOA / CEMAC",
          kyc: "KYC / identité",
          security: "Sécurité / 2FA / mot de passe",
          marketplace: "Marketplace",
          other: "Autre"
        };
        const res = await DCS.backend.createTicket(labels[topic] || topic, message);
        if (!res.ok) {
          alert(res.error || "Envoi impossible.");
          return;
        }
        supportForm.reset();
        await refreshTickets();
        alert("Ticket envoyé au support DCS.");
      });
    }

    const logoutBtn = document.getElementById("logout-btn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", async () => {
        const ok = confirm("Voulez-vous vraiment vous déconnecter ?");
        if (!ok) return;
        if (window.DCS && DCS.auth) await DCS.auth.logout();
        else if (DCS.user) DCS.user.loggedIn = false;
        const session = document.getElementById("session-label");
        if (session) session.textContent = "Déconnecté";
        logoutBtn.disabled = true;
        logoutBtn.textContent = "Déconnecté";
        window.location.href = buildSigninHref("");
      });
    }
  }

  function isLoggedIn() {
    /* id suffit : username vide ne doit pas relancer Allow / bloquer le wallet */
    return !!(window.DCS && DCS.user && DCS.user.loggedIn && DCS.user.id);
  }

  /* Pages accessibles sans compte */
  const PUBLIC_PAGES = [
    "signup.html",
    "signin.html",
    "signin-testnet.html",
    "join.html",
    "contact.html",
    "privacy.html",
    "terms.html"
  ];

  function testnetEntryActive() {
    try {
      if (window.DCS && DCS.pi && typeof DCS.pi.isTestnetEntry === "function") {
        return !!DCS.pi.isTestnetEntry();
      }
    } catch (ePi) {}
    try {
      if (window.__dcsTestnetEntry === true) return true;
      if (localStorage.getItem("dcs_testnet_entry") === "1") return true;
      if (sessionStorage.getItem("dcs_testnet_entry") === "1") return true;
      if (
        /damie-crypto-service\.netlify\.app$/i.test(
          String(location.hostname || "")
        )
      ) {
        return true;
      }
    } catch (e) {}
    return false;
  }

  function sandboxModeActive() {
    try {
      if (testnetEntryActive()) return false;
      if (window.DCS && DCS.pi && typeof DCS.pi.useSandbox === "function") {
        return !!DCS.pi.useSandbox();
      }
    } catch (e) {}
    try {
      if (localStorage.getItem("dcs_pi_sandbox") === "1") return true;
      if (window.DCS_CONFIG && DCS_CONFIG.piSandbox === true) return true;
    } catch (e2) {}
    return false;
  }

  function buildSigninHref(nextPage) {
    if (typeof window.__dcsBuildSigninUrl === "function") {
      return window.__dcsBuildSigninUrl(nextPage || "");
    }
    var qs = new URLSearchParams();
    if (nextPage) qs.set("next", nextPage);
    var base =
      testnetEntryActive() || sandboxModeActive()
        ? "signin-testnet.html"
        : "signin.html";
    var s = qs.toString();
    return s ? base + "?" + s : base;
  }

  function normalizePage(name) {
    let p = String(name || "")
      .split("?")[0]
      .split("#")[0]
      .replace(/^\.\//, "")
      .toLowerCase();
    if (!p || p === "/" || p === ".") return "index.html";
    if (p.indexOf("/") >= 0) p = p.split("/").pop() || "index.html";
    if (!/\.html$/i.test(p)) p += ".html";
    return p;
  }

  function isPublicPage(page) {
    const p = normalizePage(page);
    if (PUBLIC_PAGES.includes(p)) return true;
    /* Filet de sécurité Netlify (/signin sans .html, etc.) */
    if (document.getElementById("signin-form") || document.getElementById("signup-form")) return true;
    if (document.getElementById("signup-otp-form")) return true;
    return false;
  }

  function updateAuthNav() {
    const actions = document.querySelector(".header-actions");
    if (!actions) return;
    const toggle = actions.querySelector(".menu-toggle");
    const logged = isLoggedIn();
    const frag = document.createDocumentFragment();
    if (logged) {
      const name = document.createElement("a");
      name.className = "btn btn-outline";
      name.href = "profil.html";
      name.textContent = DCS.user.displayName || DCS.user.email || "Profil";
      name.title = DCS.user.email || "";
      const gold = document.createElement("a");
      gold.className = "btn btn-gold";
      gold.href = "wallet.html";
      gold.textContent = "Wallet";
      frag.appendChild(name);
      frag.appendChild(gold);
    } else if (isEcosystemMode()) {
      /* Bouton manuel Pi Auth (App Studio) — id unique si la page n’en a pas déjà un */
      const signin = document.createElement("button");
      signin.type = "button";
      signin.className = "btn btn-gold";
      signin.id = document.getElementById("pi-login-btn")
        ? "pi-login-btn-header"
        : "pi-login-btn";
      signin.textContent = "Connexion Pi";
      frag.appendChild(signin);
    } else {
      const signin = document.createElement("a");
      signin.className = "btn btn-outline";
      signin.href = "signin.html";
      signin.textContent = "Connexion";
      frag.appendChild(signin);
      const signup = document.createElement("a");
      signup.className = "btn btn-gold";
      signup.href = "signup.html";
      signup.textContent = "Inscription";
      frag.appendChild(signup);
    }
    Array.from(actions.children).forEach((el) => {
      if (!el.classList.contains("menu-toggle")) el.remove();
    });
    if (toggle) actions.insertBefore(frag, toggle);
    else actions.appendChild(frag);

    /* CTAs hero / modules : orienter les invités vers la connexion Pi */
    if (!logged) {
      const authPage = isEcosystemMode()
        ? sandboxModeActive()
          ? "signin-testnet.html"
          : "signin.html"
        : "signup.html";
      document.querySelectorAll(".hero-ctas a.btn-gold, a.module-link").forEach((a) => {
        const href = a.getAttribute("href") || "";
        if (/wallet|swap|transfer|marketplace|parrainage|profil|academy|learning|community/i.test(href)) {
          a.setAttribute(
            "href",
            buildSigninHref(normalizePage(href.split("#")[0] || "index.html"))
          );
        }
      });
      document.querySelectorAll("#main-nav a").forEach((a) => {
        const raw = (a.getAttribute("href") || "").split("#")[0];
        if (!raw) return;
        const href = normalizePage(raw);
        if (isPublicPage(href) || href === "index.html") return;
        if (/\.html$/i.test(href)) {
          a.setAttribute("href", buildSigninHref(href));
        }
      });
    }
    try {
      applyPiListingMode();
    } catch (eListingNav) {}
  }

  function requireAuth(page) {
    const p = normalizePage(page || "index.html");
    if (isPublicPage(p)) return true;
    if (isLoggedIn()) return true;
    /* Ne pas rediriger hors de l’URL ouverte par App Studio / Pi Browser */
    if (isEcosystemMode()) return false;
    const next = encodeURIComponent(p);
    window.location.replace(buildSigninHref(p));
    return false;
  }

  function authNextUrl() {
    const params = new URLSearchParams(location.search);
    const next = params.get("next") || "";
    if (next) {
      const n = normalizePage(next);
      /* Ne jamais envoyer vers l’admin A2U après Allow public */
      if (n === "admin-a2u.html") return "wallet.html";
      if (/^[a-z0-9._-]+\.html$/i.test(n) && !isPublicPage(n)) return n;
    }
    /* Après Allow Pi → wallet sans query (sandbox = config / Pi Browser) */
    return "wallet.html";
  }

  function inPiBrowserShell() {
    try {
      if (document.documentElement.classList.contains("pi-webview")) return true;
      if (document.body && document.body.classList.contains("is-pi-browser")) {
        return true;
      }
      var ua = navigator.userAgent || "";
      if (/PiBrowser|PiNetwork|pinetwork|Pi Browser/i.test(ua)) return true;
      var host = String(location.hostname || "").toLowerCase();
      if (/\.pinet\.com$/i.test(host) || host.indexOf("pinet.com") >= 0) {
        return true;
      }
      /* Doc Pi : Sandbox desktop (sandbox.minepi.com) = shell Pi pour Allow */
      if (
        window.DCS &&
        DCS.pi &&
        typeof DCS.pi.isPiSandboxFrame === "function" &&
        DCS.pi.isPiSandboxFrame()
      ) {
        return true;
      }
      if (/sandbox\.minepi\.com/i.test(String(document.referrer || ""))) {
        return true;
      }
      try {
        var ao = location.ancestorOrigins;
        if (ao && ao.length) {
          for (var i = 0; i < ao.length; i++) {
            if (/sandbox\.minepi\.com/i.test(String(ao[i] || ""))) return true;
          }
        }
      } catch (eAo) {}
      /* Develop / App Studio ouvrent souvent en iframe */
      if (window.parent && window.parent !== window) return true;
      /* SDK prêt = shell Pi même si UA générique */
      if (
        window.Pi &&
        typeof window.Pi.authenticate === "function" &&
        (typeof window.Pi.nativeFeaturesList === "function" ||
          window.__dcsPiReady === true)
      ) {
        return true;
      }
    } catch (eShell) {}
    return false;
  }

  function setPiLoginStatus(text) {
    var el = document.getElementById("pi-login-status");
    if (!el) return;
    el.hidden = false;
    el.style.display = "block";
    el.style.color = "var(--gold-muted)";
    el.style.fontWeight = "500";
    el.textContent = text || "";
    try {
      if (typeof window.__dcsPiLog === "function") {
        window.__dcsPiLog("status", text);
      }
    } catch (eLog) {}
  }

  function showPiLoginError(errEl, msg, soft) {
    /* Jamais de jargon technique ; statut neutre (pas de rouge criard). */
    var text = msg || "Connexion Pi impossible. Réessayez.";
    if (
      /Develop|bandeau|Sandbox|Netlify|Chrome|Pi Utilities|piSandbox|A2U|horizon|txid|uid /i.test(
        text
      )
    ) {
      text = "Connexion Pi impossible. Réessayez.";
    }
    setPiLoginStatus(text);
    var target =
      errEl ||
      document.getElementById("signin-error") ||
      document.getElementById("auth-setup-banner");
    if (target) {
      /* Garder l’élément pour compat, mais style neutre (pas rouge). */
      target.hidden = true;
      target.textContent = "";
    }
    try {
      if (typeof window.__dcsPiLog === "function") {
        window.__dcsPiLog("user-msg", { soft: !!soft, text: text });
      } else {
        console.info("[DCS Pi] user-msg", text);
      }
    } catch (eToast) {}
  }

  /**
   * Exigence Pi officielle (Common Mistakes / SDK) :
   * 1) await Pi.init({ version:"2.0", sandbox })
   * 2) Pi.authenticate(["username","payments","wallet_address"], onIncompletePaymentFound)
   * 3) envoyer accessToken au backend → GET /v2/me
   * En ecosystem / App Studio : AUCUNE navigation (pas d’autre onglet, pas de redirect).
   */
  /**
   * Après Allow Pi : ouvrir l’app (même URL ou accueil).
   * Recharge pour terminer le boot avec session active.
   */
  function enterAppAfterPiAuth() {
    try {
      updateAuthNav();
    } catch (eNav) {}
    /* Anti-boucle : un seul passage après Allow (pas de 2e auth sur wallet) */
    try {
      sessionStorage.setItem("dcs_pi_auth_ok", "1");
      if (sessionStorage.getItem("dcs_pi_just_entered") === "1") {
        sessionStorage.removeItem("dcs_pi_just_entered");
        /* Déjà rechargé une fois : rester et laisser boot charger les soldes */
        return;
      }
      sessionStorage.setItem("dcs_pi_just_entered", "1");
    } catch (eSs) {}
    var next = authNextUrl();
    var here = normalizePage(pageName());
    if (
      here === "signin.html" ||
      here === "signin-testnet.html" ||
      here === "signup.html" ||
      here === "join.html"
    ) {
      window.location.replace(next);
      return;
    }
    if (normalizePage(next) !== here) {
      window.location.replace(next);
      return;
    }
    /* Déjà sur wallet : pas de reload (évite 2e Allow + flash soldes 0) */
    try {
      sessionStorage.removeItem("dcs_pi_just_entered");
    } catch (eClr2) {}
    Promise.resolve()
      .then(function () {
        return DCS.auth && DCS.auth.hydrate ? DCS.auth.hydrate() : null;
      })
      .then(function () {
        return DCS.backend && DCS.backend.loadWallet ? DCS.backend.loadWallet() : null;
      })
      .then(function () {
        try {
          if (typeof renderWallet === "function") renderWallet();
          if (typeof syncWalletSessionHint === "function") syncWalletSessionHint();
          updateAuthNav();
        } catch (eUi) {}
      })
      .catch(function () {});
  }

  async function runPiLoginFlow(errEl, btn, authPromise) {
    if (errEl) {
      errEl.hidden = true;
      errEl.textContent = "";
      errEl.style.color = "";
    }
    if (!window.DCS || !DCS.auth || typeof DCS.auth.loginWithPi !== "function") {
      showPiLoginError(errEl, "Module de connexion non prêt. Rechargez la page.");
      return { ok: false };
    }
    const target =
      btn ||
      document.getElementById("pi-login-btn") ||
      document.getElementById("pi-login-btn-header");
    const prev = target ? target.textContent : "";
    if (target) {
      /* Ne pas disabled — garde le feedback visible et le re-tap possible. */
      target.disabled = false;
      target.textContent = "Connexion Pi…";
    }
    setPiLoginStatus(
      "Demande d’autorisation Pi… Validez Allow dans Pi (peut prendre jusqu’à 1 min)."
    );
    var settled = false;
    var timedOut = false;
    /* Soft nudge à 20s (Allow souvent >15s) ; échec UX seulement à 90s. */
    var softTimer = setTimeout(function () {
      if (settled) return;
      setPiLoginStatus(
        "Toujours en attente de Allow Pi… Validez la fenêtre Pi, ou touchez Réessayer."
      );
      if (target) {
        target.disabled = false;
        target.removeAttribute("disabled");
        target.textContent = "Réessayer";
      }
      try {
        if (typeof window.__dcsPiLog === "function") {
          window.__dcsPiLog("auth-soft-wait", { ms: 20000 });
        }
      } catch (eSoft) {}
    }, 20000);
    var waitTimer = setTimeout(function () {
      if (settled) return;
      timedOut = true;
      setPiLoginStatus(
        "La connexion Pi n’a pas répondu. Vous pouvez réessayer."
      );
      if (target) {
        target.disabled = false;
        target.removeAttribute("disabled");
        target.textContent = "Réessayer";
      }
      try {
        if (typeof window.__dcsPiLog === "function") {
          window.__dcsPiLog("auth-timeout", { ms: 90000 });
        }
      } catch (eW) {}
    }, 90000);
    try {
      const result = await DCS.auth.loginWithPi(authPromise);
      settled = true;
      clearTimeout(softTimer);
      clearTimeout(waitTimer);
      if (!result || !result.ok) {
        var failMsg =
          (result && result.error) ||
          "Connexion Pi impossible. Réessayez.";
        showPiLoginError(errEl, failMsg);
        if (target) {
          target.disabled = false;
          target.textContent = "Réessayer";
        }
        return result || { ok: false };
      }
      /* Succès même si le soft-nudge a affiché « Réessayer » entre-temps. */
      timedOut = false;
      setPiLoginStatus("Connexion enregistrée…");
      try {
        updateAuthNav();
      } catch (eNav) {}
      if (isEcosystemMode()) {
        enterAppAfterPiAuth();
        return { ok: true, entered: true };
      }
      if (btn) {
        window.location.href = authNextUrl();
      }
      return { ok: true };
    } catch (e) {
      settled = true;
      clearTimeout(softTimer);
      clearTimeout(waitTimer);
      showPiLoginError(errEl, (e && e.message) || String(e));
      if (target) {
        target.disabled = false;
        target.textContent = "Réessayer";
      }
      return { ok: false, error: (e && e.message) || String(e) };
    } finally {
      settled = true;
      clearTimeout(softTimer);
      clearTimeout(waitTimer);
      if (target) {
        target.disabled = false;
        target.removeAttribute("disabled");
        /* Succès navigue souvent ailleurs ; sinon laisser Réessayer si timeout dur. */
        if (timedOut) {
          target.textContent = "Réessayer";
        } else if (target.textContent === "Connexion Pi…") {
          target.textContent = prev || "Continuer avec Pi";
        }
      }
    }
  }

  function setupPiLoginButton(errEl) {
    const buttons = [
      document.getElementById("pi-login-btn"),
      document.getElementById("pi-login-btn-header")
    ].filter(Boolean);
    buttons.forEach(function (btn) {
      if (btn.dataset.piLoginBound === "1") return;
      btn.dataset.piLoginBound = "1";
      /* Jamais laisser le bouton disabled (régression #36 : clic mort). */
      try {
        btn.disabled = false;
        btn.removeAttribute("disabled");
      } catch (eEn) {}
      btn.addEventListener("click", function (ev) {
        if (ev && ev.preventDefault) ev.preventDefault();
        try {
          btn.disabled = false;
          btn.removeAttribute("disabled");
          btn.textContent = "Connexion Pi…";
        } catch (eFb) {}
        setPiLoginStatus("Connexion Pi en cours…");
        var host = String(location.hostname || "").toLowerCase();
        var onTestnetSignin =
          /signin-testnet\.html$/i.test(String(location.pathname || "")) ||
          window.__dcsTestnetEntry === true ||
          /damie-crypto-service\.netlify\.app$/i.test(host) ||
          (window.DCS &&
            DCS.pi &&
            DCS.pi.isTestnetEntry &&
            DCS.pi.isTestnetEntry());
        var inSandbox =
          (window.DCS &&
            DCS.pi &&
            typeof DCS.pi.isPiSandboxFrame === "function" &&
            DCS.pi.isPiSandboxFrame()) ||
          false;
        if (
          !onTestnetSignin &&
          !inSandbox &&
          (/netlify\.app$/i.test(host) ||
            host === "appdcs.com" ||
            host === "www.appdcs.com") &&
          !inPiBrowserShell()
        ) {
          showPiLoginError(
            errEl,
            "Ouvrez cette page dans le Pi Browser, puis réessayez."
          );
          try {
            btn.textContent = "Continuer avec Pi";
          } catch (eTxt) {}
          return;
        }
        if (!window.Pi || typeof window.Pi.authenticate !== "function") {
          showPiLoginError(
            errEl,
            "Connexion Pi indisponible. Réessayez dans le Pi Browser."
          );
          try {
            btn.textContent = "Continuer avec Pi";
          } catch (eTxt2) {}
          return;
        }
        var wantSandbox = inSandbox ? true : false;
        if (
          !window.__dcsPiReady ||
          window.__dcsPiInitSandbox !== wantSandbox
        ) {
          try {
            if (window.DCS && DCS.pi && typeof DCS.pi.init === "function") {
              DCS.pi.init(
                inSandbox
                  ? { forceSandbox: true }
                  : { forceNativeAppNetwork: true }
              );
            } else if (typeof window.Pi.init === "function") {
              Promise.resolve(
                window.Pi.init({ version: "2.0", sandbox: wantSandbox })
              )
                .then(function () {
                  window.__dcsPiReady = true;
                  window.__dcsPiInitSandbox = wantSandbox;
                })
                .catch(function () {});
            }
          } catch (eInitRetry) {}
        }
        var started = null;
        try {
          if (onTestnetSignin && window.DCS && DCS.pi && DCS.pi.markTestnetEntry) {
            DCS.pi.markTestnetEntry();
          }
          /*
           * Sign-in Testnet : scopes minimaux doc Pi (username + payments)
           * pour maximiser l’apparition du dialogue Allow.
           * wallet_address reste demandé au retrait.
           */
          var scopes = onTestnetSignin
            ? ["username", "payments"]
            : ["username", "payments", "wallet_address"];
          try {
            if (typeof window.__dcsPiLog === "function") {
              window.__dcsPiLog("authenticate-call", {
                scopes: scopes,
                ready: !!window.__dcsPiReady,
                sandbox: window.__dcsPiInitSandbox,
                host: host,
                build: window.__dcsBuild || "?"
              });
            }
          } catch (eLogA) {}
          setPiLoginStatus("Demande d’autorisation Pi…");
          started = window.Pi.authenticate(scopes, function (payment) {
            try {
              if (
                window.DCS &&
                DCS.pi &&
                typeof DCS.pi.handleIncompletePayment === "function"
              ) {
                return DCS.pi.handleIncompletePayment(payment);
              }
            } catch (eInc) {}
            return Promise.resolve();
          });
          if (started && typeof started.then === "function") {
            started.then(
              function () {
                try {
                  if (typeof window.__dcsPiLog === "function") {
                    window.__dcsPiLog("authenticate-ok");
                  }
                } catch (eOk) {}
              },
              function (errAuth) {
                try {
                  if (typeof window.__dcsPiLog === "function") {
                    window.__dcsPiLog(
                      "authenticate-fail",
                      String((errAuth && errAuth.message) || errAuth)
                    );
                  }
                } catch (eFail) {}
              }
            );
          }
        } catch (eAuth) {
          started = Promise.reject(eAuth);
          try {
            if (typeof window.__dcsPiLog === "function") {
              window.__dcsPiLog("authenticate-throw", String(eAuth));
            }
          } catch (eTh) {}
        }
        runPiLoginFlow(errEl, btn, started);
      });
    });
  }

  /**
   * Au chargement dans Pi Browser : flux SDK officiel, attendu avant le boot UI.
   * Après Allow, enterAppAfterPiAuth ouvre l’app.
   */
  async function maybeAutoPiLogin(errEl) {
    if (!isEcosystemMode()) return { ok: false, skipped: true };
    if (window.__dcsPiAutoAuthStarted) return { ok: false, skipped: true };
    try {
      var qpOk = new URLSearchParams(location.search || "");
      /* Succès Allow Testnet : ne pas relancer ni rediriger vers admin */
      if (qpOk.get("ok") === "1") return { ok: true, already: true, done: true };
      /*
       * Double Allow : après 1er Allow + redirect wallet, ne JAMAIS relancer
       * Pi.authenticate si déjà connecté. force_pi_auth=1 = App Studio seulement.
       */
      if (qpOk.get("force_pi_auth") === "1") {
        /* Un seul Allow forcé — retirer le param pour ne pas reboucler au reload */
        try {
          qpOk.delete("force_pi_auth");
          var qsForce = qpOk.toString();
          history.replaceState(
            {},
            "",
            (location.pathname || "") + (qsForce ? "?" + qsForce : "") + (location.hash || "")
          );
        } catch (eStrip) {}
      } else if (isLoggedIn()) {
        return { ok: true, already: true };
      }
    } catch (eOk) {}
    /* Allow n’apparaît que sur un appui. Authenticate au chargement bloque
       le bouton sur « Connexion Pi… » sans jamais ouvrir la fenêtre. */
    setupPiLoginButton(errEl);
    return { ok: false, skipped: true, waitTap: true };
  }

  /**
   * Empêche les sorties hors site (target=_blank) sans casser le SDK Pi.
   * Pi.authenticate / createPayment peuvent utiliser window.open — ne jamais le neutraliser.
   */
  function blockNewTabsInPi() {
    if (!isEcosystemMode()) return;
    if (window.__dcsBlockNewTabs) return;
    window.__dcsBlockNewTabs = true;
    try {
      document.addEventListener(
        "click",
        function (e) {
          var a = e.target && e.target.closest && e.target.closest("a[href]");
          if (!a) return;
          if (a.getAttribute("target") === "_blank") {
            a.removeAttribute("target");
          }
          var rel = a.getAttribute("rel") || "";
          if (/noopener|noreferrer/i.test(rel) && a.getAttribute("target") === "_blank") {
            e.preventDefault();
          }
        },
        true
      );
    } catch (eClick) {}
  }

  function setupSignup() {
    if (isEcosystemMode()) {
      const form = document.getElementById("signup-form");
      if (form) form.hidden = true;
      const otpForm = document.getElementById("signup-otp-form");
      if (otpForm) otpForm.hidden = true;
      if (isLoggedIn()) {
        /* Ecosystem / App Studio : rester sur l’URL ouverte */
        return;
      }
      const err = document.getElementById("signup-error") || document.getElementById("signin-error");
      setupPiLoginButton(err);
      maybeAutoPiLogin(err);
      return;
    }
    const form = document.getElementById("signup-form");
    const otpForm = document.getElementById("signup-otp-form");
    if (!form || !window.DCS || !DCS.auth) return;
    if (isLoggedIn()) {
      window.location.replace(authNextUrl());
      return;
    }
    const hint = document.getElementById("signup-ref-hint");
    const err = document.getElementById("signup-error");
    const otpErr = document.getElementById("otp-error");
    const otpHint = document.getElementById("otp-sent-hint");
    const setupBanner = document.getElementById("auth-setup-banner");
    const dot1 = document.getElementById("step-dot-1");
    const dot2 = document.getElementById("step-dot-2");

    if (!DCS.auth.isConfigured()) {
      if (setupBanner) {
        setupBanner.hidden = false;
        setupBanner.textContent = DCS.backend.setupMessage();
      }
      form.querySelectorAll("input, button").forEach((el) => {
        el.disabled = true;
      });
    } else if (setupBanner) {
      setupBanner.hidden = true;
    }

    try {
      const ref = localStorage.getItem("dcs_ref");
      const refUser = localStorage.getItem("dcs_ref_user");
      if (hint && ref && ref !== "—") {
        hint.hidden = false;
        hint.textContent =
          "Parrainage actif : code " +
          ref +
          (refUser ? " (@" + refUser + ")" : "") +
          ".";
      }
    } catch (e) {}

    function showError(el, msg) {
      if (!el) return;
      el.hidden = !msg;
      el.textContent = msg || "";
    }

    function setStep(step) {
      if (form) form.hidden = step !== 1;
      if (otpForm) otpForm.hidden = step !== 2;
      if (dot1) dot1.classList.toggle("active", step === 1);
      if (dot2) dot2.classList.toggle("active", step === 2);
    }

    function collectPayload() {
      return {
        firstName: form.querySelector("#su-firstname").value.trim(),
        lastName: form.querySelector("#su-lastname").value.trim(),
        email: form.querySelector("#su-email").value.trim(),
        phone: form.querySelector("#su-phone").value.trim(),
        country: form.querySelector("#su-country").value.trim(),
        password: form.querySelector("#su-password").value
      };
    }

    function showConfirmEmailUi(email) {
      if (otpHint) {
        otpHint.textContent =
          "Un e-mail de confirmation a été envoyé à " +
          email +
          ". Ouvrez-le et cliquez sur le lien, puis connectez-vous.";
      }
      showError(err, "");
      showError(otpErr, "");
      setStep(2);
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      showError(err, "");
      if (!DCS.auth.isConfigured()) {
        showError(err, DCS.backend.setupMessage());
        return;
      }
      const password = form.querySelector("#su-password").value;
      const password2 = form.querySelector("#su-password2").value;
      if (password !== password2) {
        showError(err, "Les mots de passe ne correspondent pas.");
        return;
      }
      if (password.length < 6) {
        showError(err, "Mot de passe : 6 caractères minimum.");
        return;
      }
      const payload = collectPayload();
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Création du compte…";
      }
      const result = await DCS.auth.register(payload);
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Créer mon compte";
      }
      if (!result.ok) {
        showError(err, result.error || "Inscription impossible.");
        return;
      }
      DCS.auth.savePendingSignup(payload);
      if (result.needsOtp) {
        showConfirmEmailUi(payload.email);
        return;
      }
      alert("Compte créé. Bienvenue sur DCS !");
      window.location.href = authNextUrl();
    });

    const resend = document.getElementById("otp-resend");
    if (resend) {
      resend.addEventListener("click", async () => {
        const pending = DCS.auth.getPendingSignup();
        const email = (pending && pending.email) || collectPayload().email;
        if (!email) {
          showError(otpErr, "E-mail manquant.");
          return;
        }
        resend.disabled = true;
        const r = await DCS.auth.resendSignupOtp(email);
        resend.disabled = false;
        if (!r.ok) {
          showError(otpErr, r.error || "Renvoi impossible.");
          return;
        }
        showError(otpErr, "");
        if (otpHint) {
          otpHint.textContent = "Nouvel e-mail de confirmation envoyé à " + email + ".";
        }
      });
    }

    const back = document.getElementById("otp-back");
    if (back) {
      back.addEventListener("click", () => {
        setStep(1);
        showError(otpErr, "");
      });
    }

    const pending = DCS.auth.getPendingSignup();
    if (pending && pending.email) {
      showConfirmEmailUi(pending.email);
    } else {
      setStep(1);
    }
  }

  function setupSignin() {
    const form = document.getElementById("signin-form");
    const err = document.getElementById("signin-error");
    try {
      var qpSign = new URLSearchParams(location.search || "");
      if (qpSign.get("ok") === "1") {
        /* Ancien deep-link succès → wallet */
        window.location.replace("wallet.html");
        return;
      }
    } catch (eOkUi) {}
    if (isLoggedIn() && !sandboxModeActive()) {
      if (isEcosystemMode()) return;
      window.location.replace(authNextUrl());
      return;
    }

    if (isEcosystemMode()) {
      if (form) form.hidden = true;
      const switchEl = document.querySelector(".auth-switch");
      if (switchEl) switchEl.hidden = true;
      setupPiLoginButton(err);
      maybeAutoPiLogin(err);
      const setupBanner = document.getElementById("auth-setup-banner");
      if (setupBanner && window.DCS && DCS.auth && !DCS.auth.isConfigured()) {
        setupBanner.hidden = false;
        setupBanner.textContent = DCS.backend.setupMessage();
      }
      /* Pre-init en fond — ne JAMAIS disabled le bouton (clic mort = régression #36). */
      try {
        var btnPi = document.getElementById("pi-login-btn");
        if (btnPi) {
          btnPi.disabled = false;
          btnPi.removeAttribute("disabled");
          if (!btnPi.textContent || /en cours/i.test(btnPi.textContent)) {
            btnPi.textContent = "Continuer avec Pi";
          }
        }
        var forceNativeInit =
          /signin-testnet\.html$/i.test(String(location.pathname || "")) ||
          window.__dcsTestnetEntry === true ||
          /damie-crypto-service\.netlify\.app$/i.test(
            String(location.hostname || "")
          );
        if (window.DCS && DCS.pi && typeof DCS.pi.init === "function") {
          DCS.pi
            .init(
              forceNativeInit
                ? { forceNativeAppNetwork: true }
                : undefined
            )
            .then(function () {
              if (btnPi) {
                btnPi.disabled = false;
                btnPi.textContent = "Continuer avec Pi";
              }
            })
            .catch(function () {
              if (btnPi) {
                btnPi.disabled = false;
                btnPi.textContent = "Continuer avec Pi";
              }
            });
        }
      } catch (eInitWatch) {}
      return;
    }

    if (!form || !window.DCS || !DCS.auth) return;
    const setupBanner = document.getElementById("auth-setup-banner");
    const params = new URLSearchParams(location.search);
    if (params.get("confirmed") === "1" && err) {
      err.hidden = false;
      err.style.color = "var(--gold-bright)";
      err.textContent =
        "E-mail confirmé. Connectez-vous avec votre mot de passe.";
    }
    if (!DCS.auth.isConfigured()) {
      if (setupBanner) {
        setupBanner.hidden = false;
        setupBanner.textContent = DCS.backend.setupMessage();
      }
      form.querySelectorAll("input, button").forEach((el) => {
        el.disabled = true;
      });
    } else if (setupBanner) {
      setupBanner.hidden = true;
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (err) {
        err.hidden = true;
        err.textContent = "";
      }
      if (!DCS.auth.isConfigured()) {
        if (err) {
          err.hidden = false;
          err.textContent = DCS.backend.setupMessage();
        }
        return;
      }
      const login = form.querySelector("#si-login").value.trim();
      const password = form.querySelector("#si-password").value;
      const btn = form.querySelector('button[type="submit"]');
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Connexion…";
      }
      const result = await DCS.auth.login(login, password);
      if (btn) {
        btn.disabled = false;
        btn.textContent = "Connexion";
      }
      if (!result.ok) {
        if (err) {
          err.hidden = false;
          err.textContent = result.error || "Connexion impossible.";
        }
        return;
      }
      window.location.href = authNextUrl();
    });
  }
  const LANG_LABELS = {
    fr: "Français",
    en: "English",
    pt: "Português",
    ar: "العربية"
  };

  function getSavedLanguage() {
    try {
      return localStorage.getItem("dcs_lang") || (window.DCS && DCS.user && DCS.user.language) || "fr";
    } catch (e) {
      return (window.DCS && DCS.user && DCS.user.language) || "fr";
    }
  }

  function applyLanguage(lang) {
    if (!LANG_LABELS[lang]) lang = "fr";
    if (window.DCS && DCS.user) DCS.user.language = lang;
    try {
      localStorage.setItem("dcs_lang", lang);
    } catch (e) {}
    if (window.DCS && DCS.i18n && typeof DCS.i18n.apply === "function") {
      DCS.i18n.apply(lang);
    } else {
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    }
    /* i18n peut toucher les liens nav : réinjecter les icônes (ex. Marchés) */
    decorateMainNavIllustrations();
    const select = document.getElementById("app-language");
    if (select) select.value = lang;
    const current = document.getElementById("lang-current-value");
    if (current) current.textContent = LANG_LABELS[lang];
    /* Marques figées — jamais traduites ; drapeau Bénin devant LEADER DAMIENNE */
    const leader = (window.DCS && DCS.LEADER_TITLE) || "LEADER DAMIENNE";
    const appName = (window.DCS && DCS.APP_NAME) || "DAMIE CRYPTO SERVICE";
    const leaderHtml =
      '<span class="flag-bj" title="Bénin" aria-label="Drapeau du Bénin"></span><span class="leader-title-text">' +
      leader +
      "</span>";
    document.querySelectorAll("[data-leader-title]").forEach((el) => {
      el.innerHTML = leaderHtml;
      el.setAttribute("translate", "no");
      el.setAttribute("lang", "en");
    });
    document.querySelectorAll(".founder-role").forEach((el) => {
      if (!el.hasAttribute("data-leader-title")) {
        el.setAttribute("data-leader-title", "");
        el.innerHTML = leaderHtml;
      }
      el.setAttribute("translate", "no");
      el.setAttribute("lang", "en");
    });
    document.querySelectorAll("[data-brand-name]").forEach((el) => {
      el.setAttribute("translate", "no");
      el.setAttribute("lang", "en");
      if (
        el.classList.contains("brand-name") ||
        el.classList.contains("hero-kicker") ||
        el.closest(".hero-title")
      ) {
        return;
      }
      el.textContent = appName;
    });
    paintShiningNames(appName);
    /* Preserve founder-footer label start when translated */
    document.querySelectorAll(".founder-footer").forEach((el) => {
      const strong = el.querySelector("strong");
      const leaderEl = el.querySelector("[data-leader-title]");
      if (!strong || !leaderEl) return;
      const prefix =
        window.DCS && DCS.i18n ? DCS.i18n.t("footer.founderLine", lang) + " " : "Fondatrice : ";
      el.innerHTML =
        prefix +
        "<strong>" +
        strong.textContent +
        "</strong> · " +
        leaderEl.outerHTML;
    });
    try {
      applyPiListingMode();
    } catch (eListingApply) {}
  }

  function setupLanguage() {
    applyLanguage(getSavedLanguage());
    try {
      applyPiListingMode();
    } catch (eListingLang) {}

    const select = document.getElementById("app-language");
    const saveBtn = document.getElementById("save-language");
    if (!select) return;

    if (saveBtn) {
      saveBtn.addEventListener("click", async () => {
        const lang = select.value;
        applyLanguage(lang);
        if (window.DCS && DCS.auth && typeof DCS.auth.persistCurrentUser === "function") {
          try {
            await DCS.auth.persistCurrentUser();
          } catch (e) {}
        }
        const msg =
          window.DCS && DCS.i18n
            ? DCS.i18n.savedMessage(lang)
            : lang === "fr"
              ? "Langue enregistrée : Français."
              : "Language saved.";
        alert(msg);
      });
    }

    select.addEventListener("change", () => {
      applyLanguage(select.value);
    });
  }

  function pageName() {
    let p = (location.pathname || "").replace(/\/+$/, "");
    p = p.split("/").pop() || "index.html";
    p = p.split("?")[0].toLowerCase();
    if (!p || p === "/" || p === ".") return "index.html";
    if (!/\.html$/i.test(p)) p += ".html";
    return p;
  }

  function detectPiBrowser() {
    try {
      const ua = navigator.userAgent || "";
      /* Ne pas utiliser !!window.Pi : le SDK charge aussi hors Pi Browser */
      const isPi =
        /PiBrowser|PiNetwork|pinetwork/i.test(ua) ||
        /\.pinet\.com$/i.test(location.hostname) ||
        /pinet\.com/i.test(location.hostname);
      const narrow =
        (window.visualViewport && visualViewport.width < 900) ||
        window.innerWidth < 900 ||
        /Android|iPhone|iPad|Mobile/i.test(ua);
      if (isPi) {
        document.documentElement.classList.add("pi-webview");
        if (document.body) document.body.classList.add("is-pi-browser");
      } else if (narrow) {
        document.documentElement.classList.add("pi-webview");
      }
      document.documentElement.style.width = "100%";
      document.documentElement.style.maxWidth = "100%";
      document.documentElement.style.overflowX = "hidden";
      if (document.body) {
        document.body.style.width = "100%";
        document.body.style.maxWidth = "100%";
        document.body.style.overflowX = "hidden";
        document.body.style.margin = "0";
      }
      if (!document.querySelector("style[data-dcs-overflow-fix]")) {
        const style = document.createElement("style");
        style.setAttribute("data-dcs-overflow-fix", "1");
        style.textContent =
          "input,select,textarea,.form-control,#profile-username,#session-label{min-width:0!important;max-width:100%!important;overflow-wrap:anywhere!important;word-break:break-word!important}" +
          ".btn{justify-content:center!important;text-align:center!important;direction:ltr!important}" +
          "html,body{overflow-x:hidden!important;max-width:100%!important}";
        (document.head || document.documentElement).appendChild(style);
      }
    } catch (e) {}
  }

  function purchaseFeePi() {
    return 0;
  }

  function formatPiAmount(n) {
    const v = Number(n);
    if (!isFinite(v)) return "0 PI";
    return (
      v.toLocaleString("fr-FR", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 8
      }) + " PI"
    );
  }

  function purchaseConfirmText(recipient, amountPi) {
    const amount = Number(amountPi) || 0;
    const fee = purchaseFeePi();
    return (
      "Destinataire : " +
      (recipient || "—") +
      "\nMontant : " +
      formatPiAmount(amount) +
      "\nFrais : " +
      formatPiAmount(fee) +
      "\nTotal : " +
      formatPiAmount(amount + fee)
    );
  }

  function renderPurchaseDetails(el, recipient, amountPi) {
    if (!el) return;
    const amount = Number(amountPi) || 0;
    const fee = purchaseFeePi();
    el.innerHTML =
      '<div class="pi-purchase-row"><span>Destinataire</span><strong>' +
      escapeHtml(recipient || "—") +
      "</strong></div>" +
      '<div class="pi-purchase-row"><span>Montant</span><strong>' +
      escapeHtml(formatPiAmount(amount)) +
      "</strong></div>" +
      '<div class="pi-purchase-row"><span>Frais</span><strong>' +
      escapeHtml(formatPiAmount(fee)) +
      "</strong></div>" +
      '<div class="pi-purchase-row"><span>Total</span><strong>' +
      escapeHtml(formatPiAmount(amount + fee)) +
      "</strong></div>";
  }

  async function setupHomePurchase() {
    const panel = document.getElementById("pi-purchase-panel");
    if (!panel) return;
    const offer = document.getElementById("pi-purchase-offer");
    const details = document.getElementById("pi-purchase-details");
    const btn = document.getElementById("pi-purchase-btn");
    const status = document.getElementById("pi-purchase-status");
    if (!offer || !details || !btn) return;

    let choice = null;
    try {
      if (DCS.backend && typeof DCS.backend.loadListings === "function") {
        await DCS.backend.loadListings();
      }
    } catch (eList) {}
    const listing = (DCS.marketplace || []).find(function (a) {
      if (!a || a.id == null || typeof a.id === "number") return false;
      if (DCS.user && DCS.user.id && String(a.sellerId) === String(DCS.user.id)) return false;
      if (isPurchased(a.id)) return false;
      return true;
    });
    if (listing) {
      choice = {
        kind: "listing",
        id: listing.id,
        title: listing.title || "Article",
        recipient: listing.author || "Vendeur",
        amount: Number(listing.pricePi) || 0
      };
    } else {
      try {
        if (DCS.backend && typeof DCS.backend.loadCourses === "function") {
          await DCS.backend.loadCourses();
        }
      } catch (eCourse) {}
      const course = (DCS.courses || []).find(function (c) {
        return c && c.id && typeof c.id !== "number" && Number(c.pricePi) > 0 && !c.enrolled;
      });
      if (course) {
        choice = {
          kind: "course",
          id: course.id,
          title: course.title || "Cours",
          recipient: "DAMIE CRYPTO SERVICE",
          amount: Number(course.pricePi) || 0
        };
      }
    }

    if (!choice) {
      offer.textContent = "Aucun achat disponible pour le moment.";
      details.innerHTML = "";
      btn.disabled = true;
      btn.textContent = "Indisponible";
      if (status) status.textContent = "";
      return;
    }

    offer.innerHTML =
      "<strong>" +
      escapeHtml(choice.title) +
      "</strong><p class=\"panel-note\" style=\"margin-top:0.4rem\">Paiement en PI COIN.</p>";
    renderPurchaseDetails(details, choice.recipient, choice.amount);
    btn.disabled = false;
    btn.textContent = "Payer";
    btn.onclick = async function () {
      if (!(DCS.user && DCS.user.id && DCS.user.loggedIn)) {
        location.href = "signin.html";
        return;
      }
      btn.disabled = true;
      if (status) status.textContent = "Paiement en cours…";
      let res = null;
      try {
        if (choice.kind === "listing") res = await DCS.backend.buyListing(choice.id);
        else res = await DCS.backend.enrollCourse(choice.id);
      } catch (ePay) {
        res = { ok: false, error: (ePay && ePay.message) || "Paiement impossible." };
      }
      if (!res || !res.ok) {
        btn.disabled = false;
        if (status) status.textContent = (res && res.error) || "Paiement impossible.";
        return;
      }
      const total = choice.amount + purchaseFeePi();
      if (status) {
        status.textContent =
          "Paiement effectué. Destinataire : " +
          choice.recipient +
          ". Total : " +
          formatPiAmount(total) +
          ".";
      }
      btn.textContent = "Payé";
      btn.disabled = true;
      pushTxNotice("Achat en Pi", choice.title + " · " + formatPiAmount(total), "market");
    };
  }

  async function boot() {
    detectPiBrowser();
    blockNewTabsInPi();
    /* ?logout=1 / force_pi_auth=1 : reset flags ; logout réel APRÈS init (jetons sb-*) */
    var wantLogout = false;
    var wantForcePi = false;
    try {
      var qp = new URLSearchParams(location.search || "");
      wantLogout = qp.get("logout") === "1";
      wantForcePi = qp.get("force_pi_auth") === "1";
      if (wantLogout || wantForcePi) {
        window.__dcsPiAutoAuthStarted = false;
        window.__dcsEarlyPiAuthStarted = false;
        window.__dcsEarlyPiAuthInFlight = null;
        window.__dcsPiAuthResult = null;
        try {
          sessionStorage.removeItem("dcs_pi_just_entered");
          sessionStorage.removeItem("dcs_pi_auth_ok");
          sessionStorage.removeItem("dcs_pi_auto_auth");
        } catch (eSs) {}
        if (wantLogout) {
          /* Préserver piSandbox ; retirer logout de l’URL pour éviter re-logout en boucle */
          var keep = new URLSearchParams();
          if (qp.get("piSandbox")) keep.set("piSandbox", qp.get("piSandbox"));
          if (qp.get("sandbox")) keep.set("sandbox", qp.get("sandbox"));
          var pathOnly = location.pathname || "index.html";
          var qKeep = keep.toString();
          history.replaceState({}, "", qKeep ? pathOnly + "?" + qKeep : pathOnly);
        }
      }
    } catch (eForce) {}
    try {
      applyPiListingMode();
    } catch (eListing) {}
    /* Auth Pi immédiatement — avant hydrate (App Studio Verify) — init seulement, pas Allow */
    try {
      if (window.DCS && DCS.pi && typeof DCS.pi.startEarlyPiAuth === "function") {
        DCS.pi.startEarlyPiAuth();
      }
    } catch (eEarlyBoot) {}
    /* Timeouts courts hors wallet ; wallet attend la session réelle */
    var BOOT_WAIT_MS = 3000;
    var pageEarly = pageName();
    var needsFullHydrate =
      pageEarly === "wallet.html" ||
      pageEarly === "swap.html" ||
      pageEarly === "transfer.html" ||
      !!document.getElementById("wallet-assets");
    try {
      if (window.DCS && DCS.backend) {
        if (needsFullHydrate) {
          await DCS.backend.init();
        } else {
          await Promise.race([
            DCS.backend.init(),
            new Promise(function (resolve) {
              setTimeout(resolve, BOOT_WAIT_MS);
            })
          ]);
        }
      }
    } catch (eInit) {}
    if (wantLogout || wantForcePi) {
      try {
        if (window.DCS && DCS.auth && typeof DCS.auth.logout === "function") {
          await DCS.auth.logout().catch(function () {});
        }
      } catch (eLogout2) {}
    }
    try {
      if (window.DCS && DCS.auth) {
        if (needsFullHydrate) {
          await DCS.auth.hydrate();
        } else {
          await Promise.race([
            DCS.auth.hydrate(),
            new Promise(function (resolve) {
              setTimeout(resolve, BOOT_WAIT_MS);
            })
          ]);
        }
      }
    } catch (eHydra) {}
    applyEcosystemCompliance();
    setupNav();
    setupLanguage();
    populateCountrySelects();
    updateAuthNav();
    const page = pageName();
    /*
     * Ne PAS effacer dcs_pi_just_entered ici : enterAppAfterPiAuth + maybeAutoPiLogin
     * s’en servent pour bloquer le 2e Allow après redirect.
     */

    /* Auth Pi avant requireAuth — un seul Allow max */
    if (isEcosystemMode()) {
      const piErrEarly =
        document.getElementById("signin-error") ||
        document.getElementById("signup-error") ||
        null;
      if (!isLoggedIn()) setupPiLoginButton(piErrEarly);
      try {
        var authRes = await maybeAutoPiLogin(piErrEarly);
        if (authRes && authRes.entered) return;
      } catch (eAuto) {}
    }

    if (!requireAuth(page)) {
      if (!isEcosystemMode()) return;
      updateAuthNav();
    }

    if (document.getElementById("ticker-track")) {
      renderTicker();
      startLiveMarkets();
    }

    /* Détection par DOM + nom de page (plus fiable) */
    const isSwap = page === "swap.html" || !!document.getElementById("swap-from");
    const isTransfer = page === "transfer.html" || !!document.getElementById("tr-asset");
    const isWallet = page === "wallet.html" || !!document.getElementById("wallet-assets");
    const isMarket = page === "marketplace.html" || !!document.getElementById("marketplace-list");
    const isRef = page === "parrainage.html" || !!document.getElementById("ref-link");
    const isProfil = page === "profil.html" || !!document.getElementById("profile-user-form");
    const isHome = page === "index.html" || !!document.getElementById("markets-body");
    const isSignup = page === "signup.html" || !!document.getElementById("signup-form");
    const isSignin =
      page === "signin.html" ||
      page === "signin-testnet.html" ||
      (!!document.getElementById("pi-login-btn") && !document.getElementById("signup-form"));

    if (isSignup) setupSignup();
    if (isSignin || document.getElementById("pi-login-btn")) setupSignin();

    if (isHome && document.getElementById("markets-body")) {
      renderPiSpotlight();
      renderMarkets("");
      setupMarketSearch();
      setupHomePurchase();
    }
    if (isWallet) {
      /* Une seule passe solide : hydrate → soldes → render (pas de re-Allow / pas de thrash) */
      try {
        if (DCS.auth && DCS.auth.hydrate) await DCS.auth.hydrate();
      } catch (eHydraWallet) {}
      try {
        await DCS.backend.loadWallet();
        await DCS.backend.loadHistory();
      } catch (e) {}
      setupWalletBalanceToggle();
      renderWallet();
      syncWalletSessionHint();
      if (!isEcosystemMode()) setupDeposit();
      setupPiDeposit();
      setupPiWithdraw();
      if (!isEcosystemMode()) setupDepositRequest();
      const wd = document.getElementById("wallet-deposit");
      const pb = document.getElementById("pi-deposit-btn");
      if (wd) wd.style.display = "";
      if (pb) pb.style.display = "";
      renderHistory();
      try {
        await DCS.backend.loadNotifications();
      } catch (e2) {}
      renderNotifications();
      /* Si hydrate boot était incomplet : 1 reload soldes sans nouvel authenticate */
      try {
        if (DCS.user && DCS.user.id) {
          await DCS.backend.loadWallet();
          renderWallet();
          syncWalletSessionHint();
        }
      } catch (eReload) {}
      try {
        if (!window.__dcsWalletReadyBound) {
          window.__dcsWalletReadyBound = true;
          window.addEventListener("dcs:wallet-ready", function () {
            renderWallet();
            syncWalletSessionHint();
            renderHistory();
          });
        }
      } catch (eListen) {}
    }
    if (isSwap) {
      try {
        await DCS.backend.loadWallet();
      } catch (e) {}
      renderPiSpotlight();
      setupSwap();
      try {
        applyPiListingMode();
      } catch (eListingSwap) {}
    }
    if (isTransfer) {
      try {
        await DCS.backend.loadWallet();
        await DCS.backend.loadHistory();
        await DCS.backend.loadNotifications();
      } catch (e) {}
      setupTransfer();
      renderHistory();
      renderNotifications();
      try {
        applyPiListingMode();
      } catch (eListingTransfer) {}
    }
    if (isMarket) {
      await DCS.backend.loadListings();
      try {
        await DCS.backend.loadMarketplaceMessages();
      } catch (e) {}
      try {
        await refreshSellerDirectory();
      } catch (e) {}
      setupMarketplaceForm();
      setupMarketplaceViews();
      setupSellerReceipts();
      setupSellerProfileModal();
      setCatalogMode(marketFilter.catalogMode || "merchants");
      renderSellers();
      renderMarketplace();
    }
    if (isRef) {
      await DCS.backend.loadReferrals();
      renderReferral();
      setupReferralActions();
    }
    if (isProfil) {
      renderProfile();
      setupProfileForms();
    }
    if (page === "academy.html" || document.getElementById("courses-list")) {
      await DCS.backend.loadCourses();
      renderCourses();
    }
    if (page === "learning.html" || document.getElementById("articles-list")) {
      await DCS.backend.loadArticles();
      renderArticles();
    }
    if (page === "community.html" || document.getElementById("community-feed")) {
      await DCS.backend.loadCommunity();
      renderCommunity();
      setupCommunity();
    }
    if (page === "contact.html" || document.getElementById("contact-ticket-form")) {
      setupContactForm();
    }
  }

  function setupContactForm() {
    const form = document.getElementById("contact-ticket-form");
    if (!form) return;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = (document.getElementById("contact-name") || {}).value || "";
      const email = (document.getElementById("contact-email") || {}).value || "";
      const message = (document.getElementById("contact-message") || {}).value || "";
      if (!message.trim()) {
        alert("Écrivez votre message.");
        return;
      }
      if (!DCS.user || !DCS.user.id) {
        alert("Connectez-vous pour envoyer un message au support, ou utilisez le formulaire Profil.");
        return;
      }
      const subject = "Contact — " + (name.trim() || DCS.user.displayName || "Visiteur");
      const body = (email ? "E-mail : " + email + "\n\n" : "") + message.trim();
      const res = await DCS.backend.createTicket(subject, body);
      if (!res.ok) {
        alert(res.error || "Envoi impossible.");
        return;
      }
      form.reset();
      alert("Message envoyé au support DCS.");
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      boot();
    });
  } else {
    boot();
  }
})();
