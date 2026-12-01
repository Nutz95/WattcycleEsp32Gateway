/* Browser-side history stores: pack (BMS) + solar (XT369P), up to 24h. */
(function (global) {
  const MAX_AGE_MS = 24 * 60 * 60 * 1000;
  const MAX_POINTS = 2880;
  const PERSIST_EVERY_MS = 15000;

  function loadPersisted(storageKey) {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }

  function downsample(points, targetCount) {
    if (points.length <= targetCount) {
      return points.slice();
    }
    const out = [];
    const lastIndex = points.length - 1;
    for (let i = 0; i < targetCount; i += 1) {
      const index = Math.round((i * lastIndex) / (targetCount - 1));
      out.push(points[index]);
    }
    return out;
  }

  function savePersisted(storageKey, points) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(points));
    } catch (error) {
      const trimmed = downsample(points, Math.floor(MAX_POINTS / 2));
      try {
        localStorage.setItem(storageKey, JSON.stringify(trimmed));
      } catch (ignored) {}
    }
  }

  function prune(points, now) {
    let next = points.filter(function (point) {
      return now - point.t <= MAX_AGE_MS;
    });
    if (next.length > MAX_POINTS) {
      next = downsample(next, MAX_POINTS);
    }
    return next;
  }

  function ensureLoaded(state) {
    if (state.memoryPoints == null) {
      state.memoryPoints = loadPersisted(state.storageKey);
    }
    return state.memoryPoints;
  }

  function pushSample(state, sample) {
    const now = Date.now();
    let points = prune(ensureLoaded(state), now);
    const last = points[points.length - 1];
    if (last && sample.t === last.t) {
      points[points.length - 1] = sample;
    } else {
      points.push(sample);
    }
    points = prune(points, now);
    state.memoryPoints = points;
    if (state.lastPersistMs === 0 || now - state.lastPersistMs >= PERSIST_EVERY_MS) {
      savePersisted(state.storageKey, points);
      state.lastPersistMs = now;
    }
    return points;
  }

  function mergeSamples(state, incoming) {
    if (!Array.isArray(incoming) || incoming.length === 0) {
      return prune(ensureLoaded(state), Date.now());
    }
    const now = Date.now();
    const byTime = new Map();
    prune(ensureLoaded(state), now).forEach(function (sample) {
      if (sample && typeof sample.t === "number") {
        byTime.set(sample.t, Object.assign({}, sample));
      }
    });
    incoming.forEach(function (sample) {
      if (!sample || typeof sample.t !== "number") return;
      const prev = byTime.get(sample.t) || { t: sample.t };
      byTime.set(sample.t, Object.assign(prev, sample));
    });
    let points = Array.from(byTime.values()).sort(function (a, b) {
      return a.t - b.t;
    });
    points = prune(points, now);
    state.memoryPoints = points;
    savePersisted(state.storageKey, points);
    state.lastPersistMs = now;
    return points;
  }

  function replaceAll(state, samples) {
    const now = Date.now();
    const points = prune(
      (samples || []).filter(function (sample) {
        return sample && typeof sample.t === "number";
      }),
      now
    );
    state.memoryPoints = points;
    savePersisted(state.storageKey, points);
    state.lastPersistMs = now;
    return points;
  }

  function clearStore(state) {
    state.memoryPoints = [];
    state.lastPersistMs = 0;
    try {
      localStorage.removeItem(state.storageKey);
    } catch (ignored) {}
    return state.memoryPoints;
  }

  function toPoints(history, key) {
    return (history || [])
      .filter(function (sample) {
        return typeof sample.t === "number" && typeof sample[key] === "number";
      })
      .map(function (sample) {
        return { t: sample.t, v: sample[key] };
      });
  }

  function utcDayStartMs(nowMs) {
    const d = new Date(nowMs);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  }

  /// Rebase cumulative meters so each UTC day starts at 0 (Wh / Ah counters).
  function toDayDeltaPoints(history, key) {
    const samples = (history || [])
      .filter(function (sample) {
        return typeof sample.t === "number" && typeof sample[key] === "number";
      })
      .slice()
      .sort(function (a, b) {
        return a.t - b.t;
      });
    let dayKey = null;
    let baseline = null;
    const out = [];
    samples.forEach(function (sample) {
      const d = new Date(sample.t);
      const keyDay = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
      if (dayKey !== keyDay) {
        dayKey = keyDay;
        baseline = sample[key];
      }
      let value = sample[key] - baseline;
      if (value < 0) {
        baseline = sample[key];
        value = 0;
      }
      out.push({ t: sample.t, v: value });
    });
    return out;
  }

  /// Scalar UTC-day delta (last − first sample today) for live "Today" chips.
  function dayDeltaToday(history, key) {
    const start = utcDayStartMs(Date.now());
    const points = (history || [])
      .filter(function (sample) {
        return (
          sample &&
          typeof sample.t === "number" &&
          sample.t >= start &&
          typeof sample[key] === "number"
        );
      })
      .slice()
      .sort(function (a, b) {
        return a.t - b.t;
      });
    if (points.length === 0) {
      return null;
    }
    const first = points[0][key];
    const last = points[points.length - 1][key];
    const delta = last - first;
    if (Number.isFinite(delta) && delta >= 0) {
      return delta;
    }
    return Number.isFinite(last) ? last : null;
  }

  function createStore(storageKey) {
    const state = {
      storageKey: storageKey,
      memoryPoints: null,
      lastPersistMs: 0,
    };
    return {
      pushSample: function (sample) {
        return pushSample(state, sample);
      },
      mergeSamples: function (incoming) {
        return mergeSamples(state, incoming);
      },
      replaceAll: function (samples) {
        return replaceAll(state, samples);
      },
      all: function () {
        return prune(ensureLoaded(state), Date.now());
      },
      clear: function () {
        return clearStore(state);
      },
      toPoints: toPoints,
      toDayDeltaPoints: toDayDeltaPoints,
      dayDeltaToday: dayDeltaToday,
    };
  }

  global.WattcycleHistory = createStore("wattcycle.history.v3");
  global.WattcycleSolarHistory = createStore("wattcycle.solar.history.v1");
  global.WattcycleEcoflowHistory = createStore("wattcycle.ecoflow.history.v1");
  global.WattcycleSmartMeterHistory = createStore("wattcycle.smartmeter.history.v1");
  global.WattcycleAc5000History = createStore("wattcycle.ac5000.history.v1");
})(window);
