(function (global) {
  function render(cfg, api) {
    const d = global.WattcycleTariffDom;
    const body = d.el("div", "tariff-shell");
    body.appendChild(
      d.el(
        "p",
        "hint",
        "Cochez les types à comparer. L’abonnement actif pilote le costing. Le preset HC ne change que les horaires du profil manuel."
      )
    );

    const enableBox = d.el("div", "tariff-enable-list");
    global.WattcycleSubscriptionIds.PROFILE_IDS.forEach(function (id) {
      const label = d.el("label", "tariff-check");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = !!(cfg.enabled && cfg.enabled[id]);
      input.addEventListener("change", function () {
        api.draft.enabled[id] = input.checked;
        if (!api.draft.enabled[api.draft.activeId]) {
          api.draft.activeId = "manual_hphc";
          api.draft.enabled.manual_hphc = true;
        }
        api.repaint();
        api.emit();
      });
      label.appendChild(input);
      label.appendChild(
        document.createTextNode(" " + global.WattcycleSubscriptionIds.PROFILE_LABELS[id])
      );
      enableBox.appendChild(label);
    });
    body.appendChild(enableBox);

    const active = document.createElement("select");
    global.WattcycleSubscriptionIds.PROFILE_IDS.forEach(function (id) {
      if (!(cfg.enabled && cfg.enabled[id])) return;
      const opt = document.createElement("option");
      opt.value = id;
      opt.textContent = global.WattcycleSubscriptionIds.PROFILE_LABELS[id];
      if (id === cfg.activeId) opt.selected = true;
      active.appendChild(opt);
    });
    active.addEventListener("change", function () {
      api.draft.activeId = active.value;
      api.emit();
      api.refreshSummary();
    });
    body.appendChild(d.labeledInput("Abonnement actif", active));

    const tz = document.createElement("select");
    global.WattcycleTariffTimezones.TIMEZONES.forEach(function (zone) {
      const opt = document.createElement("option");
      opt.value = zone.id;
      opt.textContent = zone.label;
      if (zone.id === cfg.timezone) opt.selected = true;
      tz.appendChild(opt);
    });
    tz.addEventListener("change", function () {
      api.draft.timezone = tz.value;
      api.emit();
      api.refreshSummary();
    });
    body.appendChild(d.labeledInput("Fuseau horaire", tz));

    const kva = document.createElement("select");
    [3, 6, 9, 12, 15, 18, 24, 30, 36].forEach(function (value) {
      const opt = document.createElement("option");
      opt.value = String(value);
      opt.textContent = value + " kVA";
      if (value === cfg.powerKva) opt.selected = true;
      kva.appendChild(opt);
    });
    const kvaStatus = d.el("p", "hint", "");
    kva.addEventListener("change", function () {
      api.draft.powerKva = Number(kva.value);
      api.emit();
      kvaStatus.textContent = "Mise à jour catalogue " + api.draft.powerKva + " kVA…";
      global.WattcycleTariffHubSync.pullCatalog(api.draft)
        .then(function (next) {
          Object.keys(next).forEach(function (key) {
            api.draft[key] = next[key];
          });
          kvaStatus.textContent =
            "Catalogue " +
            api.draft.powerKva +
            " kVA · abo Base " +
            ((next.profiles.trv_base && next.profiles.trv_base.feePerMonth) || "—") +
            " €/mois";
          api.emit();
          api.repaint();
          api.refreshSummary();
        })
        .catch(function (err) {
          kvaStatus.textContent =
            "Échec maj catalogue: " + (err && err.message ? err.message : String(err));
          api.refreshSummary();
        });
    });
    body.appendChild(d.labeledInput("Puissance souscrite", kva));
    body.appendChild(kvaStatus);

    const fee = document.createElement("input");
    fee.type = "checkbox";
    fee.checked = !!cfg.includeSubscriptionFee;
    fee.addEventListener("change", function () {
      api.draft.includeSubscriptionFee = fee.checked;
      api.emit();
      api.refreshSummary();
    });
    const feeLabel = d.el("label", "tariff-check");
    feeLabel.appendChild(fee);
    feeLabel.appendChild(
      document.createTextNode(" Inclure l’abonnement €/mois (ligne séparée au comparatif)")
    );
    body.appendChild(feeLabel);

    const preset = document.createElement("select");
    global.WattcycleHcPresets.PRESETS.forEach(function (row) {
      const opt = document.createElement("option");
      opt.value = row.id;
      opt.textContent = row.label;
      if (row.id === cfg.hcPresetId) opt.selected = true;
      preset.appendChild(opt);
    });
    preset.addEventListener("change", function () {
      api.draft.hcPresetId = preset.value;
      if (preset.value !== "custom") {
        const windows = api.draft.profiles.manual_hphc.windows;
        const bands = windows[0] && windows[0].bands;
        const hpRate = bands && bands[0] ? bands[0].euroPerKwh : 0.2;
        const hcRate = bands && bands[1] ? bands[1].euroPerKwh : 0.12;
        api.draft.profiles.manual_hphc.windows = global.WattcycleHcPresets.applyPresetToManualWindows(
          windows,
          preset.value,
          hpRate,
          hcRate
        );
        api.repaint();
      }
      api.emit();
      api.refreshSummary();
    });
    body.appendChild(d.labeledInput("Preset plages HC/HP (profil manuel)", preset));
    body.appendChild(
      d.el(
        "p",
        "hint",
        "Preset = horaires manuels. Actif Manuel + preset 23:30→07:30 → Reports utilise tes €/kWh manuels sur ces plages. Actif TRV sans catalogue sync → costing indisponible (voir Récap)."
      )
    );

    const currency = d.textInput(cfg.currency || "EUR", 3, "EUR");
    currency.addEventListener("change", function () {
      api.draft.currency = currency.value.trim().toUpperCase();
      api.emit();
    });
    body.appendChild(d.labeledInput("Devise (ISO)", currency));
    return body;
  }

  global.WattcycleTariffSubscriptionForm = { render: render };
})(window);
