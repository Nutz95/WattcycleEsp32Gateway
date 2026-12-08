(function (global) {
  function parseHm(text) {
    const parts = String(text || "0:0").split(":");
    return (Number(parts[0]) || 0) * 60 + (Number(parts[1]) || 0);
  }

  function inInterval(minute, start, end) {
    if (start === end) return true;
    if (start < end) return minute >= start && minute < end;
    return minute >= start || minute < end;
  }

  function localMinute(epochMs, timeZone) {
    return localClock(epochMs, timeZone).minute;
  }

  function localClock(epochMs, timeZone) {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: timeZone || "Europe/Paris",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    const parts = fmt.formatToParts(new Date(epochMs));
    const map = {};
    parts.forEach(function (p) {
      map[p.type] = p.value;
    });
    const wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    return {
      ymd:
        map.year +
        "-" +
        String(map.month).padStart(2, "0") +
        "-" +
        String(map.day).padStart(2, "0"),
      minute: Number(map.hour) * 60 + Number(map.minute),
      dow: Object.prototype.hasOwnProperty.call(wd, map.weekday) ? wd[map.weekday] : 0,
    };
  }

  function isHcMinute(minute, hcStart, hcEnd) {
    return inInterval(minute, parseHm(hcStart || "22:00"), parseHm(hcEnd || "06:00"));
  }

  global.WattcycleTariffTimeUtils = {
    parseHm: parseHm,
    inInterval: inInterval,
    localMinute: localMinute,
    localClock: localClock,
    isHcMinute: isHcMinute,
  };
})(window);
