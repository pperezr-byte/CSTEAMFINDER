/*
Run this AFTER steamTesis is loaded.
This adds several skins with same date interval.
*/

(async () => {
  const items = [
    { base: "FAMAS | Roll Cage", arma: "FAMAS", coleccion: "The Gamma 2 Collection", maxRows: 120 },
    { base: "AK-47 | Neon Rider", arma: "AK-47", coleccion: "The Horizon Collection", maxRows: 120 },
    { base: "M4A4 | The Emperor", arma: "M4A4", coleccion: "The Prisma Collection", maxRows: 120 },
    { base: "AWP | Hyper Beast", arma: "AWP", coleccion: "The Falchion Collection", maxRows: 120 }
  ];

  for (const it of items) {
    try {
      await steamTesis.addSkinAutoByDate(it.base, {
        arma: it.arma,
        rareza: "Covert (Roja)",
        coleccion: it.coleccion,
        startDate: "2025-08-24",
        endDate: "2025-12-22",
        maxRows: it.maxRows
      });
    } catch (err) {
      console.warn(`No se pudo ${it.base}: ${err.message}`);
    }
  }

  steamTesis.summary();
})();
