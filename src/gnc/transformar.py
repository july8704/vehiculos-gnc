"""Convierte las respuestas de la API en las tablas que se publican."""
import re
from collections import Counter, defaultdict

SIN_CODIGO = "00000"
SIN_DATO = "Sin dato"


def _entero(valor, minimo, maximo):
    try:
        numero = int(str(valor).strip())
    except ValueError:
        return None
    return numero if minimo <= numero <= maximo else None


def codigo_dane(valor):
    """Código de 5 dígitos, o 00000 si falta o no es válido."""
    texto = str(valor or "").strip()
    return texto if re.fullmatch(r"[0-9]{5}", texto) else SIN_CODIGO


def _texto(valor):
    texto = " ".join(str(valor or "").split())
    return SIN_DATO if texto.upper() in ("", "SIN DEFINIR") else texto


def instalaciones(filas):
    conteo = Counter()
    for fila in filas:
        anio = _entero(fila.get("anio_instalacion"), 1980, 2100)
        mes = _entero(fila.get("mes_instalacion"), 1, 12)
        if anio is None or mes is None:
            anio = mes = None
        clave = (anio, mes, codigo_dane(fila.get("codigo_municipio_dane")), _texto(fila.get("estado")))
        conteo[clave] += int(fila["instalaciones"])
    # Los registros sin fecha (None) van al final.
    orden = sorted(conteo, key=lambda c: (c[0] is None, c[0] or 0, c[1] or 0, c[2], c[3]))
    return [
        {
            "anio": "" if anio is None else anio,
            "mes": "" if mes is None else mes,
            "codigo_dane": codigo,
            "estado": estado,
            "instalaciones": conteo[anio, mes, codigo, estado],
        }
        for anio, mes, codigo, estado in orden
    ]


def municipios(filas):
    """Devuelve la tabla de municipios y los códigos con más de una versión."""
    versiones = defaultdict(list)
    for fila in filas:
        versiones[codigo_dane(fila.get("codigo_municipio_dane"))].append(fila)

    tabla, excepciones = [], []
    for codigo in sorted(versiones):
        if codigo == SIN_CODIGO:
            tabla.append(
                {
                    "codigo_dane": SIN_CODIGO,
                    "municipio": SIN_DATO,
                    "departamento": SIN_DATO,
                    "latitud": "",
                    "longitud": "",
                }
            )
            continue
        if len(versiones[codigo]) > 1:
            excepciones.append(codigo)
        fila = max(versiones[codigo], key=lambda f: int(f["registros"]))
        tabla.append(
            {
                "codigo_dane": codigo,
                "municipio": _texto(fila.get("municipio_instalacion")),
                "departamento": _texto(fila.get("departamento_instalacion")),
                "latitud": fila.get("latitud_municipio") or "",
                "longitud": fila.get("longitud_municipio") or "",
            }
        )
    return tabla, excepciones
