(function (global) {
  function pushPack(data) {
    if (!data.valid) {
      return global.WattcycleHistory.all();
    }
    return global.WattcycleHistory.pushSample({
      t: Date.now(),
      v: data.voltage,
      i: data.current,
      p: data.power,
      ah: data.remainingAh,
      mos: data.mosTemp,
      pcb: data.pcbTemp,
    });
  }

  function pushSolar(data) {
    const solar = data.solar || {};
    if (!(data.gateway && data.gateway.solarLink && solar.valid)) {
      return global.WattcycleSolarHistory.all();
    }
    return global.WattcycleSolarHistory.pushSample({
      t: Date.now(),
      v: solar.voltage,
      i: solar.current,
      p: solar.power,
      wh: solar.energyWh,
      ah: solar.capacityAh,
    });
  }

  function pushEcoflow(data) {
    const eco = data.ecoflow || {};
    if (!(eco.linkFresh && eco.bleConnected && eco.valid)) {
      return global.WattcycleEcoflowHistory.all();
    }
    return global.WattcycleEcoflowHistory.pushSample({
      t: Date.now(),
      soc: eco.soc,
      acOut: eco.acOutputW,
      acIn: eco.acInputW,
      dcOut: eco.dcOutputW,
      usbOut: eco.usbOutputW,
    });
  }

  function pushSmartMeter(data) {
    const sm = data.smartMeter || {};
    const mayUse =
      global.WattcycleGuest && global.WattcycleGuest.allows
        ? global.WattcycleGuest.allows("smartmeter")
        : true;
    if (!mayUse) {
      return [];
    }
    if (!global.WattcycleSmartMeterHistory) {
      return [];
    }
    if (sm.linkFresh && sm.bleConnected && sm.powerValid) {
      return global.WattcycleSmartMeterHistory.pushSample({
        t: Date.now(),
        p: sm.gridPowerW,
        wh: sm.energyValid ? sm.gridEnergyWh : undefined,
      });
    }
    return global.WattcycleSmartMeterHistory.all();
  }

  function pushAc5000(data) {
    if (!global.WattcycleAc5000History) {
      return [];
    }
    const ac = data.ac5000 || {};
    const gw = data.gateway || {};
    const live = !!ac.linkFresh || !!gw.ac5000Link;
    if (live && ac.meterValid) {
      return global.WattcycleAc5000History.pushSample({
        t: Date.now(),
        soc: ac.socPercent,
        batt: ac.batteryPowerW,
        grid: ac.gridPowerW,
        pv: ac.pvPowerW,
        load: ac.consumptionW,
      });
    }
    return global.WattcycleAc5000History.all();
  }

  function paintViews(data, packHistory, solarHistory, ecoflowHistory, smartHistory, ac5000History) {
    global.WattcycleViews.overview(data);
    if (global.WattcycleViews.home) {
      global.WattcycleViews.home(data);
    }
    if (global.WattcycleSmoke) {
      global.WattcycleSmoke.refreshOverview();
      if (global.WattcycleTempoOverview) {
        global.WattcycleTempoOverview.refreshOverview();
      }
    }
    global.WattcycleViews.dashboard(data);
    global.WattcycleViews.solar(data, solarHistory);
    global.WattcycleViews.wattcycle(data, packHistory);
    global.WattcycleViews.ecoflow(data);
    if (global.WattcycleViews.ac5000) {
      global.WattcycleViews.ac5000(data);
    }
    if (global.WattcycleViews.smartmeter) {
      global.WattcycleViews.smartmeter(data, smartHistory);
    }
    global.WattcycleViews.history(
      data,
      packHistory,
      solarHistory,
      ecoflowHistory,
      smartHistory,
      ac5000History
    );
    global.WattcycleViews.cells(data);
    global.WattcycleViews.temperatures(data);
    global.WattcycleViews.warnings(data);
    global.WattcycleViews.gateway(data);
    global.WattcycleViews.esp(data);
    global.WattcycleViews.account();
  }

  global.WattcycleTelemetryHistoryPush = {
    pushPack: pushPack,
    pushSolar: pushSolar,
    pushEcoflow: pushEcoflow,
    pushSmartMeter: pushSmartMeter,
    pushAc5000: pushAc5000,
    paintViews: paintViews,
  };
})(window);
