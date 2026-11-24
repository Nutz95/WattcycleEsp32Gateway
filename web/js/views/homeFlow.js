(function (global) {
  const FLOW_EPS_W = 3;
  let plugsCache = { authorized: [], fetchedAt: 0 };
  let plugsInflight = null;

  function fmtW(value) {
    if (value === undefined || value === null || Number.isNaN(value)) {
      return "-- W";
    }
    return Math.round(Number(value)) + " W";
  }

  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function setEdge(id, active) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle("active", !!active);
    el.setAttribute("marker-end", "url(#homeFlowArrow)");
  }

  function setLinkNode(id, up) {
    const node = document.getElementById(id);
    if (!node) return;
    node.classList.toggle("link-up", !!up);
    node.classList.toggle("link-down", !up);
  }

  function sumPlugs(authorized) {
    let total = 0;
    (authorized || []).forEach(function (plug) {
      if (plug && plug.online && typeof plug.watts === "number") {
        total += plug.watts;
      }
    });
    return total;
  }

  function paintPlugList(authorized) {
    const host = document.getElementById("homePlugList");
    if (!host) return;
    host.replaceChildren();
    if (!authorized || authorized.length === 0) {
      const empty = document.createElement("article");
      empty.innerHTML = "<span>Plugs</span><strong>none authorized</strong>";
      host.appendChild(empty);
      return;
    }
    authorized.forEach(function (plug) {
      const row = document.createElement("article");
      const name = plug.name || plug.id || "plug";
      const power = !plug.online ? "offline" : Math.round(Number(plug.watts) || 0) + " W";
      row.innerHTML = "<span></span><strong></strong>";
      row.querySelector("span").textContent = name;
      row.querySelector("strong").textContent = power;
      host.appendChild(row);
    });
  }

  function refreshPlugs() {
    const now = Date.now();
    if (plugsCache.fetchedAt && now - plugsCache.fetchedAt < 2500) {
      return Promise.resolve(plugsCache);
    }
    if (plugsInflight) {
      return plugsInflight;
    }
    plugsInflight = fetch("/api/plugs", { credentials: "same-origin" })
      .then(function (res) {
        if (!res.ok) throw new Error("plugs " + res.status);
        return res.json();
      })
      .then(function (body) {
        plugsCache = {
          authorized: Array.isArray(body.authorized) ? body.authorized : [],
          fetchedAt: Date.now(),
        };
        return plugsCache;
      })
      .catch(function () {
        return plugsCache;
      })
      .finally(function () {
        plugsInflight = null;
      });
    return plugsInflight;
  }

  function paintHome(data, plugs) {
    const sm = (data && data.smartMeter) || {};
    const gw = (data && data.gateway) || {};
    const link = !!sm.linkFresh || !!gw.smartMeterLink;
    const gridValid = link && !!sm.powerValid;
    const gridW = gridValid ? Number(sm.gridPowerW) : NaN;
    const plugsW = sumPlugs(plugs.authorized);
    const ac5000W = 0;
    const otherW = gridValid ? gridW - plugsW - ac5000W : NaN;

    const summary = document.getElementById("homeFlowSummary");
    if (summary) {
      const parts = [];
      if (link) parts.push("Smart Meter live");
      if ((plugs.authorized || []).length) parts.push((plugs.authorized || []).length + " plugs");
      parts.push("AC5000 pending");
      summary.textContent = parts.join(" · ");
    }

    setText("homeLblGridW", fmtW(gridValid ? gridW : null));
    setLinkNode("homeNodeGrid", link && !!sm.bleConnected);
    setEdge("homeEdgeGridPlugs", Math.abs(plugsW) > FLOW_EPS_W);
    setText("homeLblPlugsW", fmtW(plugsW));
    setLinkNode("homeNodePlugs", (plugs.authorized || []).some(function (p) {
      return p && p.online;
    }));

    setText("homeLblAc5000W", "soon");
    setEdge("homeEdgeGridAc", false);

    setText("homeLblOtherW", fmtW(Number.isFinite(otherW) ? otherW : null));
    setEdge("homeEdgeGridOther", Number.isFinite(otherW) && Math.abs(otherW) > FLOW_EPS_W);

    const bal = document.getElementById("homeLblBalance");
    if (bal) {
      bal.textContent = Number.isFinite(otherW)
        ? "Other = grid − plugs − AC5000"
        : "";
    }
    paintPlugList(plugs.authorized);
  }

  function renderHome(data) {
    refreshPlugs().then(function (plugs) {
      paintHome(data || {}, plugs);
    });
  }

  global.WattcycleViews = global.WattcycleViews || {};
  global.WattcycleViews.home = renderHome;
})(window);
