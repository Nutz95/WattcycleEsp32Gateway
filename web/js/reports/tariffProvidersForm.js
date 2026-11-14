(function (global) {
  function render(cfg, api) {
    const d = global.WattcycleTariffDom;
    const body = d.el("div", "tariff-shell");
    body.appendChild(
      d.el(
        "p",
        "hint",
        "Grille €/kWh + abo = Tarif Bleu officiel (CRE, 01/08/2026) côté hub. Couleurs Tempo = calendrier-tempo / api-couleur. Open DPE n’est qu’un secours (souvent périmé). Sync hub lit /api/tempo + /api/tariff-catalog."
      )
    );

    const actions = d.el("div", "tariff-provider-actions");
    const syncBtn = document.createElement("button");
    syncBtn.type = "button";
    syncBtn.textContent = "Sync hub";
    const refreshBtn = document.createElement("button");
    refreshBtn.type = "button";
    refreshBtn.textContent = "Refresh hub";
    const status = d.el("p", "hint", "");
    syncBtn.addEventListener("click", function () {
      status.textContent = "Sync…";
      global.WattcycleTariffHubSync.pullFromHub(api.draft)
        .then(function (next) {
          Object.keys(next).forEach(function (key) {
            api.draft[key] = next[key];
          });
          let line =
            "OK · catalogue " +
            ((next.catalogMeta && next.catalogMeta.fetchedAt) || "—") +
            " · Tempo " +
            ((next.tempoCalendar && next.tempoCalendar.today) || "?") +
            " / " +
            ((next.tempoCalendar && next.tempoCalendar.tomorrow) || "?");
          if (next.catalogMeta && next.catalogMeta.stale) {
            line +=
              " · PÉRIMÉ effet " +
              (next.catalogMeta.effectiveFrom || "?") +
              " (min " +
              (next.catalogMeta.minEffectiveFrom || "?") +
              ")";
          } else if (next.catalogMeta && next.catalogMeta.effectiveFrom) {
            line += " · effet " + next.catalogMeta.effectiveFrom;
          }
          status.textContent = line;
          api.emit();
          api.repaint();
        })
        .catch(function (err) {
          status.textContent = "Échec sync: " + (err && err.message ? err.message : String(err));
        });
    });
    refreshBtn.addEventListener("click", function () {
      status.textContent = "Demande refresh…";
      global.WattcycleTariffHubSync.requestHubRefresh(api.draft)
        .then(function () {
          status.textContent =
            "Refresh demandé (" +
            global.WattcycleTariffHubSync.powerKvaOf(api.draft) +
            " kVA) — attendez ~20 s puis Sync hub.";
        })
        .catch(function (err) {
          status.textContent =
            "Échec refresh: " + (err && err.message ? err.message : String(err));
        });
    });
    actions.appendChild(syncBtn);
    actions.appendChild(refreshBtn);
    body.appendChild(actions);
    body.appendChild(status);
    global.WattcycleTariffTempoCalendar.attachButton(body, api);

    (cfg.providers || []).forEach(function (provider) {
      const row = d.el("div", "tariff-provider-row");
      const en = document.createElement("input");
      en.type = "checkbox";
      en.checked = !!provider.enabled;
      en.disabled = true;
      const enLabel = d.el("label", "tariff-check");
      enLabel.appendChild(en);
      enLabel.appendChild(document.createTextNode(" " + (provider.label || provider.id)));
      row.appendChild(enLabel);
      const url = d.textInput(provider.baseUrl, 200, "https host…");
      url.readOnly = true;
      row.appendChild(d.labeledInput("baseUrl (réf.)", url));
      const prio = d.numberInput(provider.priority, 1, 99, 1);
      prio.disabled = true;
      row.appendChild(d.labeledInput("Priorité", prio));
      body.appendChild(row);
    });
    return body;
  }

  global.WattcycleTariffProvidersForm = { render: render };
})(window);
