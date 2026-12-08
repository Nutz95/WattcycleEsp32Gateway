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

  function periodBuckets(days, periodId) {
    const axis = global.WattcycleReportsChartAxis;
    const daily = (days || []).filter(Boolean);
    if (periodId === "year") {
      return axis.rollupByMonth(
        daily,
        function () {
          return 0;
        },
        function (bag, day) {
          return bag + (Number(day.solarAh) || 0);
        }
      ).map(function (row) {
        return { label: row.label, ah: row.bag };
      });
    }
    return daily.map(function (day) {
      return {
        label: axis.chartAxisLabel(day.date, periodId),
        ah: Number(day.solarAh) || 0,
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

    const buckets = periodBuckets(days, periodId);
    const cats = buckets.map(function (row) {
      return { label: row.label, values: { Ah: row.ah } };
    });
    const cumul = global.WattcycleReportsCumulative
      ? global.WattcycleReportsCumulative.cumulativePositive(
          buckets.map(function (row) {
            return row.ah;
          })
        )
      : [];
    const unit = periodId === "year" ? "month" : "day";
    global.WattcycleReportsBars.drawCategoryBars(document.getElementById("chartRepSolarBars"), cats, {
      bands: ["Ah"],
      bandColors: { Ah: "#38bdf8" },
      legend: true,
      valueLabels: true,
      emptyLabel: "No solar Ah (need CSV with Ah / current)",
      overlay: {
        values: cumul,
        color: "#c084fc",
        label: "Cumul",
      },
    });
    setText(
      "repSolarAhHint",
      "Bars = Ah produced per " +
        unit +
        " (left axis + labels). Purple = period cumul (right axis). Soft-day Solar page uses the live UTC baseline."
    );
  }

  global.WattcycleReportsSolarCharts = {
    renderSolar: renderSolar,
  };
})(window);
