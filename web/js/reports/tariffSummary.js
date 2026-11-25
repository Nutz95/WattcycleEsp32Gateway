(function (global) {
  function renderTempoDays(td, row, onOpenCalendar) {
    const wrap = document.createElement("div");
    wrap.className = "tempo-day-chip-row";
    wrap.appendChild(global.WattcycleTariffTempoChip.makeDayChip("J ·", row.today));
    wrap.appendChild(global.WattcycleTariffTempoChip.makeDayChip("J+1 ·", row.tomorrow));
    const open = document.createElement("button");
    open.type = "button";
    open.className = "tempo-cal-link";
    open.textContent = row.sourceLabel || global.WattcycleTariffTempoCalendar.CALENDAR_LABEL;
    open.title = "Ouvrir le calendrier Tempo";
    open.addEventListener("click", onOpenCalendar);
    wrap.appendChild(document.createTextNode(" · "));
    wrap.appendChild(open);
    td.appendChild(wrap);
  }

  function renderValueCell(td, row, onOpenCalendar) {
    if (row.kind === "tempo-days") {
      renderTempoDays(td, row, onOpenCalendar);
      return;
    }
    td.textContent = row.value;
  }

  function renderSummaryTable(container, config, onOpenCalendar) {
    container.innerHTML = "";
    const table = document.createElement("table");
    table.className = "data-table tariff-summary-table";
    const thead = document.createElement("thead");
    thead.innerHTML = "<tr><th>Élément</th><th>Valeur</th></tr>";
    table.appendChild(thead);
    const tbody = document.createElement("tbody");
    global.WattcycleTariffSummaryRows.buildSummary(config).forEach(function (row) {
      const tr = document.createElement("tr");
      const th = document.createElement("th");
      th.scope = "row";
      th.textContent = row.label;
      const td = document.createElement("td");
      renderValueCell(td, row, onOpenCalendar);
      tr.appendChild(th);
      tr.appendChild(td);
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    container.appendChild(table);
  }

  global.WattcycleTariffSummary = {
    buildSummary: function (config) {
      return global.WattcycleTariffSummaryRows.buildSummary(config);
    },
    renderSummaryTable: renderSummaryTable,
  };
})(window);
