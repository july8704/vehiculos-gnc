"""Prueba de acceso y exploración de la fuente (tareas A1 y A2).

Solo pide conteos y agregados: nunca descarga placa, VIN ni chip.
"""
import json
import sys
import urllib.error
import urllib.parse
import urllib.request

BASE = "https://www.datos.gov.co/resource/5ue6-jtmx.json"

CONSULTAS = {
    "total": {"$select": "count(*) AS total"},
    "placas_distintas": {"$select": "count(distinct placa) AS placas_distintas"},
    "vin_distintos": {"$select": "count(distinct vin) AS vin_distintos"},
    "rango_fechas": {
        "$select": "min(fecha_instalacion) AS primera, max(fecha_instalacion) AS ultima"
    },
    "por_estado": {"$select": "estado, count(*) AS n", "$group": "estado", "$order": "n DESC"},
    "por_anio": {
        "$select": "anio_instalacion, count(*) AS n",
        "$group": "anio_instalacion",
        "$order": "anio_instalacion",
    },
    "sin_fecha": {"$select": "count(*) AS n", "$where": "fecha_instalacion IS NULL"},
    "sin_municipio": {"$select": "count(*) AS n", "$where": "codigo_municipio_dane IS NULL"},
    "por_departamento": {
        "$select": "departamento_instalacion, count(*) AS n",
        "$group": "departamento_instalacion",
        "$order": "n DESC",
    },
    "municipios": {
        "$select": "codigo_municipio_dane, municipio_instalacion, departamento_instalacion, "
        "latitud_municipio, longitud_municipio, count(*) AS n",
        "$group": "codigo_municipio_dane, municipio_instalacion, departamento_instalacion, "
        "latitud_municipio, longitud_municipio",
        "$limit": "5000",
    },
    "por_mes": {
        "$select": "anio_instalacion, mes_instalacion, count(*) AS n",
        "$group": "anio_instalacion, mes_instalacion",
        "$limit": "5000",
    },
}


def consultar(parametros):
    url = BASE + "?" + urllib.parse.urlencode(parametros)
    solicitud = urllib.request.Request(url, headers={"User-Agent": "vehiculos-gnc"})
    with urllib.request.urlopen(solicitud, timeout=60) as respuesta:
        return json.load(respuesta)


def main():
    fallos = 0
    for nombre, parametros in CONSULTAS.items():
        try:
            filas = consultar(parametros)
        except urllib.error.HTTPError as error:
            fallos += 1
            print(f"## {nombre}: HTTP {error.code} {error.read()[:300]!r}")
            continue
        except (urllib.error.URLError, TimeoutError) as error:
            fallos += 1
            print(f"## {nombre}: sin acceso ({error})")
            continue
        if nombre == "municipios":
            codigos = {}
            for fila in filas:
                codigos.setdefault(fila.get("codigo_municipio_dane"), []).append(fila)
            repetidos = {c: f for c, f in codigos.items() if len(f) > 1}
            largos = sorted({len(c) for c in codigos if c})
            print(f"## municipios: {len(filas)} filas, {len(codigos)} códigos, largos {largos}")
            print("repetidos:", json.dumps(repetidos, ensure_ascii=False))
            principales = sorted(filas, key=lambda f: -int(f["n"]))[:10]
            print("principales:", json.dumps(principales, ensure_ascii=False))
        else:
            print(f"## {nombre}: {json.dumps(filas, ensure_ascii=False)}")
    return 1 if fallos else 0


if __name__ == "__main__":
    sys.exit(main())
