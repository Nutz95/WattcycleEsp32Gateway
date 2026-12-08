(function () {
  let refreshTimer = null;

  function activateTab(name) {
    const target = document.querySelector('.tab[data-tab="' + name + '"]');
    if (target && target.hidden) {
      return;
    }
    document.querySelectorAll(".tab").forEach(function (tab) {
      tab.classList.toggle("active", tab.getAttribute("data-tab") === name);
    });
    document.querySelectorAll(".view").forEach(function (view) {
      view.hidden = view.getAttribute("data-view") !== name;
    });
    if (window.WattcycleCamera) {
      window.WattcycleCamera.setActive(name === "camera");
    }
    if (name === "account" && window.WattcycleViews && window.WattcycleViews.reloadAccount) {
      window.WattcycleViews.reloadAccount();
    }
    if (name === "plugs" && window.WattcyclePlugs) {
      window.WattcyclePlugs.bind();
    }
    if (name === "smoke" && window.WattcycleSmoke) {
      window.WattcycleSmoke.bind();
    }
    if (name === "reports" && window.WattcycleReports) {
      window.WattcycleReports.bind();
    }
    if (name === "camera") {
      if (refreshTimer) {
        clearInterval(refreshTimer);
        refreshTimer = null;
      }
    } else if (!refreshTimer && document.getElementById("appShell") &&
               !document.getElementById("appShell").hidden) {
      refresh();
      refreshTimer = setInterval(refresh, 2000);
    }
  }

  document.querySelectorAll(".tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      activateTab(tab.getAttribute("data-tab"));
    });
  });

  function gotoFromNode(event) {
    const node = event.target.closest("[data-goto]");
    if (!node || !node.closest("#views")) return;
    activateTab(node.getAttribute("data-goto"));
  }

  document.addEventListener("click", gotoFromNode);
  document.addEventListener("keydown", function (event) {
    if (event.key !== "Enter" && event.key !== " ") return;
    const node = event.target.closest("[data-goto]");
    if (!node) return;
    event.preventDefault();
    activateTab(node.getAttribute("data-goto"));
  });

  async function refresh() {
    try {
      const response = await fetch("/api/telemetry.bin", {
        cache: "no-store",
        credentials: "same-origin"
      });
      if (response.status === 401) {
        if (refreshTimer) {
          clearInterval(refreshTimer);
          refreshTimer = null;
        }
        window.WattcycleAuth.handleUnauthorized();
        return;
      }
      if (!response.ok) {
        throw new Error("HTTP " + response.status);
      }
      const buffer = await response.arrayBuffer();
      const data = window.WattcycleBinary.decodeTelemetry(buffer);
      const push = window.WattcycleTelemetryHistoryPush;
      const packHistory = push.pushPack(data);
      const solarHistory = push.pushSolar(data);
      const ecoflowHistory = push.pushEcoflow(data);
      const smartHistory = push.pushSmartMeter(data);
      const ac5000History = push.pushAc5000 ? push.pushAc5000(data) : [];
      push.paintViews(data, packHistory, solarHistory, ecoflowHistory, smartHistory, ac5000History);
    } catch (error) {
      const summary = document.getElementById("summary");
      if (summary) {
        summary.textContent = "API unreachable: " + error.message;
      }
    }
  }

  const guestTabNames = window.WattcycleGuestTabs || [];

  function applyGuest(active, mask) {
    const banner = document.getElementById("guestBanner");
    if (banner) {
      banner.hidden = !active;
    }
    document.querySelectorAll(".tab").forEach(function (tab) {
      const name = tab.getAttribute("data-tab");
      if (!active || name === "account") {
        tab.hidden = false;
        return;
      }
      // Camera / plugs / smoke stay signed-in-only (not in WattcycleGuestTabs).
      if (name === "camera" || name === "plugs" || name === "smoke") {
        tab.hidden = true;
        return;
      }
      const index = guestTabNames.indexOf(name);
      tab.hidden = index < 0 || ((mask >> index) & 1) === 0;
    });
    if (active) {
      const current = document.querySelector(".tab.active");
      if (!current || current.hidden) {
        const visible = document.querySelector(".tab:not([hidden])");
        if (visible) {
          activateTab(visible.getAttribute("data-tab"));
        }
      }
    }
  }

  async function refreshGuest() {
    if (!window.WattcycleAuth || !window.WattcycleAuth.guest) {
      window.WattcycleGuest.mask = 0;
      applyGuest(false, 0);
      return;
    }
    let mask = 0;
    try {
      const response = await fetch("/api/guest", { cache: "no-store", credentials: "same-origin" });
      if (response.ok) {
        const payload = await response.json();
        if (typeof payload.tabs === "number") {
          mask = payload.tabs;
        }
      }
    } catch (error) {
      mask = 0;
    }
    window.WattcycleGuest.mask = mask;
    applyGuest(true, mask);
  }

  function guestAllows(name) {
    if (!window.WattcycleAuth || !window.WattcycleAuth.guest) {
      return true;
    }
    const api = window.WattcycleGuestTabsApi;
    if (!api || typeof api.maskAllows !== "function") {
      return false;
    }
    return api.maskAllows(window.WattcycleGuest.mask || 0, name);
  }

  window.WattcycleGuest = { refresh: refreshGuest, mask: 0, allows: guestAllows };

  function startDashboard() {
    window.WattcycleAuth.showApp();
    if (!window.WattcycleAuth.guest) {
      activateTab("overview");
    }
    refreshGuest();
    refresh();
    if (refreshTimer) {
      clearInterval(refreshTimer);
    }
    refreshTimer = setInterval(refresh, 2000);
    // Tariff catalog lives in browser IndexedDB; Refresh+Sync hub after login when stale.
    if (window.WattcycleTariffClientBootstrap) {
      window.WattcycleTariffClientBootstrap.runAfterLogin().catch(function () {});
    }
  }

  window.WattcycleAuth.bootstrap(startDashboard);
})();
