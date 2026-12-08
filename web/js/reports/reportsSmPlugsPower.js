(function (global) {
  /// Step-hold sum of all plug power samples for one day (W ≥ 0).
  function totalPowerPoints(plugDay) {
    const plugs = (plugDay && plugDay.plugs) || [];
    const events = [];
    plugs.forEach(function (plug) {
      const id = plug && plug.id ? String(plug.id) : "";
      if (!id) return;
      (plug.points || []).forEach(function (row) {
        if (typeof row.t !== "number" || !Number.isFinite(row.p)) return;
        events.push({ t: row.t, id: id, p: Math.max(0, Number(row.p) || 0) });
      });
    });
    events.sort(function (a, b) {
      if (a.t !== b.t) return a.t - b.t;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
    const lastById = {};
    const out = [];
    let i = 0;
    while (i < events.length) {
      const t = events[i].t;
      while (i < events.length && events[i].t === t) {
        lastById[events[i].id] = events[i].p;
        i += 1;
      }
      let sum = 0;
      Object.keys(lastById).forEach(function (id) {
        sum += lastById[id] || 0;
      });
      out.push({ t: t, v: sum });
    }
    return out;
  }

  function plugDayForDate(plugDays, date) {
    const list = plugDays || [];
    for (let i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].date === date) return list[i];
    }
    return null;
  }

  global.WattcycleReportsSmPlugsPower = {
    totalPowerPoints: totalPowerPoints,
    plugDayForDate: plugDayForDate,
  };
})(window);
