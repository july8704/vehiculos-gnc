"""Extrae, valida y publica los datos en data/.

Uso: PYTHONPATH=src python -m gnc.actualizar [--aceptar-caida]
"""
import argparse
import csv
import json
import os
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

from . import api, transformar, validar

DATOS = Path(__file__).resolve().parents[2] / "data"
FECHA = "fecha_actualizacion"


def extraer(pedir=api.pedir):
    """Lee la fuente. Si cambia a mitad de la lectura, repite una vez."""
    for _ in range(2):
        antes = api.control(pedir)
        hechos = api.consultar(api.INSTALACIONES, pedir)
        territorio = api.consultar(api.MUNICIPIOS, pedir)
        if api.control(pedir) == antes:
            return antes, hechos, territorio
    raise api.ErrorFuente("La fuente cambió durante la extracción en dos intentos seguidos")


def construir(pedir=api.pedir):
    control, hechos, territorio = extraer(pedir)
    instalaciones = transformar.instalaciones(hechos)
    municipios, excepciones = transformar.municipios(territorio)
    metadatos = {
        "fuente": "https://www.datos.gov.co/d/5ue6-jtmx",
        **control,
        "registros_sin_fecha": sum(f["instalaciones"] for f in instalaciones if f["anio"] == ""),
        "registros_sin_municipio": sum(
            f["instalaciones"] for f in instalaciones if f["codigo_dane"] == transformar.SIN_CODIGO
        ),
        "codigos_dane_con_varias_versiones": excepciones,
    }
    return {"instalaciones": instalaciones, "municipios": municipios}, metadatos


def leer_metadatos(carpeta):
    ruta = carpeta / "metadatos.json"
    return json.loads(ruta.read_text(encoding="utf-8")) if ruta.exists() else {}


def _escribir(carpeta, tablas, metadatos):
    for nombre, filas in tablas.items():
        with open(carpeta / f"{nombre}.csv", "w", encoding="utf-8", newline="") as archivo:
            escritor = csv.DictWriter(archivo, validar.COLUMNAS[nombre], lineterminator="\n")
            escritor.writeheader()
            escritor.writerows(filas)
    texto = json.dumps(metadatos, ensure_ascii=False, indent=2) + "\n"
    (carpeta / "metadatos.json").write_text(texto, encoding="utf-8")


def _iguales(una, otra):
    return una.exists() and otra.exists() and una.read_bytes() == otra.read_bytes()


def publicar(tablas, metadatos, carpeta=DATOS, ahora=None):
    """Reemplaza los archivos solo si hubo cambios. Devuelve si los hubo."""
    ahora = ahora or datetime.now(timezone.utc)
    previos = leer_metadatos(carpeta)
    previos.pop(FECHA, None)
    carpeta.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=carpeta.parent) as temporal:
        temporal = Path(temporal)
        _escribir(temporal, tablas, {FECHA: ahora.isoformat(timespec="seconds"), **metadatos})
        mismas_tablas = all(_iguales(temporal / f"{n}.csv", carpeta / f"{n}.csv") for n in tablas)
        if mismas_tablas and previos == metadatos:
            return False
        for archivo in temporal.iterdir():
            os.replace(archivo, carpeta / archivo.name)
    return True


def ejecutar(pedir=api.pedir, carpeta=DATOS, aceptar_caida=False):
    tablas, metadatos = construir(pedir)
    validar.privacidad(tablas)
    validar.total(tablas["instalaciones"], metadatos["total"])
    validar.referencias(tablas["instalaciones"], tablas["municipios"])
    if not aceptar_caida:
        validar.caida(metadatos["total"], leer_metadatos(carpeta).get("total"))
    return publicar(tablas, metadatos, carpeta), metadatos


def main():
    opciones = argparse.ArgumentParser(description=__doc__)
    opciones.add_argument(
        "--aceptar-caida",
        action="store_true",
        help="publica aunque el total haya caído más de 5 %% (tras revisarlo)",
    )
    argumentos = opciones.parse_args()
    try:
        cambio, metadatos = ejecutar(aceptar_caida=argumentos.aceptar_caida)
    except (api.ErrorFuente, validar.ErrorValidacion) as error:
        print(f"No se publicó nada. {error}", file=sys.stderr)
        return 1
    print("Datos actualizados." if cambio else "Sin cambios en la fuente.")
    print(json.dumps(metadatos, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
