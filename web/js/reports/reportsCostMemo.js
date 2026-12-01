(function (global) {
  /// Short stable fingerprint for tariff / costing views (cache key).
  function fingerprint(value) {
    let text = "";
    try {
      text = JSON.stringify(value) || "";
    } catch (error) {
      text = String(value);
    }
    let hash = 2166136261;
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(36);
  }

  function memoSlot(day) {
    if (!day._reportsCostMemo) {
      day._reportsCostMemo = {};
    }
    return day._reportsCostMemo;
  }

  function costEcoDay(config, day, configFp) {
    if (!day) {
      return global.WattcycleReportsCosting.emptyBuckets();
    }
    const key = "eco|" + (configFp || fingerprint(config));
    const slot = memoSlot(day);
    if (slot[key]) {
      return slot[key];
    }
    const buckets = global.WattcycleReportsCosting.costEcoDay(config, day);
    slot[key] = buckets;
    return buckets;
  }

  function costPackDay(config, day, configFp) {
    if (!day) {
      return global.WattcycleReportsCosting.emptyBuckets();
    }
    const key = "pack|" + (configFp || fingerprint(config));
    const slot = memoSlot(day);
    if (slot[key]) {
      return slot[key];
    }
    const buckets = global.WattcycleReportsCosting.costPackDay(config, day);
    slot[key] = buckets;
    return buckets;
  }

  function feedFingerprint() {
    if (global.WattcyclePlugFeeds && global.WattcyclePlugFeeds.fingerprint) {
      return global.WattcyclePlugFeeds.fingerprint();
    }
    return "";
  }

  function costPlugDay(config, day, streamSinceYmd, configFp, profileKey) {
    if (!day) {
      return global.WattcycleReportsCosting.emptyBuckets();
    }
    const key =
      "plug|" +
      (profileKey || "active") +
      "|" +
      (configFp || fingerprint(config)) +
      "|" +
      (streamSinceYmd || "") +
      "|" +
      feedFingerprint();
    const slot = memoSlot(day);
    if (slot[key]) {
      return slot[key];
    }
    const buckets = global.WattcycleReportsCosting.costPlugDay(config, day, streamSinceYmd);
    slot[key] = buckets;
    return buckets;
  }

  global.WattcycleReportsCostMemo = {
    fingerprint: fingerprint,
    costEcoDay: costEcoDay,
    costPackDay: costPackDay,
    costPlugDay: costPlugDay,
  };
})(window);
