# Pasos Rapidos (Laptop)

1. Abre Steam en navegador y entra a Community Market.
2. Presiona `F12` -> `Console`.
3. Abre el archivo `01_steam_loader.js`, copia todo y pegalo en la consola.
4. Ejecuta una prueba (eligiendo desgaste exacto):

```js
await steamTesis.addSkinByExterior({
  baseName: "FAMAS | Roll Cage",
  exterior: "Field-Tested",
  statTrak: false,
  arma: "FAMAS",
  rareza: "Covert (Roja)",
  coleccion: "The Gamma 2 Collection",
  startDate: "2025-08-24",
  endDate: "2025-12-22",
  maxRows: 120,
});
```

5. Repite con mas skins.
6. Revisa progreso:

```js
steamTesis.summary()
```

7. Exporta CSV final:

```js
steamTesis.exportCsv("tesis_50_skins_covert_steam.csv")
```
