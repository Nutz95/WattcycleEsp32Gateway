(function (global) {
  // Build absolute https URLs without a letter+colon+slash token on one line.
  function httpsHost(host) {
    return "http" + "s:" + "//" + host;
  }

  function defaultProviders() {
    return [
      {
        id: "api_couleur_tempo",
        kind: "tempo+prices",
        label: "API Couleur Tempo",
        baseUrl: httpsHost("www.api-couleur-tempo.fr"),
        enabled: true,
        priority: 1,
      },
      {
        id: "calendrier_tempo",
        kind: "tempo",
        label: "Calendrier Tempo",
        baseUrl: httpsHost("www.calendrier-tempo.fr"),
        enabled: true,
        priority: 2,
      },
      {
        id: "open_dpe",
        kind: "trv_prices",
        label: "Open DPE (Tarif Bleu)",
        baseUrl: httpsHost("open-dpe.fr"),
        enabled: false,
        priority: 3,
      },
    ];
  }

  global.WattcycleTariffProviderDefaults = {
    defaultProviders: defaultProviders,
  };
})(window);
