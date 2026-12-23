"""Consultas a la API de datos.gov.co.

Solo se piden agregados. La placa se usa únicamente dentro de un conteo de
valores distintos, así que ningún identificador de vehículo sale del portal.
"""
import json
import time
import urllib.error
import urllib.parse
import urllib.request

BASE = "https://www.datos.gov.co/resource/5ue6-jtmx.json"
TAMANO_PAGINA = 5000
ESPERAS = (5, 20, 60)  # segundos antes de cada reintento

_DIMENSIONES = "anio_instalacion, mes_instalacion, codigo_municipio_dane, estado"
_TERRITORIO = (
    "codigo_municipio_dane, municipio_instalacion, departamento_instalacion, "
    "latitud_municipio, longitud_municipio"
)

INSTALACIONES = {
    "$select": f"{_DIMENSIONES}, count(*) AS instalaciones",
    "$group": _DIMENSIONES,
    "$order": _DIMENSIONES,
}
MUNICIPIOS = {
    "$select": f"{_TERRITORIO}, count(*) AS registros",
    "$group": _TERRITORIO,
    "$order": _TERRITORIO,
}
CONTROL = {
    "$select": "count(*) AS total, count(distinct placa) AS placas_distintas, "
    "max(fecha_instalacion) AS ultima_instalacion"
}


class ErrorFuente(Exception):
    """La fuente no respondió como se esperaba."""


def pedir(parametros, abrir=urllib.request.urlopen, dormir=time.sleep):
    """Hace una petición y reintenta ante fallos temporales."""
    url = BASE + "?" + urllib.parse.urlencode(parametros)
    solicitud = urllib.request.Request(url, headers={"User-Agent": "vehiculos-gnc"})
    for espera in (*ESPERAS, None):
        try:
            with abrir(solicitud, timeout=60) as respuesta:
                filas = json.load(respuesta)
        except urllib.error.HTTPError as error:
            # Un 4xx es un error de la consulta (p. ej. columna renombrada):
            # repetirla no ayuda, salvo por límite de peticiones o de tiempo.
            if error.code < 500 and error.code not in (408, 429):
                raise ErrorFuente(f"HTTP {error.code} al consultar la fuente") from error
            fallo = error
        except (OSError, ValueError) as error:
            fallo = error
        else:
            if not isinstance(filas, list):
                raise ErrorFuente("La respuesta no es una lista de filas")
            return filas
        if espera is not None:
            dormir(espera)
    raise ErrorFuente(f"La fuente no respondió tras varios intentos: {fallo}") from fallo


def consultar(parametros, pedir=pedir):
    """Trae todas las páginas de una consulta agrupada."""
    filas = []
    while True:
        pagina = pedir({**parametros, "$limit": TAMANO_PAGINA, "$offset": len(filas)})
        filas.extend(pagina)
        if len(pagina) < TAMANO_PAGINA:
            return filas


def control(pedir=pedir):
    filas = pedir(CONTROL)
    try:
        fila = filas[0]
        return {
            "total": int(fila["total"]),
            "placas_distintas": int(fila["placas_distintas"]),
            "ultima_instalacion": fila["ultima_instalacion"][:10],
        }
    except (IndexError, KeyError, ValueError) as error:
        raise ErrorFuente("La consulta de control llegó incompleta") from error
