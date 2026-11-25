(function (global) {
  function bandCost(equip, bandName) {
    if (!equip || !equip.byBand) return 0;
    const target = String(bandName).toUpperCase();
    let total = 0;
    Object.keys(equip.byBand).forEach(function (name) {
      const upper = String(name).toUpperCase();
      if (upper === target || upper.endsWith("-" + target)) {
        total += equip.byBand[name].cost || 0;
      }
    });
    return total;
  }

  function bandWh(equip, bandName) {
    return global.WattcycleReportsPlugCharts.bandWh(equip, bandName);
  }

  function fill(tbody, roll, cost, currency, fmtWh, fmtCost) {
    if (!tbody) return;
    tbody.innerHTML = "";
    (roll.plugs || []).forEach(function (plug) {
      const equip = cost.byEquipment["plug:" + plug.id] || { wh: 0, cost: 0, byBand: {} };
      const wh = Number.isFinite(equip.wh) && equip.wh > 0 ? equip.wh : plug.wh;
      const avg = wh > 0 ? equip.cost / (wh / 1000) : NaN;
      const stream =
        global.WattcyclePlugFeeds && global.WattcyclePlugFeeds.feedOf
          ? global.WattcyclePlugFeeds.feedOf(plug.id) === "streamAc"
          : false;
      const label = (plug.name || plug.id) + (stream ? " · Stream AC" : "");
      const tr = document.createElement("tr");
      tr.innerHTML =
        "<td>" +
        label +
        "</td><td>" +
        fmtWh(wh) +
        "</td><td>" +
        fmtWh(bandWh(equip, "HP")) +
        "</td><td>" +
        fmtWh(bandWh(equip, "HC")) +
        "</td><td>" +
        fmtCost(bandCost(equip, "HP"), currency) +
        "</td><td>" +
        fmtCost(bandCost(equip, "HC"), currency) +
        "</td><td>" +
        fmtCost(equip.cost, currency) +
        "</td><td>" +
        (Number.isFinite(avg) ? avg.toFixed(3) : "—") +
        "</td>";
      tbody.appendChild(tr);
    });
  }

  global.WattcycleReportsPlugTable = { fill: fill };
})(window);
