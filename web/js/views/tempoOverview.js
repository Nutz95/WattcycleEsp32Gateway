(function (global) {
  function paint(tempo) {
    const host = document.getElementById("tempoOverview");
    if (!host) return;
    if (!tempo || !tempo.ready) {
      host.hidden = true;
      host.replaceChildren();
      return;
    }
    host.hidden = false;
    host.replaceChildren();
    const title = document.createElement("p");
    title.className = "smoke-overview-title";
    title.textContent = "Tempo";
    host.appendChild(title);
    const row = document.createElement("div");
    row.className = "smoke-overview-row";
    row.appendChild(global.WattcycleTariffTempoChip.makeDayChip("Aujourd’hui ·", tempo.today));
    row.appendChild(global.WattcycleTariffTempoChip.makeDayChip("Demain ·", tempo.tomorrow));
    host.appendChild(row);
  }

  async function refreshOverview() {
    try {
      const res = await fetch("/api/tempo", { credentials: "same-origin", cache: "no-store" });
      if (!res.ok) {
        paint(null);
        return;
      }
      paint(await res.json());
    } catch (err) {
      paint(null);
    }
  }

  global.WattcycleTempoOverview = { refreshOverview: refreshOverview, paint: paint };
})(window);
