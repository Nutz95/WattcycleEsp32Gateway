(function (global) {
  const feeds = global.WattcyclePlugFeeds;

  function fmt(value, suffix, digits) {
    if (value === undefined || value === null || Number.isNaN(value)) {
      return "--" + (suffix ? " " + suffix : "");
    }
    return Number(value).toFixed(digits) + (suffix ? " " + suffix : "");
  }

  function setLink(id, ok, label) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = label;
    el.className = ok ? "ok" : "bad";
  }

  function paintStreamPlugs(authorized) {
    const host = document.getElementById("ac5000StreamPlugList");
    const totalEl = document.getElementById("ac5000PageStreamPlugsW");
    const stream = (authorized || []).filter(feeds.isStreamAc);
    let watts = 0;
    stream.forEach(function (plug) {
      if (plug.online && typeof plug.watts === "number") watts += plug.watts;
    });
    if (totalEl) {
      totalEl.textContent = stream.length ? Math.round(watts) + " W" : "-- W";
      totalEl.className = stream.length ? "ok" : "bad";
    }
    if (!host) return;
    host.replaceChildren();
    if (stream.length === 0) {
      const empty = document.createElement("article");
      empty.innerHTML = "<span>AC out</span><strong>no plugs tagged</strong>";
      host.appendChild(empty);
      return;
    }
    stream.forEach(function (plug) {
      const row = document.createElement("article");
      const name = plug.name || plug.id || "plug";
      const power = !plug.online ? "offline" : Math.round(Number(plug.watts) || 0) + " W";
      row.innerHTML = "<span></span><strong></strong>";
      row.querySelector("span").textContent = name;
      row.querySelector("strong").textContent = power;
      host.appendChild(row);
    });
  }

  function paintAcCore(data) {
    const ac = (data && data.ac5000) || {};
    const gw = (data && data.gateway) || {};
    const link = !!ac.linkFresh || !!gw.ac5000Link;
    const valid = link && !!ac.meterValid;

    const batt = document.getElementById("ac5000PageBatt");
    if (batt) {
      batt.textContent = valid ? fmt(ac.batteryPowerW, "W", 0) : "-- W";
    }

    const summary = document.getElementById("ac5000PageSummary");
    if (summary) {
      if (!link) {
        summary.textContent = ac.error
          ? "Modbus down — " + ac.error
          : "No Modbus link to STREAM AC 5000";
      } else if (!ac.meterValid) {
        summary.textContent = "Linked — waiting for holding registers";
      } else {
        summary.textContent = "Live STREAM via Modbus TCP";
      }
    }

    setLink("ac5000PageLink", link, link ? "fresh" : "stale");
    const soc = document.getElementById("ac5000PageSoc");
    if (soc) {
      soc.textContent = valid ? String(ac.socPercent) + " %" : "--";
      soc.className = valid ? "ok" : "bad";
    }
    const grid = document.getElementById("ac5000PageGrid");
    if (grid) {
      grid.textContent = valid ? fmt(ac.gridPowerW, "W", 0) : "-- W";
      grid.className = valid ? "ok" : "bad";
    }
    const pv = document.getElementById("ac5000PagePv");
    if (pv) {
      pv.textContent = valid ? fmt(ac.pvPowerW, "W", 0) : "-- W";
      pv.className = valid ? "ok" : "bad";
    }
    const load = document.getElementById("ac5000PageLoad");
    if (load) {
      load.textContent = valid ? fmt(ac.consumptionW, "W", 0) : "-- W";
      load.className = valid ? "ok" : "bad";
    }
    const err = document.getElementById("ac5000PageErr");
    if (err) {
      err.textContent = ac.error || "none";
      err.className = ac.error ? "bad" : "ok";
    }
  }

  function renderAc5000(data) {
    paintAcCore(data);
    const view = document.querySelector('.view[data-view="ac5000"]');
    if (view && view.hidden) {
      return;
    }
    feeds.refresh().then(function (plugs) {
      paintStreamPlugs(plugs.authorized);
    });
  }

  global.WattcycleViews = global.WattcycleViews || {};
  global.WattcycleViews.ac5000 = renderAc5000;
})(window);
