# Plan técnico 001: Conversiones a gas natural vehicular en Colombia

- **Estado:** aprobado el 2026-12-22
- **Especificación:** [spec.md](spec.md), aprobada el 2026-12-22
- **Alcance de este plan:** etapas 1 (extracción) y 2 (dashboard HTML) en detalle. Las etapas 3 y 4 tendrán su propio plan cuando la tabla publicada sea estable.

## 1. Arquitectura

```mermaid
flowchart LR
  A[API datos.gov.co] -->|consultas agregadas| B[extraer]
  B --> C[validar]
  C -->|pasa| D[data/ en el repo]
  C -->|falla| E[ejecución fallida, datos previos intactos]
  D --> F[GitHub Pages: dashboard]
  D --> G[Power BI]
  D --> H[Chatbot]
```

Todo corre en una sola ejecución diaria de GitHub Actions. No hay servidor ni base de datos: los archivos de `data/` son la única fuente para las etapas siguientes.

## 2. Decisiones técnicas

| # | Decisión | Motivo |
|---|---|---|
| T-1 | Python con biblioteca estándar; `pytest` solo para pruebas | Son pocas consultas y tablas pequeñas. Menos dependencias que mantener |
| T-2 | Agregar en la API con SoQL (`$select`, `$group`) | Cumple RP-1: los identificadores nunca salen del portal |
| T-3 | CSV para tablas y JSON para metadatos | Se leen desde el navegador, Power BI y Python, y Git muestra los cambios |
| T-4 | Dashboard en HTML, CSS y JavaScript sin proceso de compilación | Se publica tal cual en GitHub Pages |
| T-5 | Archivos nuevos en una carpeta temporal, que se copian a `data/` solo si pasan la validación | Cumple RE-4 |

## 3. Estructura del repositorio

```
vehiculos-gnc/
├── .github/workflows/actualizar.yml
├── data/
│   ├── instalaciones.csv
│   ├── municipios.csv
│   └── metadatos.json
├── docs/                  # dashboard
├── specs/001-vehiculos-gnc/
├── src/gnc/
│   ├── api.py             # consultas, reintentos
│   ├── transformar.py     # tipos, "Sin dato"
│   ├── validar.py         # reglas RC y RP
│   └── actualizar.py      # orquesta todo
├── tests/
└── README.md
```

## 4. Consultas a la API

Base: `https://www.datos.gov.co/resource/5ue6-jtmx.json`

**Q1. Instalaciones agregadas**

```sql
SELECT anio_instalacion, mes_instalacion, codigo_municipio_dane, estado,
       count(*) AS instalaciones
GROUP BY anio_instalacion, mes_instalacion, codigo_municipio_dane, estado
ORDER BY anio_instalacion, mes_instalacion, codigo_municipio_dane, estado
```

**Q2. Municipios**

```sql
SELECT codigo_municipio_dane, municipio_instalacion, departamento_instalacion,
       latitud_municipio, longitud_municipio, count(*) AS registros
GROUP BY codigo_municipio_dane, municipio_instalacion, departamento_instalacion,
         latitud_municipio, longitud_municipio
```

**Q3. Control**

```sql
SELECT count(*) AS total, count(distinct placa) AS placas_distintas,
       max(fecha_instalacion) AS ultima_instalacion
```

- Las consultas se paginan hasta recibir una página incompleta.
- Cada consulta tiene límite de tiempo y tres reintentos con espera creciente.
- Q3 se ejecuta antes y después de Q1. Si el total cambió, la fuente se actualizó a mitad del proceso y se repite todo una vez.

## 5. Modelo de datos

**`instalaciones.csv`**: una fila por combinación de año, mes, municipio y estado.

| Columna | Tipo | Nota |
|---|---|---|
| `anio` | entero | Vacío si no hay fecha |
| `mes` | entero, 1 a 12 | Vacío si no hay fecha |
| `codigo_dane` | texto de 5 dígitos | Conserva el cero inicial (`05001`). `00000` = "Sin dato" (`SIN DEFINIR` o código sin 5 dígitos) |
| `estado` | texto | Tal como viene de la fuente |
| `instalaciones` | entero | |

**`municipios.csv`**: una fila por código DANE.

| Columna | Tipo |
|---|---|
| `codigo_dane` | texto de 5 dígitos |
| `municipio`, `departamento` | texto |
| `latitud`, `longitud` | decimal |

Si un código trae varios nombres o coordenadas, se usa la combinación con más registros y la excepción queda en los metadatos.

**`metadatos.json`**: fecha de la última actualización con cambios, total de la fuente, placas distintas, última instalación, registros sin fecha, registros sin municipio y excepciones de DANE.

Es un modelo en estrella: `instalaciones` es la tabla de hechos y `municipios` la dimensión. Power BI lo puede usar sin transformaciones.

## 6. Validaciones

| Regla | Comprobación | Si falla |
|---|---|---|
| RC-1 | Suma de `instalaciones` = total de Q3 | Detiene |
| RC-2 | Conteo de registros sin fecha o municipio | Informa |
| RC-3 | Un municipio por código DANE | Informa |
| RC-4 | El total no cae más de 5 % | Detiene |
| RC-5 | Total frente a placas distintas | Informa |
| RP-3 | Los encabezados son exactamente los esperados y ningún valor tiene formato de placa o VIN | Detiene |

La fecha de extracción cambia todos los días, así que RE-5 compara solo el contenido de los datos. Si no cambió nada, no hay commit.

## 7. Automatización

- **Horario:** 11:07 UTC (6:07 a. m. en Colombia), fuera de la hora en punto para evitar demoras de GitHub. La actualización de la fuente observada fue cerca de las 06:20 UTC.
- **A demanda:** botón manual en la pestaña Actions.
- **Permisos:** solo escritura de contenido en este repositorio. No se necesitan claves.
- **Caída legítima mayor a 5 %:** la ejecución manual tiene una opción para aceptarla tras revisarla.
- **Pasos:** pruebas → extracción → validación → commit si hay cambios.
- **Aviso de fallo:** el correo que GitHub envía por defecto al dueño.

## 8. Dashboard

Una sola página, pensada primero para celular:

1. Encabezado con la fecha de los datos.
2. Filtros: año, departamento y estado.
3. Indicadores: instalaciones del periodo y variación frente al mismo periodo del año anterior.
4. Línea mensual, con el último mes con datos marcado como provisional.
5. Barras por departamento y tabla de municipios.
6. Mapa de puntos por municipio.
7. Distribución por estado.
8. Fuente, limitaciones y aviso si los datos tienen más de 7 días.

La comparación anual va de enero al mes anterior al último con datos, contra los mismos meses del año anterior. El último mes con datos es provisional porque la fuente llega con retraso.

**Tema visual:** el de las publicaciones de LinkedIn del autor. Fondo blanco cuadriculado, azul noche `#16233a`, rojo ladrillo `#a8322b` para el énfasis, azul acero `#2f5d8a` y ocre `#b9781a` para los datos; Playfair Display e IBM Plex, servidas desde el propio sitio.

**Publicación:** `publicar.yml` une `docs/` y `data/` y los despliega en GitHub Pages cuando cambia el dashboard o termina una actualización de datos.

## 9. Pruebas

- **Unitarias:** transformación y cada validación, con respuestas de API inventadas (sin placas reales).
- **De fallo:** error de la API, respuesta vacía, caída mayor a 5 % y columna `placa` agregada a propósito.
- **De extremo a extremo:** ejecución real en GitHub Actions y comparación con el conteo de la API.

## 10. Orden de trabajo

1. **Prueba de acceso.** Un flujo mínimo que ejecuta Q3 desde GitHub Actions. Si datos.gov.co lo bloquea, se detiene el trabajo y se elige otra opción, como ejecutar la extracción en un equipo propio.
2. Exploración: valores de `estado`, registros vacíos, duplicados y códigos DANE.
3. Extracción, validaciones y pruebas.
4. Automatización diaria.
5. Dashboard y GitHub Pages.
6. README con capturas y enlace desde el perfil.

La lista detallada irá en `tasks.md` cuando se apruebe este plan.
