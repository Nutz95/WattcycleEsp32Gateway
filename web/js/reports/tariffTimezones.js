(function (global) {
  const TIMEZONES = [
    { id: "Europe/Paris", label: "Europe/Paris (France métropolitaine)" },
    { id: "Europe/Brussels", label: "Europe/Brussels" },
    { id: "Europe/Zurich", label: "Europe/Zurich" },
    { id: "Atlantic/Canary", label: "Atlantic/Canary" },
    { id: "Indian/Reunion", label: "Indian/Reunion" },
    { id: "America/Guadeloupe", label: "America/Guadeloupe" },
    { id: "America/Martinique", label: "America/Martinique" },
    { id: "UTC", label: "UTC" },
  ];

  function isKnownTimezone(id) {
    const key = String(id || "");
    for (let i = 0; i < TIMEZONES.length; i += 1) {
      if (TIMEZONES[i].id === key) {
        return true;
      }
    }
    return false;
  }

  global.WattcycleTariffTimezones = {
    TIMEZONES: TIMEZONES,
    /// Alias kept for older editor call sites that still say OPTIONS.
    OPTIONS: TIMEZONES,
    isKnownTimezone: isKnownTimezone,
    DEFAULT: "Europe/Paris",
  };
})(window);
