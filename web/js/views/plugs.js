(function (global) {
  function wattsLabel(plug) {
    if (!plug.online) {
      return "offline";
    }
    return Math.round(plug.watts) + " W";
  }

  function todayLabel(plug) {
    if (plug.whToday == null) {
      return "-- Wh today";
    }
    return plug.whToday.toFixed(1) + " Wh today";
  }

  function ensureFeedSelect(bubble, plug) {
    const edit = bubble.querySelector(".plug-bubble-edit");
    if (!edit) return;
    let select = edit.querySelector("[data-plug-feed]");
    if (!select) {
      select = document.createElement("select");
      select.setAttribute("data-plug-feed", "1");
      select.innerHTML =
        '<option value="grid">Fed from grid</option>' +
        '<option value="streamAc">Fed from Stream AC out</option>';
      select.addEventListener("change", function () {
        const id = bubble.getAttribute("data-plug-id");
        fetch("/api/plugs/feed", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: id, feed: select.value }),
        }).then(function (res) {
          if (!res.ok) throw new Error("feed");
          return admin.refresh();
        });
      });
      edit.appendChild(select);
    }
    const feed = plug.feed === "streamAc" ? "streamAc" : "grid";
    if (document.activeElement !== select) {
      select.value = feed;
    }
  }

  function paintMetrics(bubble, plug, title) {
    bubble.querySelector(".plug-bubble-title").textContent = title;
    bubble.querySelector(".plug-bubble-id").textContent = plug.id;
    bubble.querySelector(".plug-bubble-power").textContent = wattsLabel(plug);
    const metrics = bubble.querySelector(".plug-bubble-metrics");
    metrics.innerHTML =
      '<span class="plug-bubble-today"></span><span class="plug-bubble-relay"></span>';
    metrics.querySelector(".plug-bubble-today").textContent = todayLabel(plug);
    metrics.querySelector(".plug-bubble-relay").textContent = plug.output ? "ON" : "OFF";
    bubble.classList.toggle("is-offline", !plug.online);
    bubble.classList.toggle("is-on", !!plug.output && !!plug.online);
    if (plug.authorized) {
      ensureFeedSelect(bubble, plug);
    }
  }

  function gotoHistory(plugId) {
    const tab = document.querySelector('.tab[data-tab="history"]');
    if (tab) {
      tab.click();
    }
    if (global.WattcycleHistoryPlugs && global.WattcycleHistoryPlugs.focusPlug) {
      global.WattcycleHistoryPlugs.focusPlug(plugId);
    }
  }

  const admin = global.WattcycleShellyDeviceAdmin.create({
    listenField: "plug.listen",
    nameFieldPrefix: "plug.name.",
    dataAttr: "data-plug-id",
    apiBase: "/api/plugs",
    paintMetrics: paintMetrics,
    emptyAuthorized: "None yet. Enable listen, then authorize a posting plug.",
    emptyPostingOpen: "Waiting for UDP frames...",
    emptyPostingClosed: "Turn on listen to discover unknown plugs.",
    unavailableText: "Plugs API unavailable on this hub.",
    afterRefresh: function (body) {
      if (global.WattcyclePlugFeeds) {
        global.WattcyclePlugFeeds.remember((body && body.authorized) || []);
      }
    },
    onAuthorizedActions: function (actions, plug) {
      const histBtn = document.createElement("button");
      histBtn.type = "button";
      histBtn.className = "ghost-btn";
      histBtn.textContent = "History";
      histBtn.addEventListener("click", function () {
        gotoHistory(plug.id);
      });
      actions.appendChild(histBtn);
    },
  });

  function bind() {
    admin.bind({
      listen: "plugsListen",
      authorized: "plugsAuthorized",
      posting: "plugsPosting",
    });
  }

  global.WattcyclePlugs = { bind: bind, refresh: admin.refresh };
  global.WattcycleViews = global.WattcycleViews || {};
  global.WattcycleViews.plugs = admin.refresh;
})(window);
