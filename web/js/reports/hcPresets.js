(function (global) {
  const PRESETS = [
    {
      id: "22-06",
      label: "22:00 → 06:00 (classique)",
      hc: { start: "22:00", end: "06:00" },
      hp: { start: "06:00", end: "22:00" },
    },
    {
      id: "23-07",
      label: "23:00 → 07:00",
      hc: { start: "23:00", end: "07:00" },
      hp: { start: "07:00", end: "23:00" },
    },
    {
      id: "2330-0730",
      label: "23:30 → 07:30",
      hc: { start: "23:30", end: "07:30" },
      hp: { start: "07:30", end: "23:30" },
    },
    {
      id: "00-08",
      label: "00:00 → 08:00",
      hc: { start: "00:00", end: "08:00" },
      hp: { start: "08:00", end: "00:00" },
    },
    { id: "custom", label: "Personnalisé (éditeur manuel)", hc: null, hp: null },
  ];

  function findPreset(id) {
    const key = String(id || "custom");
    for (let i = 0; i < PRESETS.length; i += 1) {
      if (PRESETS[i].id === key) {
        return PRESETS[i];
      }
    }
    return PRESETS[PRESETS.length - 1];
  }

  function hcIntervalsOf(preset) {
    if (preset && Array.isArray(preset.intervals) && preset.intervals.length) {
      return preset.intervals.slice();
    }
    if (preset && preset.hc && preset.hc.start && preset.hc.end) {
      return [{ start: preset.hc.start, end: preset.hc.end }];
    }
    return [{ start: "22:00", end: "06:00" }];
  }

  function applyPresetToManualWindows(windows, presetId, hpRate, hcRate) {
    const preset = findPreset(presetId);
    if (!preset || preset.id === "custom" || !preset.hc || !preset.hp) {
      return windows;
    }
    const source = Array.isArray(windows) && windows.length > 0 ? windows[0] : null;
    return [
      {
        id: source && source.id ? source.id : "default",
        from: source && source.from ? source.from : "01-01",
        to: source && source.to ? source.to : "12-31",
        bands: [
          {
            name: "HP",
            euroPerKwh: Number.isFinite(hpRate) ? hpRate : 0.2,
            intervals: [{ start: preset.hp.start, end: preset.hp.end }],
          },
          {
            name: "HC",
            euroPerKwh: Number.isFinite(hcRate) ? hcRate : 0.12,
            intervals: [{ start: preset.hc.start, end: preset.hc.end }],
          },
        ],
      },
    ];
  }

  global.WattcycleHcPresets = {
    PRESETS: PRESETS,
    findPreset: findPreset,
    hcIntervalsOf: hcIntervalsOf,
    applyPresetToManualWindows: applyPresetToManualWindows,
  };
})(window);
