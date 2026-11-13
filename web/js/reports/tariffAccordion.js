(function (global) {
  function makeAccordion(title, bodyNode, open) {
    const details = document.createElement("details");
    details.className = "tariff-accordion";
    if (open) details.open = true;
    const summary = document.createElement("summary");
    summary.className = "tariff-accordion-summary";
    summary.textContent = title;
    details.appendChild(summary);
    const body = document.createElement("div");
    body.className = "tariff-accordion-body";
    if (bodyNode) body.appendChild(bodyNode);
    details.appendChild(body);
    return details;
  }

  global.WattcycleTariffAccordion = {
    makeAccordion: makeAccordion,
  };
})(window);
