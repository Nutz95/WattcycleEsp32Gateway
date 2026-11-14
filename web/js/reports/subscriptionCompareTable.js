(function (global) {
  function moneyCell(value, currency) {
    return value.toFixed(2) + " " + currency;
  }

  function vsCell(row, currency) {
    if (row.vsActive == null) return "—";
    return (row.vsActive >= 0 ? "+" : "") + row.vsActive.toFixed(2) + " " + currency;
  }

  function appendRow(tbody, row, currency) {
    const tr = document.createElement("tr");
    if (row.active) tr.className = "is-active-profile";
    if (row.unavailable) {
      tr.innerHTML =
        "<td>" +
        row.label +
        (row.active ? " ★" : "") +
        "</td><td colspan=\"4\">" +
        (row.reason || "indisponible") +
        "</td>";
      tbody.appendChild(tr);
      return;
    }
    const warn =
      row.incompleteDays > 0
        ? " <span class=\"hint\">(" + row.incompleteDays + " j. Tempo incomplets)</span>"
        : "";
    tr.innerHTML =
      "<td>" +
      row.label +
      (row.active ? " ★" : "") +
      warn +
      "</td><td>" +
      moneyCell(row.energyCost, currency) +
      "</td><td>" +
      moneyCell(row.feeCost, currency) +
      "</td><td>" +
      moneyCell(row.total, currency) +
      "</td><td>" +
      vsCell(row, currency) +
      "</td>";
    tbody.appendChild(tr);
  }

  function renderTable(container, result) {
    container.innerHTML = "";
    if (!result || !result.rows) return;
    const caveat = document.createElement("p");
    caveat.className = "hint";
    caveat.textContent =
      "Comparatif indicatif sur l’énergie des prises (plugs) uniquement — pas une facture EDF. " +
      (result.includeSubscriptionFee
        ? "Abonnement €/mois proratisé sur la période."
        : "Abonnement €/mois exclu (case Tariffs).");
    container.appendChild(caveat);
    const table = document.createElement("table");
    table.className = "data-table";
    table.innerHTML =
      "<thead><tr>" +
      "<th>Abonnement</th><th>Énergie (plugs)</th><th>Abonnement</th><th>Total</th><th>vs actif</th>" +
      "</tr></thead>";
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
