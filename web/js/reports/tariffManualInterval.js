(function (global) {
  function renderInterval(api, band, interval, iIndex, wIndex, bIndex) {
    const d = global.WattcycleTariffDom;
    const windows = api.draft.profiles.manual_hphc.windows;
    const row = d.el("div", "tariff-interval-row");
    const start = d.textInput(interval.start, 5, "22:00");
    const end = d.textInput(interval.end, 5, "06:00");
    start.addEventListener("change", function () {
      windows[wIndex].bands[bIndex].intervals[iIndex].start = start.value.trim();
      api.draft.hcPresetId = "custom";
      api.emit();
      api.refreshSummary();
    });
    end.addEventListener("change", function () {
      windows[wIndex].bands[bIndex].intervals[iIndex].end = end.value.trim();
      api.draft.hcPresetId = "custom";
      api.emit();
      api.refreshSummary();
    });
    row.appendChild(d.labeledInput("Début", start));
    row.appendChild(d.labeledInput("Fin", end));
    const remove = d.el("button", "ghost-btn", "Retirer créneau");
    remove.type = "button";
    remove.addEventListener("click", function () {
      windows[wIndex].bands[bIndex].intervals.splice(iIndex, 1);
      api.draft.hcPresetId = "custom";
      api.repaint();
      api.emit();
    });
    row.appendChild(remove);
    return row;
  }

  global.WattcycleTariffManualInterval = { renderInterval: renderInterval };
})(window);
