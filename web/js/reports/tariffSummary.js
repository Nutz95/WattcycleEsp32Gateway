(function (global) {
  function renderTempoDays(td, row, hooks) {
    const wrap = document.createElement("div");
    wrap.className = "tempo-day-chip-row";
    wrap.appendChild(global.WattcycleTariffTempoChip.makeDayChip("J ·", row.today));
    wrap.appendChild(global.WattcycleTariffTempoChip.makeDayChip("J+1 ·", row.tomorrow));
    const open = document.createElement("button");
    open.type = "button";
    open.className = "link-btn tempo-cal-link";
    open.textContent = row.sourceLabel || "Calendrier Tempo";
    open.title = "Ouvrir le calendrier Tempo";
    open.addEventListener("click", function () {
      if (hooks && typeof hooks.onOpenCalendar === "function") {
        hooks.onOpenCalendar();
      }
    });
    wrap.appendChild(document.createTextNode(" · "));
    wrap.appendChild(open);
    td.appendChild(wrap);
  }

  function renderValueCell(td, row, hooks) {
    if (row.kind === "tempo-days") {
      renderTempoDays(td, row, hooks);
      return;
    }
    td.textContent = row.value;
  }

  function renderSummaryTable(container, config, hooks) {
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
      renderValueCell(td, row, hooks || {});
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
