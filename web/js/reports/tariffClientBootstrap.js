(function (global) {
  let followUpTimer = null;
  let bootstrapped = false;
  let inFlight = null;

  function notifyReports(config) {
    if (global.WattcycleReports && global.WattcycleReports.onTariffsUpdated) {
      global.WattcycleReports.onTariffsUpdated(config);
    }
  }

  function scheduleFollowUp(resyncMs) {
    if (!(resyncMs > 0) || !global.WattcycleTariffHubSync) return;
    if (followUpTimer) {
      global.clearTimeout(followUpTimer);
    }
    followUpTimer = global.setTimeout(function () {
      followUpTimer = null;
      global.WattcycleTariffStore
        .load()
        .then(function (cfg) {
          return global.WattcycleTariffHubSync.pullFromHub(cfg);
        })
        .then(function (next) {
          return global.WattcycleTariffStore.saveValidated(next);
        })
        .then(function (saved) {
          notifyReports(saved);
        })
        .catch(function () {
          // Hub still refreshing or offline — keep IndexedDB copy.
        });
    }, resyncMs);
  }

  async function doBootstrap(opts) {
    const local = await global.WattcycleTariffStore.load();
    const result = await global.WattcycleTariffHubSync.bootstrapClientCatalog(local, opts);
    const saved = await global.WattcycleTariffStore.saveValidated(result.config);
    bootstrapped = true;
    notifyReports(saved);
    scheduleFollowUp(result.resyncMs);
    return saved;
  }

  /// Signed-in only: Refresh (if needed) + Sync hub catalog into browser IndexedDB.
  function runAfterLogin(options) {
    const opts = options || {};
    if (global.WattcycleAuth && global.WattcycleAuth.guest) {
      return Promise.resolve(null);
    }
    if (!global.WattcycleTariffStore || !global.WattcycleTariffHubSync) {
      return Promise.resolve(null);
    }
    if (bootstrapped && !opts.force) {
      return Promise.resolve(null);
    }
    if (inFlight) {
      return inFlight;
    }
    inFlight = doBootstrap(opts).then(
      function (saved) {
        inFlight = null;
        return saved;
      },
      function (err) {
        inFlight = null;
        throw err;
      }
    );
    return inFlight;
  }

  global.WattcycleTariffClientBootstrap = {
    runAfterLogin: runAfterLogin,
  };
})(window);
