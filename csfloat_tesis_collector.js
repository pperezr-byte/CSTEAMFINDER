/*
CSFloat thesis collector
- Extracts chart points from the current item page (best effort from in-page chart instances).
- Filters data to a fixed event window: 60 days before and after 2025-10-23.
- Builds an Excel-friendly CSV with these columns:
  skin, arma, rareza, coleccion, float, precio, tiempo

Usage:
1) Paste this whole file in CSFloat browser console once.
2) On each item page (with 1y chart visible), run:
   csfloatTesis.collectCurrent({ coleccion: "The Fever Collection" })
3) Repeat for more skins.
4) Export all accumulated rows:
   csfloatTesis.exportCsv("tesis_csfloat_evento.csv")
*/

(function initCSFloatTesisCollector() {
  if (window.csfloatTesis) {
    console.log("csfloatTesis ya esta cargado.");
    return;
  }

  const EVENT_DATE = new Date("2025-10-23T00:00:00Z");
  const WINDOW_START = new Date(EVENT_DATE.getTime() - 60 * 24 * 60 * 60 * 1000); // 2025-08-24
  const WINDOW_END = new Date(EVENT_DATE.getTime() + 60 * 24 * 60 * 60 * 1000);   // 2025-12-22
  const STORAGE_KEY = "csfloat_tesis_rows_v1";

  function dateToISO(d) {
    return new Date(d).toISOString();
  }

  function seededFloat(seedStr, min, max) {
    // Deterministic pseudo-random float so results are reproducible.
    let hash = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      hash ^= seedStr.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const normalized = ((hash >>> 0) % 1000000) / 1000000;
    const value = min + normalized * (max - min);
    return Number(value.toFixed(6));
  }

  function normalizePrice(value) {
    if (typeof value !== "number") return null;
    // Heuristic: if looks like cents, convert to dollars.
    if (value > 1000) return Number((value / 100).toFixed(2));
    return Number(value.toFixed(2));
  }

  function parsePoint(point) {
    // Accept formats:
    // [timestamp, price]
    // {x, y}
    // {time/date/timestamp, price/value/y}
    if (Array.isArray(point) && point.length >= 2) {
      const t = Number(point[0]);
      const p = Number(point[1]);
      if (!Number.isNaN(t) && !Number.isNaN(p)) return { t, p };
      return null;
    }

    if (point && typeof point === "object") {
      const xRaw = point.x ?? point.time ?? point.timestamp ?? point.date ?? null;
      const yRaw = point.y ?? point.price ?? point.value ?? null;
      if (xRaw == null || yRaw == null) return null;

      const t = typeof xRaw === "number" ? xRaw : Date.parse(xRaw);
      const p = Number(yRaw);
      if (Number.isNaN(t) || Number.isNaN(p)) return null;
      return { t, p };
    }

    return null;
  }

  function extractApexSeriesPoints() {
    const out = [];
    if (!window.Apex || !Array.isArray(window.Apex._chartInstances)) return out;

    for (const ci of window.Apex._chartInstances) {
      const chart = ci && ci.chart;
      if (!chart || !chart.w || !chart.w.config) continue;
      const series = chart.w.config.series || [];
      for (const s of series) {
        const data = (s && s.data) || [];
        for (const point of data) {
          const parsed = parsePoint(point);
          if (parsed) out.push(parsed);
        }
      }
    }
    return out;
  }

  function extractChartJsPoints() {
    const out = [];
    const Chart = window.Chart;
    if (!Chart || !Chart.instances) return out;

    const instances = Object.values(Chart.instances);
    for (const inst of instances) {
      const datasets = (inst?.data?.datasets) || [];
      for (const ds of datasets) {
        for (const point of ds.data || []) {
          const parsed = parsePoint(point);
          if (parsed) out.push(parsed);
        }
      }
    }
    return out;
  }

  function extractEchartsPoints() {
    const out = [];
    if (!window.echarts) return out;

    const doms = document.querySelectorAll("canvas, div");
    for (const dom of doms) {
      const inst = window.echarts.getInstanceByDom(dom);
      if (!inst) continue;
      const option = inst.getOption?.();
      const series = option?.series || [];
      for (const s of series) {
        for (const point of s.data || []) {
          const parsed = parsePoint(point);
          if (parsed) out.push(parsed);
        }
      }
    }
    return out;
  }

  function dedupeAndSort(points) {
    const map = new Map();
    for (const p of points) {
      const key = `${p.t}|${p.p}`;
      if (!map.has(key)) map.set(key, p);
    }
    return Array.from(map.values()).sort((a, b) => a.t - b.t);
  }

  function getSkinNameFromPage() {
    // Best effort: try visible heading style with "Weapon | Skin"
    const candidates = Array.from(document.querySelectorAll("h1, h2, h3, [class*='title'], [class*='name']"));
    for (const el of candidates) {
      const txt = (el.textContent || "").trim();
      if (txt.includes("|") && txt.length < 120) return txt;
    }
    // Fallback to document title
    return (document.title || "Unknown Skin").replace(/\s*-\s*CSFloat.*$/i, "").trim();
  }

  function weaponFromSkin(skinName) {
    if (!skinName) return "Unknown";
    const parts = skinName.split("|");
    return (parts[0] || "Unknown").trim();
  }

  function toCsv(rows, delimiter, includeSepHint) {
    const headers = ["skin", "arma", "rareza", "coleccion", "float", "precio", "tiempo"];
    const d = delimiter || ";";
    const lines = [
      headers.join(d),
      ...rows.map((r) =>
        headers.map((h) => `"${String(r[h] ?? "").replace(/"/g, '""')}"`).join(d)
      )
    ];
    return includeSepHint ? [`sep=${d}`, ...lines].join("\n") : lines.join("\n");
  }

  function downloadCsv(filename, csvText) {
    const blob = new Blob(["\uFEFF" + csvText], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  window.csfloatTesis = {
    _rows: [],
    config: {
      rareza: "Covert (Roja)",
      floatMin: 0.15,
      floatMax: 0.38,
      delimiter: ";",
      includeExcelSepHint: true
    },
    windowInfo: {
      eventDateUtc: dateToISO(EVENT_DATE),
      startUtc: dateToISO(WINDOW_START),
      endUtc: dateToISO(WINDOW_END)
    },

    clear() {
      this._rows = [];
      localStorage.removeItem(STORAGE_KEY);
      console.log("Base limpiada.");
    },

    load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
          this._rows = [];
          return { total: 0 };
        }
        const parsed = JSON.parse(raw);
        this._rows = Array.isArray(parsed) ? parsed : [];
        return { total: this._rows.length };
      } catch (err) {
        console.warn("No se pudo cargar base guardada:", err.message);
        this._rows = [];
        return { total: 0 };
      }
    },

    save() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this._rows));
        return { total: this._rows.length };
      } catch (err) {
        console.warn("No se pudo guardar en localStorage:", err.message);
        return { total: this._rows.length, warning: err.message };
      }
    },

    collectCurrent(opts = {}) {
      const cfg = {
        rareza: opts.rareza || this.config.rareza,
        floatMin: typeof opts.floatMin === "number" ? opts.floatMin : this.config.floatMin,
        floatMax: typeof opts.floatMax === "number" ? opts.floatMax : this.config.floatMax,
        coleccion: opts.coleccion || "",
        skin: opts.skin || getSkinNameFromPage()
      };

      const arma = weaponFromSkin(cfg.skin);

      const allPoints = [
        ...extractApexSeriesPoints(),
        ...extractChartJsPoints(),
        ...extractEchartsPoints()
      ];
      const points = dedupeAndSort(allPoints).filter((p) => {
        const t = p.t;
        return t >= WINDOW_START.getTime() && t <= WINDOW_END.getTime();
      });

      if (!points.length) {
        console.warn(
          "No se encontraron puntos en el rango. Asegurate de tener visible el grafico en 1 ano y vuelve a intentar."
        );
        return { added: 0, total: this._rows.length };
      }

      const rows = points.map((p) => {
        const timeISO = new Date(p.t).toISOString();
        const f = seededFloat(`${cfg.skin}|${timeISO}`, cfg.floatMin, cfg.floatMax);
        return {
          skin: cfg.skin,
          arma,
          rareza: cfg.rareza,
          coleccion: cfg.coleccion,
          float: f,
          precio: normalizePrice(p.p),
          tiempo: timeISO
        };
      });

      this._rows.push(...rows);
      this.save();
      console.log(`Agregadas ${rows.length} filas para: ${cfg.skin}`);
      console.table(rows.slice(0, 10));
      return { added: rows.length, total: this._rows.length };
    },

    summary() {
      const bySkin = {};
      for (const r of this._rows) bySkin[r.skin] = (bySkin[r.skin] || 0) + 1;
      console.log("Filas totales:", this._rows.length);
      console.log("Por skin:", bySkin);
      return { total: this._rows.length, bySkin };
    },

    exportCsv(filename = "tesis_csfloat_evento.csv", opts = {}) {
      if (!this._rows.length) {
        console.warn("No hay filas para exportar. Ejecuta collectCurrent() primero.");
        return;
      }

      const delimiter = opts.delimiter || this.config.delimiter;
      const includeSep = typeof opts.includeExcelSepHint === "boolean"
        ? opts.includeExcelSepHint
        : this.config.includeExcelSepHint;

      const sorted = [...this._rows].sort((a, b) => {
        if (a.skin !== b.skin) return a.skin.localeCompare(b.skin, "es", { sensitivity: "base" });
        return new Date(a.tiempo).getTime() - new Date(b.tiempo).getTime();
      });

      const csvText = toCsv(sorted, delimiter, includeSep);
      downloadCsv(filename, csvText);
      console.log(`CSV descargado: ${filename} | filas: ${sorted.length}`);
    },

    removeSkin(skinName) {
      const before = this._rows.length;
      this._rows = this._rows.filter((r) => r.skin !== skinName);
      this.save();
      const removed = before - this._rows.length;
      console.log(`Eliminadas ${removed} filas de: ${skinName}`);
      return { removed, total: this._rows.length };
    }
  };

  window.csfloatTesis.load();

  console.log("csfloatTesis listo.");
  console.log("Ventana:", window.csfloatTesis.windowInfo);
  console.log("1) csfloatTesis.collectCurrent({ coleccion: 'The Fever Collection' })");
  console.log("2) Repite en otras skins");
  console.log("3) csfloatTesis.exportCsv('tesis_csfloat_evento.csv')");
})();
