# Tareas 001: Conversiones a gas natural vehicular en Colombia

Derivadas de [plan.md](plan.md), aprobado el 2026-12-22. Cubren las etapas 1 y 2.

## Bloque A. Prueba de acceso y exploración

- [x] **A1.** Flujo mínimo que consulta el total de registros desde GitHub Actions. *Si falla, el trabajo se detiene aquí.*
- [x] **A2.** Listar los valores de `estado`, los registros sin fecha o municipio, los duplicados y las excepciones de código DANE.
- [x] **A3.** Registrar los hallazgos en `exploracion.md` y ajustar la especificación o el plan si hace falta.

## Bloque B. Extracción (RE, RP)

- [x] **B1.** `api.py`: consultas, paginación, límite de tiempo y reintentos.
- [x] **B2.** `transformar.py`: tipos, código DANE de 5 dígitos y "Sin dato".
- [x] **B3.** `validar.py`: reglas RC-1 a RC-5 y RP-3.
- [x] **B4.** `actualizar.py`: orquesta, usa carpeta temporal y detecta si hubo cambios.
- [x] **B5.** Pruebas unitarias y de fallo.

## Bloque C. Automatización

- [x] **C1.** `actualizar.yml`: horario diario, botón manual y commit solo si hay cambios.
- [x] **C2.** Primera ejecución real y comparación con el total de la API.
- [x] **C3.** Eliminar el flujo de prueba del bloque A.

## Bloque D. Dashboard

- [ ] **D1.** Estructura, filtros e indicadores.
- [ ] **D2.** Línea mensual, barras por departamento, tabla de municipios y distribución por estado.
- [ ] **D3.** Mapa por municipio.
- [ ] **D4.** Fuente, limitaciones y aviso de datos con más de 7 días.
- [ ] **D5.** Publicar en GitHub Pages y comparar los totales con `instalaciones.csv`.

## Bloque E. Cierre

- [ ] **E1.** README con capturas, fuente y cómo ejecutarlo.
- [ ] **E2.** Actualizar el enlace en el perfil.
- [ ] **E3.** Revisar los criterios de aceptación de las etapas 1 y 2.
