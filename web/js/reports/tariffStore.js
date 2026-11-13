(function (global) {
  const DB_NAME = "wattcycle-tariffs";
  const DB_VERSION = 1;
  const STORE = "config";
  const KEY = "tariffs";

  function defaultConfig() {
    return global.WattcycleSubscriptionMigrate.defaultSubscriptionConfig();
  }

  function openDb() {
    return new Promise(function (resolve, reject) {
      if (!global.indexedDB) {
        reject(new Error("indexedDB_unavailable"));
        return;
      }
      const req = global.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function () {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE);
        }
      };
      req.onsuccess = function () {
        resolve(req.result);
      };
      req.onerror = function () {
        reject(req.error || new Error("idb_open_failed"));
      };
    });
  }

  async function load() {
    try {
      const db = await openDb();
      const value = await new Promise(function (resolve, reject) {
        const tx = db.transaction(STORE, "readonly");
        const req = tx.objectStore(STORE).get(KEY);
        req.onsuccess = function () {
          resolve(req.result || null);
        };
        req.onerror = function () {
          reject(req.error);
        };
      });
      return global.WattcycleSubscriptionMigrate.migrate(value);
    } catch (error) {
      return defaultConfig();
    }
  }

  async function save(config) {
    const db = await openDb();
    await new Promise(function (resolve, reject) {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(config, KEY);
      tx.oncomplete = function () {
        resolve();
      };
      tx.onerror = function () {
        reject(tx.error);
      };
    });
  }

  function exportJson(config) {
    return JSON.stringify(config, null, 2);
  }

  function importJson(text) {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object") {
      throw new Error("JSON invalide.");
    }
    return global.WattcycleTariffValidate.validateConfig(parsed);
  }

  async function saveValidated(config) {
    const clean = global.WattcycleTariffValidate.validateConfig(config);
    await save(clean);
    return clean;
  }

  function costingView(config) {
    return global.WattcycleTariffPricingResolve.costingConfig(config);
  }

  global.WattcycleTariffStore = {
    defaultConfig: defaultConfig,
    load: load,
    save: save,
    saveValidated: saveValidated,
    exportJson: exportJson,
    importJson: importJson,
    costingView: costingView,
  };
})(window);
