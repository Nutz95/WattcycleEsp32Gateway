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
    global.WattcycleTariffProvidersActions.appendHubButtons(body, api);
    const openCal = document.createElement("button");
    openCal.type = "button";
    openCal.textContent = global.WattcycleTariffTempoCalendar.CALENDAR_LABEL;
    openCal.addEventListener("click", function () {
      api.toggleCalendar();
    });
    body.appendChild(openCal);
    global.WattcycleTariffProvidersActions.appendProviderRows(body, cfg.providers);
    return body;
  }

  global.WattcycleTariffProvidersForm = { render: render };
})(window);
