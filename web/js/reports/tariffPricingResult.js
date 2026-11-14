(function (global) {
  function pack(mode, currency, windows, reason, profileId, extra) {
    const out = {
      mode: mode,
      currency: currency,
      windows: windows,
      reason: reason,
      profileId: profileId,
    };
    if (extra) {
      Object.keys(extra).forEach(function (key) {
        out[key] = extra[key];
      });
    }
    return out;
  }

  function unavailable(currency, windows, reason, profileId) {
    return pack("unavailable", currency, windows, reason, profileId, null);
  }

  function catalog(currency, windows, profileId) {
    return pack("catalog", currency, windows, null, profileId, null);
  }

  function manual(currency, windows) {
    return pack("manual", currency, windows, null, "manual_hphc", null);
  }

  function tempo(currency, windows, rates, byDate, timezone) {
    return pack("tempo", currency, windows, null, "trv_tempo", {
      tempo: {
        ratesByColor: rates,
        byDate: byDate,
        timezone: timezone,
      },
    });
  }

  global.WattcycleTariffPricingResult = {
    unavailable: unavailable,
    catalog: catalog,
    manual: manual,
    tempo: tempo,
  };
})(window);
