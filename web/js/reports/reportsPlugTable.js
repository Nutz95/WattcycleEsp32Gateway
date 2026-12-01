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

  function appendCell(tr, text) {
    const td = document.createElement("td");
    td.textContent = text;
    tr.appendChild(td);
  }

  function fill(tbody, roll, cost, currency, fmtWh, fmtCost) {
    if (!tbody) return;
    while (tbody.firstChild) {
      tbody.removeChild(tbody.firstChild);
    }
    (roll.plugs || []).forEach(function (plug) {
      const equip = cost.byEquipment["plug:" + plug.id] || { wh: 0, cost: 0, byBand: {} };
      const wh = Number.isFinite(equip.wh) && equip.wh > 0 ? equip.wh : plug.wh;
      const avg = wh > 0 ? equip.cost / (wh / 1000) : NaN;
      const stream =
        global.WattcyclePlugFeeds && global.WattcyclePlugFeeds.feedOf
          ? global.WattcyclePlugFeeds.feedOf(plug.id) === "streamAc"
          : false;
      const label = (plug.name || plug.id || "") + (stream ? " · Stream AC" : "");
      const tr = document.createElement("tr");
      appendCell(tr, label);
      appendCell(tr, fmtWh(wh));
      appendCell(tr, fmtWh(bandWh(equip, "HP")));
      appendCell(tr, fmtWh(bandWh(equip, "HC")));
      appendCell(tr, fmtCost(bandCost(equip, "HP"), currency));
      appendCell(tr, fmtCost(bandCost(equip, "HC"), currency));
      appendCell(tr, fmtCost(equip.cost, currency));
      appendCell(tr, Number.isFinite(avg) ? avg.toFixed(3) : "—");
      tbody.appendChild(tr);
    });
  }

  global.WattcycleReportsPlugTable = { fill: fill };
})(window);
