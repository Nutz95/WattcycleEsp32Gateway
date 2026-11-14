(function (global) {
  const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
  const MD_RE = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

  function fail(message) {
    const err = new Error(message);
    err.code = "tariff_invalid";
    return err;
  }

  function mdToOrdinal(md) {
    const parts = String(md).split("-");
    return Number(parts[0]) * 100 + Number(parts[1]);
  }

  function windowsOverlap(a, b) {
    const aFrom = mdToOrdinal(a.from);
    const aTo = mdToOrdinal(a.to);
    const bFrom = mdToOrdinal(b.from);
    const bTo = mdToOrdinal(b.to);
    if (aFrom <= aTo && bFrom <= bTo) {
      return aFrom <= bTo && bFrom <= aTo;
    }
    return true;
  }

  function validateIntervals(name, rawIntervals) {
    if (!Array.isArray(rawIntervals) || rawIntervals.length === 0) {
      throw fail("Bande « " + name + " » : au moins un créneau horaire.");
    }
    if (rawIntervals.length > 8) {
      throw fail("Bande « " + name + " » : maximum 8 créneaux.");
    }
    const intervals = [];
    for (let i = 0; i < rawIntervals.length; i += 1) {
      const start = String((rawIntervals[i] || {}).start || "").trim();
      const end = String((rawIntervals[i] || {}).end || "").trim();
      if (!TIME_RE.test(start) || !TIME_RE.test(end)) {
        throw fail("Bande « " + name + " » : horaires HH:MM (00–23).");
      }
      if (start === end) {
        throw fail("Bande « " + name + " » : début et fin identiques interdits.");
      }
      intervals.push({ start: start, end: end });
    }
    return intervals;
  }

  function validateBand(band, bIndex) {
    const name = String(band.name || "").trim();
    if (!name || name.length > 16) {
      throw fail("Bande " + (bIndex + 1) + " : nom requis (max 16 caractères).");
    }
    const rate = Number(band.euroPerKwh);
    if (!Number.isFinite(rate) || rate < 0 || rate > 5) {
      throw fail("Bande « " + name + " » : prix entre 0 et 5 €/kWh.");
    }
    return {
      name: name,
      euroPerKwh: Math.round(rate * 10000) / 10000,
      intervals: validateIntervals(name, band.intervals),
    };
  }

  function validateWindow(win, wIndex, windows) {
    const from = String(win.from || "").trim();
    const to = String(win.to || "").trim();
    if (!MD_RE.test(from) || !MD_RE.test(to)) {
      throw fail("Période " + (wIndex + 1) + " : dates au format MM-JJ (ex. 01-01).");
    }
    if (!Array.isArray(win.bands) || win.bands.length === 0) {
      throw fail("Période " + (wIndex + 1) + " : au moins une bande (HP/HC…).");
    }
    if (win.bands.length > 8) {
      throw fail("Période " + (wIndex + 1) + " : maximum 8 bandes.");
    }
    const bands = [];
    for (let b = 0; b < win.bands.length; b += 1) {
      bands.push(validateBand(win.bands[b] || {}, b));
    }
    const normalized = {
      id: String(win.id || "w" + (wIndex + 1)),
      from: from,
      to: to,
      bands: bands,
    };
    for (let prev = 0; prev < windows.length; prev += 1) {
      if (windowsOverlap(windows[prev], normalized)) {
        throw fail("Les périodes " + (prev + 1) + " et " + (wIndex + 1) + " se chevauchent.");
      }
    }
    return normalized;
  }

  function validateWindowsArray(rawWindows) {
    if (!Array.isArray(rawWindows) || rawWindows.length === 0) {
      throw fail("Ajoutez au moins une période de validité (profil manuel).");
    }
    if (rawWindows.length > 12) {
      throw fail("Maximum 12 périodes de validité.");
    }
    const windows = [];
    for (let w = 0; w < rawWindows.length; w += 1) {
      windows.push(validateWindow(rawWindows[w] || {}, w, windows));
    }
    return windows;
  }

  global.WattcycleTariffValidateWindows = {
    validateWindowsArray: validateWindowsArray,
    fail: fail,
    TIME_RE: TIME_RE,
    MD_RE: MD_RE,
  };
})(window);
