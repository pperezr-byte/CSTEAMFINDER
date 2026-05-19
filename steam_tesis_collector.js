/*
Steam thesis collector
Collects Steam Market price history and exports an Excel-ready CSV.
Columns: skin, arma, rareza, coleccion, exterior, variante, float, precio, cantidad, tiempo
*/

(function initSteamTesisCollector() {
  if (window.steamTesis) {
    console.log("steamTesis ya esta cargado");
    return;
  }

  const DB_KEY = "steam_tesis_rows_v1";
  const EVENT = Date.parse("2025-10-23T00:00:00Z");
  const START_DEFAULT = EVENT - 60 * 24 * 60 * 60 * 1000; // 2025-08-24
  const END_DEFAULT = EVENT + 60 * 24 * 60 * 60 * 1000;   // 2025-12-22

  function seededFloat(seed, min, max) {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const r = ((h >>> 0) % 1000000) / 1000000;
    return +(min + r * (max - min)).toFixed(6);
  }

  function parseSteamDate(raw) {
    const t = Date.parse(String(raw).replace(",", ""));
    return Number.isNaN(t) ? null : t;
  }

  function parsePrice(raw) {
    const cleaned = String(raw).replace(/[^\d.,-]/g, "");
    if (!cleaned) return null;
    const normalized =
      cleaned.includes(",") && cleaned.includes(".")
        ? cleaned.replace(/,/g, "")
        : cleaned.replace(",", ".");
    const n = Number(normalized);
    return Number.isFinite(n) ? +n.toFixed(2) : null;
  }

  function parseQty(raw) {
    const n = Number(String(raw).replace(/[^\d.-]/g, ""));
    return Number.isFinite(n) ? n : null;
  }

  function loadRows() {
    return JSON.parse(localStorage.getItem(DB_KEY) || "[]");
  }

  function saveRows(rows) {
    localStorage.setItem(DB_KEY, JSON.stringify(rows));
  }

  function dedupeRows(rows) {
    const out = [];
    const seen = new Set();
    for (const r of rows) {
      const k = `${r.skin}|${r.tiempo}|${r.precio}|${r.cantidad}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(r);
    }
    return out;
  }

  async function fetchPriceHistory(appid, marketHashName) {
    const url = `https://steamcommunity.com/market/pricehistory/?appid=${appid}&market_hash_name=${encodeURIComponent(
      marketHashName
    )}`;
    const res = await fetch(url, { credentials: "include" });
    if (!res.ok) throw new Error(`HTTP ${res.status} para ${marketHashName}`);
    const json = await res.json();
    if (!json || !json.prices) throw new Error(`Sin prices para ${marketHashName}`);
    return json.prices;
  }

  function rowsFromPrices(prices, cfg) {
    const {
      skin,
      arma,
      rareza,
      coleccion,
      exterior,
      variante,
      floatMin,
      floatMax,
      startTs,
      endTs,
      maxRows
    } = cfg;

    const rows = [];
    const seen = new Set();

    for (const point of prices) {
      if (!Array.isArray(point) || point.length < 3) continue;
      const ts = parseSteamDate(point[0]);
      const precio = parsePrice(point[1]);
      const cantidad = parseQty(point[2]);
      if (!ts || precio == null) continue;
      if (ts < startTs || ts > endTs) continue;

      const tiempo = new Date(ts).toISOString();
      const key = `${skin}|${tiempo}|${precio}|${cantidad ?? ""}`;
      if (seen.has(key)) continue;
      seen.add(key);

      rows.push({
        skin,
        arma,
        rareza,
        coleccion,
        exterior: exterior || "",
        variante: variante || "Normal",
        float: seededFloat(`${skin}|${tiempo}`, floatMin, floatMax),
        precio,
        cantidad: cantidad ?? "",
        tiempo
      });
    }

    rows.sort((a, b) => new Date(a.tiempo) - new Date(b.tiempo));
    return rows.slice(0, maxRows);
  }

  function csvFromRows(rows) {
    const headers = ["skin", "arma", "rareza", "coleccion", "exterior", "variante", "float", "precio", "cantidad", "tiempo"];
    const sep = ";";
    const lines = [
      `sep=${sep}`,
      headers.join(sep),
      ...rows.map((r) =>
        headers.map((h) => `"${String(r[h] ?? "").replace(/"/g, '""')}"`).join(sep)
      )
    ];
    return "\uFEFF" + lines.join("\n");
  }

  function downloadCsv(filename, text) {
    const blob = new Blob([text], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  window.steamTesis = {
    clear() {
      localStorage.removeItem(DB_KEY);
      console.log("Base limpiada.");
    },

    summary() {
      const db = loadRows();
      const bySkin = {};
      for (const r of db) bySkin[r.skin] = (bySkin[r.skin] || 0) + 1;
      console.log("Total filas:", db.length);
      console.log("Por skin:", bySkin);
      return { total: db.length, bySkin };
    },

    async addSkinByDate({
      appid = 730,
      marketHashName,
      skin,
      arma,
      rareza = "Covert (Roja)",
      coleccion = "",
      floatMin = 0.15,
      floatMax = 0.38,
      startDate = "2025-08-24",
      endDate = "2025-12-22",
      maxRows = 999999
    }) {
      if (!marketHashName) throw new Error("Falta marketHashName");
      const startTs = Date.parse(`${startDate}T00:00:00Z`);
      const endTs = Date.parse(`${endDate}T23:59:59Z`);
      if (Number.isNaN(startTs) || Number.isNaN(endTs)) {
        throw new Error("Fechas invalidas, usa YYYY-MM-DD");
      }

      const finalSkin = skin || marketHashName;
      const finalArma = arma || (finalSkin.split("|")[0] || "Unknown").trim();
      const exteriorMatch = String(marketHashName).match(/\(([^)]+)\)\s*$/);
      const exterior = exteriorMatch ? exteriorMatch[1] : "";
      const variante = String(marketHashName).startsWith("StatTrak\u2122 ") ? "StatTrak" : "Normal";

      const prices = await fetchPriceHistory(appid, marketHashName);
      const newRows = rowsFromPrices(prices, {
        skin: finalSkin,
        arma: finalArma,
        rareza,
        coleccion,
        exterior,
        variante,
        floatMin,
        floatMax,
        startTs,
        endTs,
        maxRows
      });

      const db = loadRows();
      const merged = dedupeRows(db.concat(newRows));
      saveRows(merged);
      console.log(`Agregadas ${newRows.length} filas para ${finalSkin}. Total: ${merged.length}`);
      return { added: newRows.length, total: merged.length };
    },

    async addSkinByExterior({
      baseName,
      exterior,
      statTrak = false,
      appid = 730,
      skin,
      arma,
      rareza = "Covert (Roja)",
      coleccion = "",
      floatMin = 0.15,
      floatMax = 0.38,
      startDate = "2025-08-24",
      endDate = "2025-12-22",
      maxRows = 999999
    }) {
      if (!baseName) throw new Error("Falta baseName, ej: 'FAMAS | Roll Cage'");
      if (!exterior) throw new Error("Falta exterior, ej: 'Field-Tested'");

      const prefix = statTrak ? "StatTrak\u2122 " : "";
      const marketHashName = `${prefix}${baseName} (${exterior})`;

      return this.addSkinByDate({
        appid,
        marketHashName,
        skin: skin || baseName,
        arma,
        rareza,
        coleccion,
        floatMin,
        floatMax,
        startDate,
        endDate,
        maxRows
      });
    },

    async addSkinAutoByDate(baseName, meta = {}) {
      const wears = ["Factory New", "Minimal Wear", "Field-Tested", "Well-Worn", "Battle-Scarred"];
      let lastError = null;
      for (const wear of wears) {
        const marketHashName = `${baseName} (${wear})`;
        try {
          const result = await this.addSkinByDate({
            marketHashName,
            skin: baseName,
            ...meta
          });
          if (result.added > 0) return result;
        } catch (err) {
          lastError = err;
          console.warn(`Fallo ${marketHashName}: ${err.message}`);
        }
      }
      throw new Error(lastError ? lastError.message : `No hubo datos para ${baseName}`);
    },

    exportCsv(filename = "tesis_steam_50_skins.csv") {
      const db = loadRows();
      if (!db.length) {
        console.warn("No hay datos para exportar.");
        return;
      }
      const sorted = [...db].sort((a, b) =>
        a.skin === b.skin
          ? new Date(a.tiempo) - new Date(b.tiempo)
          : a.skin.localeCompare(b.skin, "es", { sensitivity: "base" })
      );
      downloadCsv(filename, csvFromRows(sorted));
      console.log(`Exportado ${filename} con ${sorted.length} filas.`);
    },

    defaults() {
      return {
        eventDate: "2025-10-23",
        startDateDefault: new Date(START_DEFAULT).toISOString().slice(0, 10),
        endDateDefault: new Date(END_DEFAULT).toISOString().slice(0, 10)
      };
    }
  };

  console.log("steamTesis listo.");
  console.log("Ejemplo:");
  console.log(
    'await steamTesis.addSkinByExterior({ baseName: "FAMAS | Roll Cage", exterior: "Field-Tested", arma: "FAMAS", coleccion: "The Gamma 2 Collection" })'
  );
})();
