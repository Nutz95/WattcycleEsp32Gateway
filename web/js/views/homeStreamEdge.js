(function (global) {
  const EPS_W = 0.5;

  /// Signed Stream↔Grid edge from UPS balance (matches EcoFlow “batt − AC”).
  /// batteryPowerW: +charge / −discharge. acOutW: UPS AC load (≥0).
  /// Return: + = Stream→Grid (injection), − = Grid→Stream (UPS import).
  function streamGridEdgeW(batteryPowerW, acOutW) {
    const batt = Number(batteryPowerW);
    const ac = Number(acOutW);
    if (!Number.isFinite(batt) || !Number.isFinite(ac)) {
      return NaN;
    }
    return -batt - Math.max(0, ac);
  }

  function resolveAcOutW(consumptionW, streamPlugsW) {
    const load = Number(consumptionW);
    if (Number.isFinite(load) && load >= 0) {
      return load;
    }
    const plugs = Number(streamPlugsW);
    return Number.isFinite(plugs) ? Math.max(0, plugs) : 0;
  }

  function edgeModel(batteryPowerW, consumptionW, streamPlugsW) {
    const acOutW = resolveAcOutW(consumptionW, streamPlugsW);
    const edgeW = streamGridEdgeW(batteryPowerW, acOutW);
    const active = Number.isFinite(edgeW) && Math.abs(edgeW) > EPS_W;
    return {
      acOutW: acOutW,
      edgeW: edgeW,
      active: active,
      injecting: active && edgeW > 0,
    };
  }

  global.WattcycleHomeStreamEdge = {
    EPS_W: EPS_W,
    streamGridEdgeW: streamGridEdgeW,
    resolveAcOutW: resolveAcOutW,
    edgeModel: edgeModel,
  };
})(window);
