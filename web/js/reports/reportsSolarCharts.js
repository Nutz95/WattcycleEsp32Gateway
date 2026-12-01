(function (global) {
  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function fmtAh(ah) {
    if (!Number.isFinite(ah)) return "—";
    if (Math.abs(ah) >= 100) return ah.toFixed(1) + " Ah";
    return ah.toFixed(3) + " Ah";
  }

  function buildAhCategories(days, periodId) {
    const daily = (days || []).filter(Boolean);
    if (periodId === "year") {
      const byMonth = {};
      daily.forEach(function (day) {
        const key = global.WattcycleReportsChartAxis.monthKey(day.date);
        if (!byMonth[key]) byMonth[key] = 0;
        byMonth[key] += Number(day.solarAh) || 0;
      });
      return Object.keys(byMonth)
        .sort()
        .map(function (key) {
          return {
            label: key.slice(5, 7),
            values: { Ah: byMonth[key] },
          };
        });
    }
    return daily.map(function (day) {
      return {
        label: global.WattcycleReportsChartAxis.chartAxisLabel(day.date, periodId),
        values: { Ah: Number(day.solarAh) || 0 },
      };
    });
  }

  function dayAhPoints(day) {
    const samples = (day && day.solarPoints) || [];
    if (global.WattcycleSolarHistory && global.WattcycleSolarHistory.toDayDeltaPoints) {
      return global.WattcycleSolarHistory.toDayDeltaPoints(samples, "ah");
    }
    return samples
      .filter(function (row) {
        return typeof row.t === "number" && Number.isFinite(row.ah);
      })
      .map(function (row) {
        return { t: row.t, v: row.ah };
      });
  }

  function setFigureVisible(id, visible) {
    const canvas = document.getElementById(id);
    if (!canvas) return;
    const figure = canvas.closest("figure");
    if (figure) figure.hidden = !visible;
  }

  function renderSolar(roll, periodId) {
    const days = (roll && roll.days) || [];
    setText("repSolarAhTotal", fmtAh(roll && roll.solarAh));
    const isDay = periodId === "day";
    setFigureVisible("chartRepSolarBars", !isDay);
    setFigureVisible("chartRepSolarDayAh", isDay);

    if (isDay) {
      const day = days.filter(Boolean)[0];
      const points = dayAhPoints(day);
      if (global.WattcycleCharts && global.WattcycleCharts.drawSeries) {
        global.WattcycleCharts.drawSeries(
          document.getElementById("chartRepSolarDayAh"),
          [{ name: "Ah today", color: "#38bdf8", points: points }],
          {
            unit: "Ah",
            yDigits: 3,
            legend: day ? "Capacity day " + day.date + " (UTC)" : "Capacity day",
          }
        );
      }
      setText("repSolarAhHint", "Day curve = XT369P Ah counter rebased to 0 at UTC midnight.");
      return;
    }

    const cats = buildAhCategories(days, periodId);
    global.WattcycleReportsBars.drawCategoryBars(document.getElementById("chartRepSolarBars"), cats, {
      bands: ["Ah"],
      bandColors: { Ah: "#38bdf8" },
      legend: true,
      emptyLabel: "No solar Ah (need CSV with Ah / current)",
    });
    setText(
      "repSolarAhHint",
      "Bars = Ah produced per " +
        (periodId === "year" ? "month" : "day") +
        " from XT369P capacity (preferred over Wh under varying V)."
    );
  }

  global.WattcycleReportsSolarCharts = {
    renderSolar: renderSolar,
  };
})(window);
