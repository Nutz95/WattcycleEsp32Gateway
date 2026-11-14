(function (global) {
  function render(cfg, api) {
    void cfg;
    const d = global.WattcycleTariffDom;
    const f = global.WattcycleTariffSubscriptionFields;
    const body = d.el("div", "tariff-shell");
    body.appendChild(
      d.el(
        "p",
        "hint",
        "Choisissez les offres visibles et l’abonnement actif pour le costing Reports."
      )
    );
    f.appendEnableChecks(body, api);
    f.appendActiveSelect(body, api);
    f.appendTimezoneSelect(body, api);
    f.appendKvaSelect(body, api);
    f.appendFeeCheckbox(body, api);
    f.appendHcPreset(body, api);
    f.appendCurrency(body, api);
    return body;
  }

  global.WattcycleTariffSubscriptionForm = { render: render };
})(window);
