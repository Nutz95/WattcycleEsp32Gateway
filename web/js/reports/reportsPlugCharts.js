(function (global) {
  function bandWh(equip, bandName) {
    if (!equip || !equip.byBand) return 0;
    const target = String(bandName).toUpperCase();
    let total = 0;
    Object.keys(equip.byBand).forEach(function (name) {
      const upper = String(name).toUpperCase();
      if (upper === target || upper.endsWith("-" + target)) {
        total += equip.byBand[name].wh || 0;
      }
    });
    return total;
  }

  function render(roll, cost, currency) {
    const cats = (roll.plugs || []).map(function (plug) {
      const equip = cost.byEquipment["plug:" + plug.id] || { byBand: {} };
      return {
        label: plug.name || plug.id,
        values: {
          HP: bandWh(equip, "HP"),
          HC: bandWh(equip, "HC"),
          other: Math.max(
            0,
            (equip.wh || plug.wh || 0) - bandWh(equip, "HP") - bandWh(equip, "HC")
          ),
        },
      };
    });
    global.WattcycleReportsBars.drawCategoryBars(
      document.getElementById("chartRepPlugBars"),
      cats,
      {
        bands: ["HP", "HC", "other"],
        bandColors: global.WattcycleReportsBandColors.hpHcOther,
        legend: true,
        emptyLabel: "No plug energy",
      }
    );
    const slices = (roll.plugs || []).map(function (plug) {
      return { label: plug.name || plug.id, value: plug.wh };
    });
    global.WattcycleReportsPie.drawPie(document.getElementById("chartRepPlugPie"), slices, {
      unit: " Wh",
      digits: 0,
      emptyLabel: "No plug energy",
    });
    void currency;
  }

  global.WattcycleReportsPlugCharts = {
    bandWh: bandWh,
    render: render,
  };
})(window);
