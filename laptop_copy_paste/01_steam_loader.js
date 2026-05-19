/*
Copy/paste this entire file in browser console (Steam Market page).
*/

(function () {
  if (window.__loadSteamTesisFromText) {
    console.log("Loader ya cargado.");
    return;
  }

  window.__loadSteamTesisFromText = async function (rawScriptText) {
    if (!rawScriptText || typeof rawScriptText !== "string") {
      throw new Error("Debes pasar el texto completo de steam_tesis_collector.js");
    }
    // eslint-disable-next-line no-eval
    eval(rawScriptText);
    if (!window.steamTesis) throw new Error("No se pudo inicializar steamTesis");
    console.log("steamTesis cargado correctamente.");
  };

  console.log("Loader listo.");
  console.log("Uso:");
  console.log("1) Copia steam_tesis_collector.js completo");
  console.log("2) Ejecuta __loadSteamTesisFromText(`...texto_script...`)");
})();
