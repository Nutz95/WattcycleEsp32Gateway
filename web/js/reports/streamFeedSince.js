(function (global) {
  /// Earliest UTC day in the loaded pack series that has Smart Meter samples.
  function earliestSmartMeterDay(packDays) {
    let earliest = null;
    (packDays || []).forEach(function (day) {
      if (!day || !day.date) return;
      if (!(day.hasSmartMeter || (day.smartPoints && day.smartPoints.length))) return;
      if (!earliest || day.date < earliest) {
        earliest = day.date;
      }
    });
    return earliest;
  }

  /// Stream-AC HC applies only on/after the Smart Meter cutover day.
  function isStreamFeedOnDay(plugId, dayYmd, streamSinceYmd) {
    if (!dayYmd || !streamSinceYmd) {
      return false;
    }
    if (global.WattcyclePlugFeeds && global.WattcyclePlugFeeds.feedOf) {
      if (global.WattcyclePlugFeeds.feedOf(plugId) !== "streamAc") {
        return false;
      }
    } else {
      const map = global.WattcyclePlugFeedById || {};
      if (map[plugId] !== "streamAc") {
        return false;
      }
    }
    return dayYmd >= streamSinceYmd;
  }

  global.WattcycleReportsStreamFeedSince = {
    earliestSmartMeterDay: earliestSmartMeterDay,
    isStreamFeedOnDay: isStreamFeedOnDay,
  };
})(window);
