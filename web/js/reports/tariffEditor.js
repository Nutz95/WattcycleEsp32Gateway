(function (global) {
  let root = null;
  let draft = null;
  let onChange = null;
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

  function ensureSummaryCalendarPanel() {
    let panel = root.querySelector("[data-tempo-cal-panel]");
    if (panel) {
      return panel;
    }
    const d = global.WattcycleTariffDom;
    panel = d.el("div", "tempo-cal-panel");
    panel.setAttribute("data-tempo-cal-panel", "1");
    const status = d.el("p", "hint");
    status.setAttribute("data-tempo-cal-status", "1");
    const host = d.el("div", "tempo-cal-host");
    host.setAttribute("data-tempo-cal-host", "1");
    host.hidden = true;
    panel.appendChild(status);
    panel.appendChild(host);
    const summary = root.querySelector("[data-tariff-summary]");
    if (summary && summary.parentNode) {
      summary.parentNode.insertBefore(panel, summary.nextSibling);
    } else {
      root.appendChild(panel);
    }
    return panel;
  }

  function openSummaryCalendar() {
    const panel = ensureSummaryCalendarPanel();
    const host = panel.querySelector("[data-tempo-cal-host]");
    const status = panel.querySelector("[data-tempo-cal-status]");
    panel.scrollIntoView({ block: "nearest", behavior: "smooth" });
    global.WattcycleTariffTempoCalendar.reveal(host, status, api()).catch(function () {
      // Status line already carries the error.
    });
  }

  function refreshSummary() {
    if (!root) return;
    const host = root.querySelector("[data-tariff-summary]");
    if (host) {
      global.WattcycleTariffSummary.renderSummaryTable(host, ensureDraft(), {
        onOpenCalendar: openSummaryCalendar,
      });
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
    };
  }

  function paint() {
    if (!root) return;
    root.innerHTML = "";
    const cfg = ensureDraft();
    const d = global.WattcycleTariffDom;

    root.appendChild(d.el("h3", null, "Récapitulatif"));
    const summaryHost = d.el("div", "tariff-summary");
    summaryHost.setAttribute("data-tariff-summary", "1");
    root.appendChild(summaryHost);
    global.WattcycleTariffSummary.renderSummaryTable(summaryHost, cfg, {
      onOpenCalendar: openSummaryCalendar,
    });

    const handle = api();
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
