(function (global) {
  function statusEl() {
    return document.getElementById("reportsTariffStatus");
  }

  function setStatus(text) {
    const el = statusEl();
    if (el) el.textContent = text;
  }

  function currentDraft(getConfig) {
    return global.WattcycleTariffEditor
      ? global.WattcycleTariffEditor.getDraft()
      : getConfig();
  }

  function applyDraft(setConfig, draft) {
    if (global.WattcycleTariffEditor) {
      global.WattcycleTariffEditor.setDraft(draft);
    }
    setConfig(draft);
  }

  function bindSave(getConfig, setConfig, onSaved) {
    const saveBtn = document.getElementById("reportsTariffSaveBtn");
    if (!saveBtn) return;
    saveBtn.addEventListener("click", async function () {
      try {
        const draft = currentDraft(getConfig);
        const saved = await global.WattcycleTariffStore.saveValidated(draft);
        applyDraft(setConfig, saved);
        setStatus("Tarifs enregistrés dans ce navigateur.");
        if (onSaved) onSaved(saved);
      } catch (error) {
        setStatus("Enregistrement refusé : " + error.message);
      }
    });
  }

  function bindReset(setConfig) {
    const resetBtn = document.getElementById("reportsTariffResetBtn");
    if (!resetBtn) return;
    resetBtn.addEventListener("click", function () {
      const defaults = global.WattcycleTariffStore.defaultConfig();
      applyDraft(setConfig, defaults);
      setStatus("Défaut rechargé — cliquez Enregistrer pour persister.");
    });
  }

  function bindExport(getConfig) {
    const exportBtn = document.getElementById("reportsTariffExportBtn");
    if (!exportBtn) return;
    exportBtn.addEventListener("click", function () {
      const draft =
        currentDraft(getConfig) || global.WattcycleTariffStore.defaultConfig();
      try {
        const clean = global.WattcycleTariffValidate.validateConfig(draft);
        const blob = new Blob([global.WattcycleTariffStore.exportJson(clean)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "wattcycle-tariffs.json";
        a.click();
        URL.revokeObjectURL(url);
      } catch (error) {
        setStatus("Export refusé : " + error.message);
      }
    });
  }

  function bindImport(setConfig) {
    const importFile = document.getElementById("reportsTariffImportFile");
    if (!importFile) return;
    importFile.addEventListener("change", function () {
      const file = importFile.files && importFile.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        try {
          const parsed = global.WattcycleTariffStore.importJson(String(reader.result || ""));
          applyDraft(setConfig, parsed);
          setStatus("Import OK — cliquez Enregistrer pour persister.");
        } catch (error) {
          setStatus("Import refusé : " + error.message);
        }
      };
      reader.readAsText(file);
    });
  }

  function bindTariffActions(getConfig, setConfig, onSaved) {
    bindSave(getConfig, setConfig, onSaved);
    bindReset(setConfig);
    bindExport(getConfig);
    bindImport(setConfig);
  }

  global.WattcycleReportsTariffActions = {
    bindTariffActions: bindTariffActions,
  };
})(window);
