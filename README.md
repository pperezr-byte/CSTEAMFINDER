# Tesis - Recoleccion de datos Steam/CSFloat

Scripts para extraer series historicas de precio/cantidad y generar base estructurada:
`skin, arma, rareza, coleccion, float, precio, cantidad, tiempo`.

## Script principal (Steam)

- `steam_tesis_collector.js`
- Funciones clave:
  - `steamTesis.addSkinByDate(...)`
  - `steamTesis.addSkinAutoByDate(...)`
  - `steamTesis.summary()`
  - `steamTesis.exportCsv(...)`

## Carpeta para laptop (copiar/pegar)

- `laptop_copy_paste/00_PASOS_RAPIDOS.md`
- `laptop_copy_paste/01_steam_loader.js`
- `laptop_copy_paste/02_bulk_example.js`

## Rango recomendado para tesis

60 dias antes y 60 dias despues del `2025-10-23`:
- Inicio: `2025-08-24`
- Fin: `2025-12-22`

## Nota

No se almacenan cookies ni credenciales en este repositorio.
