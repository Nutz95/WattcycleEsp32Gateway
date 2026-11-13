(function (global) {
  const PROFILE_IDS = ["manual_hphc", "trv_base", "trv_hphc", "trv_tempo"];

  const PROFILE_LABELS = {
    manual_hphc: "Manuel HC/HP",
    trv_base: "Tarif Bleu Base",
    trv_hphc: "Tarif Bleu HC/HP",
    trv_tempo: "Tarif Bleu Tempo",
  };

  function isProfileId(id) {
    return PROFILE_IDS.indexOf(String(id || "")) >= 0;
  }

  global.WattcycleSubscriptionIds = {
    PROFILE_IDS: PROFILE_IDS,
    PROFILE_LABELS: PROFILE_LABELS,
    isProfileId: isProfileId,
  };
})(window);
