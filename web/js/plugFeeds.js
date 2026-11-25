(function (global) {
  let cache = { authorized: [], feedById: {}, fetchedAt: 0 };
  let inflight = null;

  function feedOf(id) {
    const value = cache.feedById[id];
    if (value === "streamAc" || value === "grid") {
      return value;
    }
    return "unknown";
  }

  function isStreamAc(plugOrId) {
    if (plugOrId && typeof plugOrId === "object") {
      return plugOrId.feed === "streamAc";
    }
    return feedOf(plugOrId) === "streamAc";
  }

  function remember(authorized) {
    const map = {};
    (authorized || []).forEach(function (plug) {
      if (plug && plug.id) {
        map[plug.id] = plug.feed === "streamAc" ? "streamAc" : "grid";
      }
    });
    cache.authorized = Array.isArray(authorized) ? authorized.slice() : [];
    cache.feedById = map;
    cache.fetchedAt = Date.now();
    global.WattcyclePlugFeedById = map;
  }

  function authorized() {
    return cache.authorized.slice();
  }

  function refresh(force) {
    const now = Date.now();
    if (!force && cache.fetchedAt && now - cache.fetchedAt < 2500) {
      return Promise.resolve({
        authorized: authorized(),
        feedById: Object.assign({}, cache.feedById),
      });
    }
    if (inflight) {
      return inflight;
    }
    inflight = fetch("/api/plugs", { credentials: "same-origin", cache: "no-store" })
      .then(function (res) {
        if (!res.ok) {
          throw new Error("plugs " + res.status);
        }
        return res.json();
      })
      .then(function (body) {
        remember(Array.isArray(body.authorized) ? body.authorized : []);
        return {
          authorized: authorized(),
          feedById: Object.assign({}, cache.feedById),
        };
      })
      .catch(function () {
        return {
          authorized: authorized(),
          feedById: Object.assign({}, cache.feedById),
        };
      })
      .finally(function () {
        inflight = null;
      });
    return inflight;
  }

  global.WattcyclePlugFeeds = {
    refresh: refresh,
    feedOf: feedOf,
    isStreamAc: isStreamAc,
    authorized: authorized,
    remember: remember,
  };
})(window);
