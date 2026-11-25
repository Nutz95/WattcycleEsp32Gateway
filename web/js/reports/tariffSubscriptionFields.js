(function (global) {
  function appendEnableChecks(body, api) {
    const d = global.WattcycleTariffDom;
    const enableBox = d.el("div", "tariff-enable-list");
    enableBox.appendChild(d.el("h3", null, "Types d’abonnement disponibles"));
    global.WattcycleSubscriptionIds.PROFILE_IDS.forEach(function (id) {
      const label = document.createElement("label");
      label.className = "tariff-check";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = !!api.draft.enabled[id];
      cb.addEventListener("change", function () {
        api.draft.enabled[id] = cb.checked;
        if (!cb.checked && api.draft.activeId === id) {
          const next = global.WattcycleSubscriptionIds.PROFILE_IDS.find(function (pid) {
            return api.draft.enabled[pid];
          });
          api.draft.activeId = next || "manual_hphc";
          if (next) api.draft.enabled[next] = true;
        }
        api.repaint();
        api.emit();
      });
      label.appendChild(cb);
      label.appendChild(
        document.createTextNode(" " + global.WattcycleSubscriptionIds.PROFILE_LABELS[id])
      );
      enableBox.appendChild(label);
    });
    body.appendChild(enableBox);
  }

  function appendActiveSelect(body, api) {
    const d = global.WattcycleTariffDom;
    const active = document.createElement("select");
    global.WattcycleSubscriptionIds.PROFILE_IDS.forEach(function (id) {
      if (!api.draft.enabled[id]) return;
      const opt = document.createElement("option");
      opt.value = id;
      opt.textContent = global.WattcycleSubscriptionIds.PROFILE_LABELS[id];
      if (id === api.draft.activeId) opt.selected = true;
      active.appendChild(opt);
    });
    active.addEventListener("change", function () {
      api.draft.activeId = active.value;
      api.emit();
      api.refreshSummary();
    });
    body.appendChild(d.labeledInput("Abonnement actif (costing)", active));
  }

  function appendTimezoneSelect(body, api) {
    const d = global.WattcycleTariffDom;
    const tz = document.createElement("select");
    global.WattcycleTariffTimezones.TIMEZONES.forEach(function (opt) {
      const o = document.createElement("option");
      o.value = opt.id;
      o.textContent = opt.label;
      if (opt.id === api.draft.timezone) o.selected = true;
      tz.appendChild(o);
    });
    tz.addEventListener("change", function () {
      api.draft.timezone = tz.value;
      api.emit();
    });
    body.appendChild(d.labeledInput("Fuseau", tz));
  }

  function appendKvaSelect(body, api) {
    const d = global.WattcycleTariffDom;
    const kva = document.createElement("select");
    [3, 6, 9, 12, 15, 18, 24, 30, 36].forEach(function (v) {
      const o = document.createElement("option");
      o.value = String(v);
      o.textContent = v + " kVA";
      if (Number(api.draft.powerKva) === v) o.selected = true;
      kva.appendChild(o);
    });
    kva.addEventListener("change", function () {
      api.draft.powerKva = Number(kva.value);
      api.emit();
      api.refreshSummary();
    });
    body.appendChild(d.labeledInput("Puissance souscrite", kva));
  }

  function appendFeeCheckbox(body, api) {
    const feeLabel = document.createElement("label");
    feeLabel.className = "tariff-check";
    const feeCb = document.createElement("input");
    feeCb.type = "checkbox";
    feeCb.checked = !!api.draft.includeSubscriptionFee;
    feeCb.addEventListener("change", function () {
      api.draft.includeSubscriptionFee = feeCb.checked;
      api.emit();
      api.refreshSummary();
    });
    feeLabel.appendChild(feeCb);
    feeLabel.appendChild(
      document.createTextNode(" Inclure l’abonnement (€/jour) dans le coût estimé")
    );
    body.appendChild(feeLabel);
  }

  function appendHcPreset(body, api) {
    const d = global.WattcycleTariffDom;
    const hcPreset = document.createElement("select");
    global.WattcycleHcPresets.PRESETS.forEach(function (preset) {
      const opt = document.createElement("option");
      opt.value = preset.id;
      opt.textContent = preset.label;
      if (preset.id === api.draft.hcPresetId) opt.selected = true;
      hcPreset.appendChild(opt);
    });
    hcPreset.addEventListener("change", function () {
      api.draft.hcPresetId = hcPreset.value;
      const found = global.WattcycleHcPresets.findPreset(hcPreset.value);
      if (found.id !== "custom") {
        global.WattcycleHcPresets.applyPresetToManual(api.draft, found);
      }
      api.repaint();
      api.emit();
    });
    body.appendChild(d.labeledInput("Créneaux HC (manuel / TRV HC-HP)", hcPreset));
  }

  function appendCurrency(body, api) {
    const d = global.WattcycleTariffDom;
    const currency = d.textInput(api.draft.currency, 3, "EUR");
    currency.addEventListener("change", function () {
      api.draft.currency = currency.value.trim().toUpperCase();
      api.emit();
    });
    body.appendChild(d.labeledInput("Devise (ISO)", currency));
  }

  global.WattcycleTariffSubscriptionFields = {
    appendEnableChecks: appendEnableChecks,
    appendActiveSelect: appendActiveSelect,
    appendTimezoneSelect: appendTimezoneSelect,
    appendKvaSelect: appendKvaSelect,
    appendFeeCheckbox: appendFeeCheckbox,
    appendHcPreset: appendHcPreset,
    appendCurrency: appendCurrency,
  };
})(window);
