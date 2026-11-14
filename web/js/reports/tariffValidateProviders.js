(function (global) {
  const URL_RE = new RegExp("^https?" + ":" + "\\/\\/.+", "i");

  function validateProviders(rawProviders) {
    const fail = global.WattcycleTariffValidateWindows.fail;
    if (!Array.isArray(rawProviders) || rawProviders.length === 0) {
      throw fail("Ajoutez au moins un provider tarifaire.");
    }
    if (rawProviders.length > 8) {
      throw fail("Maximum 8 providers.");
    }
    const providers = [];
    const seen = {};
    for (let i = 0; i < rawProviders.length; i += 1) {
      const row = rawProviders[i] || {};
      const id = String(row.id || "").trim();
      if (!id || id.length > 32) {
        throw fail("Provider " + (i + 1) + " : id requis (max 32).");
      }
      if (seen[id]) {
        throw fail("Provider id dupliqué : " + id);
      }
      seen[id] = true;
      const baseUrl = String(row.baseUrl || "").trim();
      if (!URL_RE.test(baseUrl)) {
        throw fail("Provider « " + id + " » : baseUrl http(s) invalide.");
      }
      const priority = Number(row.priority);
      if (!Number.isFinite(priority) || priority < 1 || priority > 99) {
        throw fail("Provider « " + id + " » : priority 1–99.");
      }
      providers.push({
        id: id,
        kind: String(row.kind || "tempo").slice(0, 32),
        label: String(row.label || id).slice(0, 64),
        baseUrl: baseUrl.replace(/\/$/, ""),
        enabled: !!row.enabled,
        priority: Math.round(priority),
      });
    }
    return providers;
  }

  global.WattcycleTariffValidateProviders = {
    validateProviders: validateProviders,
  };
})(window);
