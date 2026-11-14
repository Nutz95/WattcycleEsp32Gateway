(function (global) {
  /// Average Gregorian month length used for day/week prorata of a monthly abo.
  const DAYS_PER_MONTH = 30.4375;

  /// Prorate a monthly subscription fee over the Reports period.
  function feeForPeriod(feePerMonth, periodId, dayCount) {
    const fee = Number(feePerMonth);
    if (!Number.isFinite(fee) || fee <= 0) {
      return 0;
    }
    if (periodId === "year") {
      return fee * 12;
    }
    if (periodId === "month") {
      return fee;
    }
    if (periodId === "week") {
      return fee * (7 / DAYS_PER_MONTH);
    }
    if (periodId === "day") {
      return fee / DAYS_PER_MONTH;
    }
    const days = Number(dayCount);
    if (!Number.isFinite(days) || days <= 0) {
      return 0;
    }
    return fee * (days / DAYS_PER_MONTH);
  }

  function profileFeePerMonth(config, profileId) {
    const cfg = global.WattcycleSubscriptionMigrate.migrate(config);
    if (profileId === "manual_hphc") {
      return 0;
    }
    const prof = cfg.profiles && cfg.profiles[profileId];
    const fee = prof && Number(prof.feePerMonth);
    return Number.isFinite(fee) && fee > 0 ? fee : 0;
  }

  global.WattcycleSubscriptionFeeProrata = {
    DAYS_PER_MONTH: DAYS_PER_MONTH,
    feeForPeriod: feeForPeriod,
    profileFeePerMonth: profileFeePerMonth,
  };
})(window);
