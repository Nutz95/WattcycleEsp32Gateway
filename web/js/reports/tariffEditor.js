(function (global) {
  let root = null;
  let draft = null;
  let onChange = null;
  let calendarPanel = null;
  const openState = { subscription: true, providers: false, manual: false };

  function cloneConfig(config) {
    return JSON.parse(JSON.stringify(config));
  }

  function ensureDraft() {
    if (!draft) {
      draft = cloneConfig(global.WattcycleTariffStore.defaultConfig());
    }
    return draft;
  }

  function emit() {
    if (onChange) onChange(cloneConfig(ensureDraft()));
  }

  function toggleCalendar() {
    if (!calendarPanel) {
      return;
    }
    calendarPanel.toggle(api());
  }

  function refreshSummary() {
    if (!root) return;
    const host = root.querySelector("[data-tariff-summary]");
    if (host) {
      global.WattcycleTariffSummary.renderSummaryTable(host, ensureDraft(), toggleCalendar);
    }
  }

  function trackAccordion(details, key) {
    details.addEventListener("toggle", function () {
      openState[key] = details.open;
    });
  }

  function api() {
    return {
      draft: ensureDraft(),
      emit: emit,
      refreshSummary: refreshSummary,
      repaint: paint,
      toggleCalendar: toggleCalendar,
    };
  }

  function paint() {
    if (!root) return;
    root.innerHTML = "";
    const cfg = ensureDraft();
    const d = global.WattcycleTariffDom;
    const handle = api();

    root.appendChild(d.el("h3", null, "Récapitulatif"));
    const summaryHost = d.el("div", "tariff-summary");
    summaryHost.setAttribute("data-tariff-summary", "1");
    root.appendChild(summaryHost);
    calendarPanel = global.WattcycleTariffTempoCalendar.createPanel();
    root.appendChild(calendarPanel.root);
    global.WattcycleTariffSummary.renderSummaryTable(summaryHost, cfg, toggleCalendar);

    const sub = global.WattcycleTariffAccordion.makeAccordion(
      "Abonnements",
      global.WattcycleTariffSubscriptionForm.render(cfg, handle),
      openState.subscription
    );
    trackAccordion(sub, "subscription");
    root.appendChild(sub);

    const prov = global.WattcycleTariffAccordion.makeAccordion(
      "Providers",
      global.WattcycleTariffProvidersForm.render(cfg, handle),
      openState.providers
    );
    trackAccordion(prov, "providers");
    root.appendChild(prov);

    const man = global.WattcycleTariffAccordion.makeAccordion(
      "Profil manuel HC/HP",
      global.WattcycleTariffManualForm.render(handle),
      openState.manual
    );
    trackAccordion(man, "manual");
    root.appendChild(man);
  }

  function resyncCatalogIfPowerMismatch() {
    const cfg = ensureDraft();
    const metaKva = cfg.catalogMeta && Number(cfg.catalogMeta.powerKva);
    if (!metaKva || metaKva === Number(cfg.powerKva)) {
      return;
    }
    global.WattcycleTariffHubSync.pullCatalog(cfg)
      .then(function (next) {
        draft = cloneConfig(next);
        paint();
        emit();
      })
      .catch(function () {
        // Leave mismatch visible in summary until Sync hub succeeds.
      });
  }

  function mount(container, config, changeHandler) {
    root = container;
    draft = cloneConfig(
      global.WattcycleSubscriptionMigrate.migrate(
        config || global.WattcycleTariffStore.defaultConfig()
      )
    );
    onChange = changeHandler;
    paint();
    resyncCatalogIfPowerMismatch();
  }

  function getDraft() {
    return cloneConfig(ensureDraft());
  }

  function setDraft(config) {
    draft = cloneConfig(global.WattcycleSubscriptionMigrate.migrate(config));
    paint();
    emit();
  }

  global.WattcycleTariffEditor = {
    mount: mount,
    getDraft: getDraft,
    setDraft: setDraft,
  };
})(window);
