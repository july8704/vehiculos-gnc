# Especificación 001: Conversiones a gas natural vehicular en Colombia

- **Estado:** aprobada el 2026-12-22
- **Autor:** Julio César Correa Archibold
- **Fecha:** 2026-12-22
- **Ciclo SDD:** **especificación** → plan técnico → tareas → implementación

## 1. Problema

El dataset público de vehículos con instalación de Gas Natural Comprimido Vehicular (GNCV) se actualiza a diario, pero se publica como un listado de registros individuales. Para saber dónde y a qué ritmo se convierten los vehículos hay que descargarlo y procesarlo.

## 2. Objetivo

Publicar una vista siempre actualizada de las instalaciones de GNCV en Colombia, por fecha, territorio y estado, sin exponer datos que identifiquen vehículos.

### Preguntas que debe responder

1. ¿Cuántas instalaciones se registran por mes y por año, y cómo cambia el ritmo?
2. ¿Qué departamentos y municipios concentran las instalaciones?
3. ¿Qué territorios crecen o caen frente al mismo periodo del año anterior?
4. ¿Cómo se distribuyen los registros según su estado?

## 3. Fuente de datos

| Atributo | Valor |
|---|---|
| Nombre | Consulta Vehículos con Instalación de Gas Natural Comprimido Vehicular (AUTOMATIZADO) |
| Portal | datos.gov.co (API Socrata) |
| Identificador | `5ue6-jtmx` |
| Enlace | https://www.datos.gov.co/d/5ue6-jtmx |
| Registros | 81.070 (consulta del 2026-10-10) |
| Periodo | Instalaciones de 2022 a 2026 |

### Campos

| Campo | Uso |
|---|---|
| `anio_instalacion`, `mes_instalacion` | Dimensión de tiempo |
| `fecha_instalacion` | Solo para conocer la fecha más reciente |
| `departamento_instalacion`, `municipio_instalacion`, `codigo_municipio_dane` | Dimensión territorial |
| `latitud_municipio`, `longitud_municipio` | Mapa (coordenadas del municipio, no del vehículo) |
| `estado` | Dimensión de estado |
| `dia_instalacion` | No se usa |
| `placa`, `vin`, `idrom_chip` | **Excluidos** (ver sección 5) |

## 4. Alcance

El proyecto se entrega en cuatro etapas. Cada una funciona por sí sola.

| Etapa | Entregable |
|---|---|
| 1. Extracción | Proceso diario en GitHub Actions que consulta la API y publica datos agregados |
| 2. Dashboard HTML | Página pública en GitHub Pages |
| 3. Power BI | Tablero construido con Power BI Desktop conectado por MCP |
| 4. Chatbot | Consulta de los datos agregados en lenguaje natural |

### Fuera de alcance

- Consultar vehículos individuales.
- Estimar el parque total a gas: la fuente contiene instalaciones desde 2022, no todo el parque histórico.
- Pronósticos.
- Cruces con ventas, precios o agentes de GNCV. Pueden ser una especificación posterior.

## 5. Requisitos

### Privacidad

- **RP-1.** El proceso nunca descarga `placa`, `vin` ni `idrom_chip`. La agregación se pide a la API, de modo que los registros individuales no salen del portal.
- **RP-2.** Se permite pedir a la API un *conteo* de placas distintas, porque devuelve solo un número y sirve para medir duplicados.
- **RP-3.** Una prueba automática falla si alguno de esos tres campos aparece en los datos publicados.

### Extracción

- **RE-1.** Se ejecuta una vez al día y también a demanda.
- **RE-2.** Publica una tabla con una fila por año, mes, municipio y estado, y su número de instalaciones.
- **RE-3.** Publica metadatos: fecha de la extracción, total de registros en la fuente y fecha de instalación más reciente.
- **RE-4.** Si la API falla o una validación no pasa, conserva los últimos datos buenos y la ejecución queda marcada como fallida.
- **RE-5.** Si los datos no cambiaron, no crea un commit.

### Calidad de datos

- **RC-1.** La suma de instalaciones de la tabla es igual al total de registros de la fuente.
- **RC-2.** Los registros sin fecha o sin municipio (incluido el valor `SIN DEFINIR`) se conservan como "Sin dato" y se informa cuántos son.
- **RC-3.** Cada código DANE corresponde a un solo municipio. Las excepciones se informan.
- **RC-4.** Si el total cae más de 5 % frente a la extracción anterior, no se publica y se revisa.
- **RC-5.** Se informa la diferencia entre registros y placas distintas.

### Dashboard HTML

- **RD-1.** Responde las cuatro preguntas de la sección 2, con filtros por año, departamento y estado.
- **RD-2.** Muestra la fecha de actualización, la fuente y sus limitaciones.
- **RD-3.** Marca como provisional el último mes con datos y lo excluye de las comparaciones con años anteriores.
- **RD-4.** Se lee bien en celular.

### Power BI y chatbot

- **RB-1.** El tablero usa los mismos datos publicados y sus totales coinciden con el dashboard HTML.
- **RB-2.** El chatbot responde solo con los datos agregados, indica el periodo usado y dice cuándo no tiene la respuesta.
- **RB-3.** Ninguna clave de API queda en el repositorio ni en la página pública.

## 6. Criterios de aceptación

**Etapa 1** (cumplida el 2026-12-23)

- [x] Una ejecución en GitHub Actions termina bien y publica la tabla y los metadatos.
- [x] El total publicado coincide con el conteo de la API en ese momento.
- [x] La prueba de privacidad pasa y falla cuando se le agrega a propósito una columna `placa`.
- [x] Con una respuesta de error simulada, los datos anteriores quedan intactos.

**Etapa 2**

- [ ] La página pública carga y responde las cuatro preguntas.
- [ ] Los totales de la página coinciden con la tabla publicada.

**Etapa 3**

- [ ] Los totales por año y departamento coinciden con los de la etapa 2.

**Etapa 4**

- [ ] Responde bien al menos 9 de 10 preguntas de prueba con respuesta conocida.
- [ ] Rechaza una pregunta sobre una placa específica.

## 7. Supuestos y riesgos

| Tema | Situación | Cómo se resuelve |
|---|---|---|
| Acceso a la API desde GitHub Actions | Comprobado el 2026-12-22 | Ver [exploracion.md](exploracion.md) |
| Significado de `estado` | Dos valores: `ACTIVO` e `INACTIVO`, sin definición encontrada | Mostrarlos sin interpretarlos |
| Una fila puede no ser un vehículo | Hay 1,5 % más registros que placas | RC-5. Mientras tanto se habla de "instalaciones", no de "vehículos" |
| Tarea programada inactiva | GitHub desactiva las tareas programadas de repos públicos tras 60 días sin actividad | Aviso visible si los datos tienen más de 7 días |
| Cambios en la fuente | Pueden renombrar columnas | La validación falla sin tocar los últimos datos buenos |

## 8. Decisiones

| # | Decisión | Estado |
|---|---|---|
| D-1 | Descartar placa, VIN y chip | Aprobada |
| D-2 | Extracción diaria con GitHub Actions | Aprobada |
| D-3 | Publicar por mes, no por día | Aprobada |
| D-4 | Dashboard en GitHub Pages | Aprobada |
| D-5 | Tecnología del chatbot | Se decide antes de la etapa 4 |
