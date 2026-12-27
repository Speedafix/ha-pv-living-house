# PV Living House

![PV Living House Vorschau](images/preview.png)

Moderne Lovelace-Canvas-Karte für Home Assistant: Dein Haus als Wetter-Bühne
(Tag/Nacht × trocken/Regen/Schnee-Hagel), animierte Energieflüsse als
Licht-Partikel, Glas-Chips für PV, Haus, Batterie, Netz und Tesla,
vier Solar-Strings als Balken und Prognose heute/morgen/übermorgen.

## Installation (HACS)

1. HACS → Benutzerdefinierte Repositories → `Speedafix/ha-pv-living-house`, Kategorie **Dashboard**.
2. „PV Living House“ installieren, Dashboard neu laden.

## Konfiguration

```yaml
type: custom:pv-living-house-card
title: PV · Living House
images:
  day: /api/image/serve/…/original
  day_rain: /api/image/serve/…/original
  day_extreme: /api/image/serve/…/original
  night: /api/image/serve/…/original
  night_rain: /api/image/serve/…/original
  night_extreme: /api/image/serve/…/original
```

Alle Entitäten sind konfigurierbar (`pv_entity`, `house_entity`,
`battery_soc_entity`, `battery_power_entity`, `grid_entity`,
`tesla_soc_entity`, `forecast_today_entity`, `forecast_tomorrow_entity`,
`forecast_day3_entity`, `strings` mit `name`/`entity`/`max`).

Lizenz: MIT
