(function (global) {
  function render(cfg, api) {
    const d = global.WattcycleTariffDom;
    const body = d.el("div", "tariff-shell");
    body.appendChild(
      d.el(
        "p",
        "hint",
        "URLs des providers (éditables). Le test navigateur est retiré (CORS). Le hub fera le fetch + ping en P1."
      )
    );
    (cfg.providers || []).forEach(function (provider, index) {
      const row = d.el("div", "tariff-provider-row");
      const en = document.createElement("input");
      en.type = "checkbox";
      en.checked = !!provider.enabled;
      en.addEventListener("change", function () {
        api.draft.providers[index].enabled = en.checked;
        api.emit();
      });
      const enLabel = d.el("label", "tariff-check");
      enLabel.appendChild(en);
      enLabel.appendChild(document.createTextNode(" " + (provider.label || provider.id)));
      row.appendChild(enLabel);
      const url = d.textInput(provider.baseUrl, 200, "https host…");
      url.addEventListener("change", function () {
        api.draft.providers[index].baseUrl = url.value.trim();
        api.emit();
      });
      row.appendChild(d.labeledInput("baseUrl", url));
      const prio = d.numberInput(provider.priority, 1, 99, 1);
      prio.addEventListener("change", function () {
        api.draft.providers[index].priority = Number(prio.value);
        api.emit();
      });
      row.appendChild(d.labeledInput("Priorité", prio));
      body.appendChild(row);
    });
    return body;
  }

  global.WattcycleTariffProvidersForm = { render: render };
})(window);
