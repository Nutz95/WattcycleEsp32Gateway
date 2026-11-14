(function (global) {
  function bindTariffActions(getConfig, setConfig, onSaved) {
    const saveBtn = document.getElementById("reportsTariffSaveBtn");
    if (saveBtn) {
      saveBtn.addEventListener("click", async function () {
        const status = document.getElementById("reportsTariffStatus");
        try {
          const draft = global.WattcycleTariffEditor
            ? global.WattcycleTariffEditor.getDraft()
            : getConfig();
          const saved = await global.WattcycleTariffStore.saveValidated(draft);
          if (global.WattcycleTariffEditor) {
            global.WattcycleTariffEditor.setDraft(saved);
          }
          setConfig(saved);
          if (status) status.textContent = "Tarifs enregistrés dans ce navigateur.";
          if (onSaved) onSaved(saved);
        } catch (error) {
          if (status) status.textContent = "Enregistrement refusé : " + error.message;
        }
      });
    }
    const resetBtn = document.getElementById("reportsTariffResetBtn");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        const defaults = global.WattcycleTariffStore.defaultConfig();
        if (global.WattcycleTariffEditor) {
          global.WattcycleTariffEditor.setDraft(defaults);
        }
        setConfig(defaults);
        const status = document.getElementById("reportsTariffStatus");
        if (status) status.textContent = "Défaut rechargé — cliquez Enregistrer pour persister.";
      });
    }
    const exportBtn = document.getElementById("reportsTariffExportBtn");
    if (exportBtn) {
      exportBtn.addEventListener("click", function () {
        const draft = global.WattcycleTariffEditor
          ? global.WattcycleTariffEditor.getDraft()
          : getConfig() || global.WattcycleTariffStore.defaultConfig();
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
          const status = document.getElementById("reportsTariffStatus");
          if (status) status.textContent = "Export refusé : " + error.message;
        }
      });
    }
    const importFile = document.getElementById("reportsTariffImportFile");
    if (importFile) {
      importFile.addEventListener("change", function () {
        const file = importFile.files && importFile.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function () {
          const status = document.getElementById("reportsTariffStatus");
          try {
            const parsed = global.WattcycleTariffStore.importJson(String(reader.result || ""));
            if (global.WattcycleTariffEditor) {
              global.WattcycleTariffEditor.setDraft(parsed);
            }
            setConfig(parsed);
            if (status) status.textContent = "Import OK — cliquez Enregistrer pour persister.";
          } catch (error) {
            if (status) status.textContent = "Import refusé : " + error.message;
          }
        };
        reader.readAsText(file);
      });
    }
  }

  global.WattcycleReportsTariffActions = {
    bindTariffActions: bindTariffActions,
  };
})(window);
