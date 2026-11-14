(function (global) {
  function renderValueCell(td, row) {
    if (row.kind === "tempo-days") {
      const wrap = document.createElement("div");
      wrap.className = "tempo-day-chip-row";
      wrap.appendChild(global.WattcycleTariffTempoChip.makeDayChip("J ·", row.today));
      wrap.appendChild(global.WattcycleTariffTempoChip.makeDayChip("J+1 ·", row.tomorrow));
      if (row.source) {
        const src = document.createElement("span");
        src.className = "hint";
        src.textContent = " · " + row.source;
        wrap.appendChild(src);
      }
      td.appendChild(wrap);
      return;
    }
    td.textContent = row.value;
  }

  function renderSummaryTable(container, config) {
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
      renderValueCell(td, row);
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
