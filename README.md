# El ritmo del gas vehicular en Colombia

Dónde y a qué ritmo se instalan equipos de gas natural vehicular en Colombia, con datos abiertos que se actualizan solos cada día.

**[Ver el dashboard](https://july8704.github.io/vehiculos-gnc/)**

[![Dashboard: titular con la variación anual, cifras y línea mensual](img/dashboard.png)](https://july8704.github.io/vehiculos-gnc/)

## Qué responde

- Cuántas instalaciones se registran por mes y por año.
- Qué departamentos y municipios las concentran.
- Dónde suben o bajan frente al mismo periodo del año anterior.
- Cómo se reparten según el estado del registro.

<img src="img/celular.png" alt="Mapa de instalaciones por municipio en un celular" width="300">

## Cómo funciona

```mermaid
flowchart LR
  A[API datos.gov.co] -->|consultas agregadas| B[Extraer y validar]
  B -->|pasa| C[data/]
  B -->|falla| D[Quedan los últimos datos buenos]
  C --> E[Dashboard en GitHub Pages]
```

GitHub Actions corre todo una vez al día, sin servidor ni claves.

- **Privacidad:** la fuente publica placa, VIN y chip. Este proyecto nunca los descarga: pide los datos ya agregados, y una validación detiene la publicación si aparece algo con forma de placa o VIN.
- **Calidad:** la suma de la tabla debe coincidir con el total de la fuente. Si el total cae más de 5 %, no se publica hasta revisarlo.
- **Historial:** la fuente corrige registros antiguos. Cada cambio queda en el historial de Git de `data/`.

## Los datos

| Archivo | Contenido |
|---|---|
| [`instalaciones.csv`](data/instalaciones.csv) | Instalaciones por año, mes, municipio y estado |
| [`municipios.csv`](data/municipios.csv) | Nombre, departamento y coordenadas de cada código DANE |
| [`metadatos.json`](data/metadatos.json) | Fecha, totales y controles de calidad |

Fuente: [Consulta Vehículos con Instalación de Gas Natural Comprimido Vehicular](https://www.datos.gov.co/d/5ue6-jtmx), datos.gov.co.

### Limitaciones

- Son instalaciones registradas desde 2022, no todo el parque a gas.
- Hay más registros que placas distintas, así que una instalación no siempre es un vehículo distinto.
- El último mes con datos es provisional y no entra en las comparaciones.
- Una caída reciente puede ser real o un retraso en el reporte.

## Ejecutarlo

Necesita Python 3.12 o superior.

```bash
PYTHONPATH=src python -m gnc.actualizar   # extrae, valida y escribe data/

mkdir -p sitio && cp -r docs/. sitio/ && cp -r data sitio/
python -m http.server -d sitio            # dashboard en http://localhost:8000

pip install pytest && pytest              # pruebas
```

## Desarrollo guiado por especificaciones

El proyecto se construyó con SDD y con Claude como asistente: primero la especificación, luego el plan y las tareas, y solo después el código.

[Especificación](specs/001-vehiculos-gnc/spec.md) · [Exploración de la fuente](specs/001-vehiculos-gnc/exploracion.md) · [Plan técnico](specs/001-vehiculos-gnc/plan.md) · [Tareas](specs/001-vehiculos-gnc/tasks.md)

Siguen un tablero en Power BI y un chatbot para consultar los datos.

---

**Julio César Correa Archibold** · [GitHub](https://github.com/july8704) · [LinkedIn](https://www.linkedin.com/in/msc-juliocorreaarchibold)
