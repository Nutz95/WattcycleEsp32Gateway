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

    function windows() {
      return api.draft.profiles.manual_hphc.windows;
    }

    function renderInterval(band, interval, iIndex, wIndex, bIndex) {
      const row = d.el("div", "tariff-interval-row");
      const start = d.textInput(interval.start, 5, "22:00");
      const end = d.textInput(interval.end, 5, "06:00");
      start.addEventListener("change", function () {
        windows()[wIndex].bands[bIndex].intervals[iIndex].start = start.value.trim();
        api.draft.hcPresetId = "custom";
        api.emit();
        api.refreshSummary();
      });
      end.addEventListener("change", function () {
        windows()[wIndex].bands[bIndex].intervals[iIndex].end = end.value.trim();
        api.draft.hcPresetId = "custom";
        api.emit();
        api.refreshSummary();
      });
      row.appendChild(d.labeledInput("Début", start));
      row.appendChild(d.labeledInput("Fin", end));
      const remove = d.el("button", "ghost-btn", "Retirer créneau");
      remove.type = "button";
      remove.addEventListener("click", function () {
        windows()[wIndex].bands[bIndex].intervals.splice(iIndex, 1);
        api.draft.hcPresetId = "custom";
        api.repaint();
        api.emit();
      });
      row.appendChild(remove);
      return row;
    }

    function renderBand(band, bIndex, wIndex) {
      const box = d.el("div", "tariff-band");
      box.appendChild(d.el("h4", null, "Bande " + (bIndex + 1)));
      const name = d.textInput(band.name, 16, "HP");
      name.addEventListener("change", function () {
        windows()[wIndex].bands[bIndex].name = name.value.trim();
        api.emit();
        api.refreshSummary();
      });
      const rate = d.numberInput(band.euroPerKwh, 0, 5, 0.0001);
      rate.addEventListener("change", function () {
        windows()[wIndex].bands[bIndex].euroPerKwh = Number(rate.value);
        api.emit();
        api.refreshSummary();
      });
      box.appendChild(d.labeledInput("Nom", name));
      box.appendChild(d.labeledInput("€ / kWh", rate));
      (band.intervals || []).forEach(function (interval, iIndex) {
        box.appendChild(renderInterval(band, interval, iIndex, wIndex, bIndex));
      });
      const addInterval = d.el("button", "ghost-btn", "Ajouter créneau");
      addInterval.type = "button";
      addInterval.addEventListener("click", function () {
        windows()[wIndex].bands[bIndex].intervals.push({ start: "00:00", end: "06:00" });
        api.draft.hcPresetId = "custom";
        api.repaint();
        api.emit();
      });
      const removeBand = d.el("button", "ghost-btn", "Supprimer bande");
      removeBand.type = "button";
      removeBand.addEventListener("click", function () {
        windows()[wIndex].bands.splice(bIndex, 1);
        api.draft.hcPresetId = "custom";
        api.repaint();
        api.emit();
      });
      box.appendChild(addInterval);
      box.appendChild(removeBand);
      return box;
    }

    function renderWindow(win, wIndex) {
      const box = d.el("div", "tariff-window");
      box.appendChild(d.el("h3", null, "Période " + (wIndex + 1)));
      const from = d.textInput(win.from, 5, "01-01");
      const to = d.textInput(win.to, 5, "12-31");
      from.addEventListener("change", function () {
        windows()[wIndex].from = from.value.trim();
        api.emit();
      });
      to.addEventListener("change", function () {
        windows()[wIndex].to = to.value.trim();
        api.emit();
      });
      box.appendChild(d.labeledInput("Du (MM-JJ)", from));
      box.appendChild(d.labeledInput("Au (MM-JJ)", to));
      (win.bands || []).forEach(function (band, bIndex) {
        box.appendChild(renderBand(band, bIndex, wIndex));
      });
      const addBand = d.el("button", "ghost-btn", "Ajouter bande");
      addBand.type = "button";
      addBand.addEventListener("click", function () {
        windows()[wIndex].bands.push({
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
        windows().splice(wIndex, 1);
        api.repaint();
        api.emit();
      });
      box.appendChild(addBand);
      box.appendChild(removeWin);
      return box;
    }

    windows().forEach(function (win, wIndex) {
      body.appendChild(renderWindow(win, wIndex));
    });
    const addWin = d.el("button", "ghost-btn", "Ajouter période");
    addWin.type = "button";
    addWin.addEventListener("click", function () {
      windows().push({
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
