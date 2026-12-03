(function (global) {
  function moneyCell(value, currency) {
    if (!Number.isFinite(value)) return "—";
    return value.toFixed(2) + " " + currency;
  }

  function vsCell(row, currency) {
    if (row.vsActive == null) return "—";
    return (row.vsActive >= 0 ? "+" : "") + row.vsActive.toFixed(2) + " " + currency;
  }

  function appendCell(tr, text) {
    const td = document.createElement("td");
    td.textContent = text;
    tr.appendChild(td);
  }

  function appendRow(tbody, row, currency) {
    const tr = document.createElement("tr");
    if (row.active) tr.className = "is-active-profile";
    if (row.unavailable) {
      appendCell(tr, row.label + (row.active ? " ★" : ""));
      const td = document.createElement("td");
      td.colSpan = 5;
      td.textContent = row.reason || "indisponible";
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }
    let label = row.label + (row.active ? " ★" : "");
    if (row.incompleteDays > 0) {
      label += " (" + row.incompleteDays + " j. Tempo incomplets)";
    }
    appendCell(tr, label);
    appendCell(tr, moneyCell(row.energyCost, currency));
    appendCell(tr, moneyCell(row.creditCost, currency));
    appendCell(tr, moneyCell(row.feeCost, currency));
    appendCell(tr, moneyCell(row.total, currency));
    appendCell(tr, vsCell(row, currency));
    tbody.appendChild(tr);
  }

  function renderTable(container, result) {
    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }
    if (!result || !result.rows) return;
    const caveat = document.createElement("p");
    caveat.className = "hint";
    caveat.textContent =
      "Comparatif sur la facture Smart Meter (import seul) + crédit injection Stream. " +
      (result.includeSubscriptionFee
        ? "Abonnement €/mois proratisé sur la période."
        : "Abonnement €/mois exclu (case Tariffs).");
    container.appendChild(caveat);
    const table = document.createElement("table");
    table.className = "data-table";
    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    [
      "Abonnement",
      "SM import",
      "Crédit Stream",
      "Abo",
      "Total",
      "vs actif",
    ].forEach(function (label) {
      const th = document.createElement("th");
      th.textContent = label;
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);
    const tbody = document.createElement("tbody");
    result.rows.forEach(function (row) {
      appendRow(tbody, row, result.currency);
    });
    table.appendChild(tbody);
    container.appendChild(table);
  }

  global.WattcycleSubscriptionCompareTable = {
    renderTable: renderTable,
  };
})(window);
