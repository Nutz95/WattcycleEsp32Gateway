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
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: timeZone || "Europe/Paris",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    const parts = fmt.formatToParts(new Date(epochMs));
    const map = {};
    parts.forEach(function (p) {
      map[p.type] = p.value;
    });
    return Number(map.hour) * 60 + Number(map.minute);
  }

  function isHcMinute(minute, hcStart, hcEnd) {
    return inInterval(minute, parseHm(hcStart || "22:00"), parseHm(hcEnd || "06:00"));
  }

  global.WattcycleTariffTimeUtils = {
    parseHm: parseHm,
    inInterval: inInterval,
    localMinute: localMinute,
    isHcMinute: isHcMinute,
  };
})(window);
