(function (global) {
  const FLOW_EPS_W = 3;
  const feeds = global.WattcyclePlugFeeds;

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

  function sumPlugs(authorized, streamAcOnly) {
    let total = 0;
    (authorized || []).forEach(function (plug) {
      if (!plug || !plug.online || typeof plug.watts !== "number") return;
      if (feeds.isStreamAc(plug) !== !!streamAcOnly) return;
      total += plug.watts;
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
      const feed = feeds.isStreamAc(plug) ? "Stream AC" : "Grid";
      const name = (plug.name || plug.id || "plug") + " · " + feed;
      const power = !plug.online ? "offline" : Math.round(Number(plug.watts) || 0) + " W";
      row.innerHTML = "<span></span><strong></strong>";
      row.querySelector("span").textContent = name;
      row.querySelector("strong").textContent = power;
      host.appendChild(row);
    });
  }

  function paintHome(data, plugs) {
    const sm = (data && data.smartMeter) || {};
    const ac = (data && data.ac5000) || {};
    const gw = (data && data.gateway) || {};
    const link = !!sm.linkFresh || !!gw.smartMeterLink;
    const gridValid = link && !!sm.powerValid;
    const gridW = gridValid ? Number(sm.gridPowerW) : NaN;
    const gridPlugsW = sumPlugs(plugs.authorized, false);
    const streamPlugsW = sumPlugs(plugs.authorized, true);
    const acLive = !!ac.linkFresh || !!gw.ac5000Link;
    const acValid = acLive && !!ac.meterValid;
    const ac5000W = acValid ? Number(ac.batteryPowerW) || 0 : 0;
    const otherW = gridValid ? gridW - gridPlugsW - ac5000W : NaN;

    const summary = document.getElementById("homeFlowSummary");
    if (summary) {
      const parts = [];
      if (link) parts.push("Smart Meter live");
      if ((plugs.authorized || []).length) parts.push((plugs.authorized || []).length + " plugs");
      parts.push(acValid ? "EF Stream live" : "EF Stream offline");
      summary.textContent = parts.join(" · ");
    }

    setText("homeLblGridW", fmtW(gridValid ? gridW : null));
    setLinkNode("homeNodeGrid", link && !!sm.bleConnected);
    setEdge("homeEdgeGridPlugs", Math.abs(gridPlugsW) > FLOW_EPS_W);
    setText("homeLblPlugsW", fmtW(gridPlugsW));
    setLinkNode("homeNodePlugs", (plugs.authorized || []).some(function (p) {
      return p && p.online && !feeds.isStreamAc(p);
    }));

    const acLabel = acValid
      ? ac5000W
      : streamPlugsW > FLOW_EPS_W
        ? streamPlugsW
        : null;
    setText("homeLblAc5000W", fmtW(acLabel));
    setLinkNode("homeNodeAc5000", acLive || streamPlugsW > FLOW_EPS_W);
    setEdge(
      "homeEdgeGridAc",
      (acValid && Math.abs(ac5000W) > FLOW_EPS_W) || streamPlugsW > FLOW_EPS_W
    );

    setText("homeLblOtherW", fmtW(Number.isFinite(otherW) ? otherW : null));
    setEdge("homeEdgeGridOther", Number.isFinite(otherW) && Math.abs(otherW) > FLOW_EPS_W);

    const bal = document.getElementById("homeLblBalance");
    if (bal) {
      bal.textContent = Number.isFinite(otherW)
        ? "Other = grid − grid plugs − Stream W · AC plugs " + Math.round(streamPlugsW) + " W"
        : "";
    }
    paintPlugList(plugs.authorized);
  }

  function renderHome(data) {
    feeds.refresh().then(function (plugs) {
      paintHome(data || {}, plugs);
    });
  }

  global.WattcycleViews = global.WattcycleViews || {};
  global.WattcycleViews.home = renderHome;
})(window);
