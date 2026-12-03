(function (global) {
  const FLOW_EPS_W = 0.5;
  const SVG_NS = "http:" + "//www.w3.org/2000/svg";
  const feeds = global.WattcyclePlugFeeds;
  const streamEdge = global.WattcycleHomeStreamEdge;

  function fmtW(value) {
    if (value === undefined || value === null || Number.isNaN(value)) {
      return "-- W";
    }
    return Math.round(Number(value)) + " W";
  }

  function fmtSigned(prefix, value, valid) {
    if (!valid) return prefix ? prefix + " -- W" : "-- W";
    const n = Math.round(Number(value));
    const body = (n >= 0 ? "+" : "") + n + " W";
    return prefix ? prefix + " " + body : body;
  }

  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function setEdge(id, active, reverse) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle("active", !!active);
    const fwd = el.getAttribute("data-path-fwd");
    const rev = el.getAttribute("data-path-rev");
    if (fwd && rev) {
      el.setAttribute("d", reverse ? rev : fwd);
      el.classList.remove("reverse");
    } else {
      el.classList.toggle("reverse", !!reverse);
    }
    el.setAttribute("marker-end", "url(#homeFlowArrow)");
    el.removeAttribute("marker-start");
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

  function paintChips(hostId, plugs, chipWidth) {
    const host = document.getElementById(hostId);
    if (!host) return;
    while (host.firstChild) host.removeChild(host.firstChild);
    (plugs || []).slice(0, 4).forEach(function (plug, index) {
      const g = document.createElementNS(SVG_NS, "g");
      g.setAttribute("transform", "translate(0," + index * 40 + ")");
      g.setAttribute("class", "flow-chip" + (feeds.isStreamAc(plug) ? " stream-ac" : ""));
      const rect = document.createElementNS(SVG_NS, "rect");
      rect.setAttribute("width", String(chipWidth));
      rect.setAttribute("height", "34");
      rect.setAttribute("rx", "7");
      const label = document.createElementNS(SVG_NS, "text");
      label.setAttribute("x", String(chipWidth / 2));
      label.setAttribute("y", "21");
      label.setAttribute("text-anchor", "middle");
      label.setAttribute("class", "flow-chip-label");
      const name = plug.name || plug.id || "plug";
      const power = !plug.online ? "off" : Math.round(Number(plug.watts) || 0) + " W";
      label.textContent = name + " · " + power;
      if (!plug.online) g.classList.add("offline");
      else if (Math.abs(Number(plug.watts) || 0) > FLOW_EPS_W) g.classList.add("active");
      g.appendChild(rect);
      g.appendChild(label);
      host.appendChild(g);
    });
  }

  function splitPlugs(authorized) {
    const stream = [];
    const grid = [];
    (authorized || []).forEach(function (plug) {
      if (!plug) return;
      if (feeds.isStreamAc(plug)) stream.push(plug);
      else grid.push(plug);
    });
    return { stream: stream, grid: grid };
  }

  function deriveHomeModel(data, plugs) {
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
    const streamSoc = acValid ? Number(ac.socPercent) : NaN;
    const otherRaw = gridValid ? gridW - gridPlugsW : NaN;
    const otherW = Number.isFinite(otherRaw) ? Math.max(0, otherRaw) : NaN;
    const edge = acValid
      ? streamEdge.edgeModel(ac5000W, Number(ac.consumptionW), streamPlugsW)
      : { edgeW: NaN, active: false, injecting: false, acOutW: streamPlugsW };
    const streamLaneActive =
      edge.active ||
      (acValid && Math.abs(ac5000W) > FLOW_EPS_W) ||
      streamPlugsW > FLOW_EPS_W;
    return {
      link: link,
      sm: sm,
      gridValid: gridValid,
      gridW: gridW,
      gridPlugsW: gridPlugsW,
      streamPlugsW: streamPlugsW,
      acLive: acLive,
      acValid: acValid,
      ac5000W: ac5000W,
      streamEdgeW: edge.edgeW,
      streamEdgeActive: edge.active,
      streamLaneActive: streamLaneActive,
      streamInjecting: edge.injecting,
      streamSoc: streamSoc,
      otherRaw: otherRaw,
      otherW: otherW,
      groups: splitPlugs(plugs.authorized),
    };
  }

  function paintHomeSummary(model) {
    const summary = document.getElementById("homeFlowSummary");
    if (!summary) return;
    const parts = [];
    if (model.link) parts.push("Smart Meter live");
    parts.push(model.acValid ? "EF Stream live" : "EF Stream offline");
    if (model.streamInjecting) parts.push("injecting to grid");
    else if (model.streamEdgeActive && model.streamEdgeW < 0) {
      parts.push("UPS importing");
    }
    if (model.streamPlugsW > FLOW_EPS_W) {
      parts.push("AC out " + Math.round(model.streamPlugsW) + " W");
    }
    summary.textContent = parts.join(" · ");
  }

  function paintHomeGridLane(model) {
    const gridPlugsActive =
      Math.abs(model.gridPlugsW) > FLOW_EPS_W || model.groups.grid.length > 0;
    setText("homeLblGridW", fmtW(model.gridValid ? model.gridW : null));
    setLinkNode("homeNodeGrid", model.link && !!model.sm.bleConnected);
    setEdge("homeEdgeGridPlugs", gridPlugsActive, false);
    setText("homeLblPlugsW", fmtW(model.gridPlugsW));
    setLinkNode(
      "homeNodePlugs",
      model.groups.grid.some(function (p) {
        return p && p.online;
      })
    );
    setEdge("homeEdgePlugsChips", model.groups.grid.length > 0, false);
    paintChips("homeGridPlugChips", model.groups.grid, 100);
  }

  function paintHomeStreamLane(model) {
    setText(
      "homeLblStreamSoc",
      Number.isFinite(model.streamSoc) ? Math.round(model.streamSoc) + "%" : "--%"
    );
    setText("homeLblAc5000W", fmtSigned("batt", model.ac5000W, model.acValid));
    setText("homeLblStreamPlugsW", "AC " + Math.round(model.streamPlugsW) + " W");
    setText(
      "homeLblStreamEdgeW",
      fmtSigned("", model.streamEdgeW, model.acValid && Number.isFinite(model.streamEdgeW))
    );
    const edgeLbl = document.getElementById("homeLblStreamEdgeW");
    if (edgeLbl) {
      edgeLbl.classList.toggle("flow-balance-pos", model.streamInjecting);
      edgeLbl.classList.toggle(
        "flow-balance-neg",
        model.streamEdgeActive && model.streamEdgeW < 0
      );
    }
    setLinkNode("homeNodeAc5000", model.acLive || model.streamPlugsW > FLOW_EPS_W);
    // reverse=true → Stream→Grid (injection); fwd = Grid→Stream
    setEdge("homeEdgeGridAc", model.streamLaneActive, model.streamInjecting);
    setEdge("homeEdgeStreamPlugs", model.groups.stream.length > 0, false);
    paintChips("homeStreamPlugChips", model.groups.stream, 116);
  }

  function paintHomeOther(model) {
    setText("homeLblOtherW", fmtW(Number.isFinite(model.otherW) ? model.otherW : null));
    setEdge("homeEdgeGridOther", Number.isFinite(model.otherW) && model.otherW > FLOW_EPS_W, false);
    const hint = document.getElementById("homeFlowHint");
    if (!hint) return;
    if (!Number.isFinite(model.otherRaw)) {
      hint.textContent =
        "Grid = Smart Meter. Stream↔Grid edge = −batt − AC (+ inject). Other = SM − grid plugs (min 0).";
    } else if (model.otherRaw < 0) {
      hint.textContent =
        "Other floored at 0 W (SM − plugs = " +
        Math.round(model.otherRaw) +
        " W). Stream↔Grid arrow follows batt−AC balance.";
    } else {
      hint.textContent =
        "Other = unmetered import " +
        Math.round(model.otherW) +
        " W. Edge label is Stream↔Grid (+ inject / − UPS import).";
    }
  }

  function paintHome(data, plugs) {
    const model = deriveHomeModel(data, plugs);
    paintHomeSummary(model);
    paintHomeGridLane(model);
    paintHomeStreamLane(model);
    paintHomeOther(model);
  }

  function renderHome(data) {
    feeds.refresh().then(function (plugs) {
      paintHome(data || {}, plugs);
    });
  }

  global.WattcycleViews = global.WattcycleViews || {};
  global.WattcycleViews.home = renderHome;
})(window);
