(function (global) {
  function renderBand(api, band, bIndex, wIndex) {
    const d = global.WattcycleTariffDom;
    const windows = api.draft.profiles.manual_hphc.windows;
    const box = d.el("div", "tariff-band");
    box.appendChild(d.el("h4", null, "Bande " + (bIndex + 1)));
    const name = d.textInput(band.name, 16, "HP");
    name.addEventListener("change", function () {
      windows[wIndex].bands[bIndex].name = name.value.trim();
      api.emit();
      api.refreshSummary();
    });
    const rate = d.numberInput(band.euroPerKwh, 0, 5, 0.0001);
    rate.addEventListener("change", function () {
      windows[wIndex].bands[bIndex].euroPerKwh = Number(rate.value);
      api.emit();
      api.refreshSummary();
    });
    box.appendChild(d.labeledInput("Nom", name));
    box.appendChild(d.labeledInput("€ / kWh", rate));
    (band.intervals || []).forEach(function (interval, iIndex) {
      box.appendChild(
        global.WattcycleTariffManualInterval.renderInterval(
          api,
          band,
          interval,
          iIndex,
          wIndex,
          bIndex
        )
      );
    });
    const addInterval = d.el("button", "ghost-btn", "Ajouter créneau");
    addInterval.type = "button";
    addInterval.addEventListener("click", function () {
      windows[wIndex].bands[bIndex].intervals.push({ start: "00:00", end: "06:00" });
      api.draft.hcPresetId = "custom";
      api.repaint();
      api.emit();
    });
    const removeBand = d.el("button", "ghost-btn", "Supprimer bande");
    removeBand.type = "button";
    removeBand.addEventListener("click", function () {
      windows[wIndex].bands.splice(bIndex, 1);
      api.draft.hcPresetId = "custom";
      api.repaint();
      api.emit();
    });
    box.appendChild(addInterval);
    box.appendChild(removeBand);
    return box;
  }

  global.WattcycleTariffManualBand = { renderBand: renderBand };
})(window);
