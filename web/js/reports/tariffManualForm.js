(function (global) {
  function render(api) {
    const d = global.WattcycleTariffDom;
    const body = d.el("div", "tariff-shell");
    body.appendChild(
      d.el(
        "p",
        "hint",
        "Prix €/kWh et créneaux du profil manuel (costing quand l’actif est Manuel)."
      )
    );
    const windows = api.draft.profiles.manual_hphc.windows;
    windows.forEach(function (win, wIndex) {
      body.appendChild(global.WattcycleTariffManualWindow.renderWindow(api, win, wIndex));
    });
    const addWin = d.el("button", "ghost-btn", "Ajouter période");
    addWin.type = "button";
    addWin.addEventListener("click", function () {
      windows.push({
        id: "w" + Date.now(),
        from: "01-01",
        to: "12-31",
        bands: [
          { name: "HP", euroPerKwh: 0.2, intervals: [{ start: "06:00", end: "22:00" }] },
          { name: "HC", euroPerKwh: 0.12, intervals: [{ start: "22:00", end: "06:00" }] },
        ],
      });
      api.draft.hcPresetId = "custom";
      api.repaint();
      api.emit();
    });
    body.appendChild(addWin);
    return body;
  }

  global.WattcycleTariffManualForm = { render: render };
})(window);
