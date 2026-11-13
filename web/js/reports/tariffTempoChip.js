(function (global) {
  function colorClass(color) {
    if (color === "blue") return "is-tempo-blue";
    if (color === "white") return "is-tempo-white";
    if (color === "red") return "is-tempo-red";
    return "is-tempo-unknown";
  }

  function labelFr(color) {
    if (color === "blue") return "Bleu";
    if (color === "white") return "Blanc";
    if (color === "red") return "Rouge";
    return "inconnu";
  }

  /// Inline LED + French label for Tempo day chips.
  function makeDayChip(prefix, color) {
    const chip = document.createElement("span");
    chip.className = "tempo-day-chip " + colorClass(color);
    const dot = document.createElement("span");
    dot.className = "tempo-dot";
    dot.setAttribute("aria-hidden", "true");
    chip.appendChild(dot);
    chip.appendChild(document.createTextNode(" " + prefix + " " + labelFr(color)));
    return chip;
  }

  global.WattcycleTariffTempoChip = {
    colorClass: colorClass,
    labelFr: labelFr,
    makeDayChip: makeDayChip,
  };
})(window);
