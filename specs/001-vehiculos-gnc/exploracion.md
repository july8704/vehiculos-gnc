# Exploración de la fuente

Consulta del 2026-12-22 desde GitHub Actions con `scripts/explorar.py`. Solo se pidieron conteos y agregados.

## Resultados

| Aspecto | Resultado |
|---|---|
| Acceso desde GitHub Actions | Funciona, sin claves |
| Registros | 82.183 |
| Placas distintas | 80.920 (1.263 menos que registros, 1,5 %) |
| VIN distintos | 8.760. No sirve para identificar vehículos |
| Fechas | 2022-01-01 a 2026-11-30, sin vacíos |
| Estados | `ACTIVO` 76.365 (92,9 %), `INACTIVO` 5.818 (7,1 %) |
| Códigos DANE | 112, cada uno con un solo nombre y coordenada |
| Sin municipio | Ningún campo vacío, pero hay 4 registros con departamento `SIN DEFINIR` y al menos un código de 1 dígito |

### Instalaciones por año

| Año | Registros |
|---|---|
| 2022 | 12.544 |
| 2023 | 19.809 |
| 2024 | 23.560 |
| 2025 | 16.771 |
| 2026 (hasta noviembre) | 9.499 |

Entre enero y octubre hay 8.974 registros en 2026 y 14.498 en 2025: 38,1 % menos. Puede ser una caída real o un retraso en el reporte. La fuente no permite distinguirlo.

## Cambios que se derivan

1. **Mes parcial.** El 22 de diciembre no había registros de diciembre, y noviembre tenía 525 frente a 1.089 de octubre. El calendario no basta para saber si un mes está completo. *Regla nueva:* el último mes con datos siempre se marca como provisional y se excluye de las comparaciones.
2. **"Sin dato".** La fuente no usa vacíos sino `SIN DEFINIR`. La transformación convierte ese valor y los códigos que no tengan 5 dígitos en `00000`.
3. **Estado.** Son solo dos valores. Su significado no está documentado en lo consultado, así que el dashboard los muestra sin interpretarlos.
4. **Instalaciones, no vehículos.** Hay placas repetidas, así que se mantiene el término "instalaciones".
5. **La fuente corrige su historia.** Entre el 22 y el 23 de diciembre el total bajó de 82.183 a 82.166, con ajustes en años anteriores. Por eso cada ejecución vuelve a leer todo el periodo, y el historial de Git de `data/` deja ver cada corrección.
