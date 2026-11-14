(function (global) {
  function renderWindow(api, win, wIndex) {
    const d = global.WattcycleTariffDom;
    const windows = api.draft.profiles.manual_hphc.windows;
    const box = d.el("div", "tariff-window");
    box.appendChild(d.el("h3", null, "Période " + (wIndex + 1)));
    const from = d.textInput(win.from, 5, "01-01");
    const to = d.textInput(win.to, 5, "12-31");
    from.addEventListener("change", function () {
      windows[wIndex].from = from.value.trim();
      api.emit();
    });
    to.addEventListener("change", function () {
      windows[wIndex].to = to.value.trim();
      api.emit();
    });
    box.appendChild(d.labeledInput("Du (MM-JJ)", from));
    box.appendChild(d.labeledInput("Au (MM-JJ)", to));
    (win.bands || []).forEach(function (band, bIndex) {
      box.appendChild(global.WattcycleTariffManualBand.renderBand(api, band, bIndex, wIndex));
    });
    const addBand = d.el("button", "ghost-btn", "Ajouter bande");
    addBand.type = "button";
    addBand.addEventListener("click", function () {
      windows[wIndex].bands.push({
        name: "HP",
        euroPerKwh: 0.2,
        intervals: [{ start: "06:00", end: "22:00" }],
      });
      api.repaint();
      api.emit();
    });
    const removeWin = d.el("button", "ghost-btn", "Supprimer période");
    removeWin.type = "button";
    removeWin.addEventListener("click", function () {
      windows.splice(wIndex, 1);
      api.repaint();
      api.emit();
    });
    box.appendChild(addBand);
    box.appendChild(removeWin);
    return box;
  }

  global.WattcycleTariffManualWindow = { renderWindow: renderWindow };
})(window);
