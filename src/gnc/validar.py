"""Reglas que deben cumplirse antes de publicar."""
import re

COLUMNAS = {
    "instalaciones": ["anio", "mes", "codigo_dane", "estado", "instalaciones"],
    "municipios": ["codigo_dane", "municipio", "departamento", "latitud", "longitud"],
}
CAIDA_MAXIMA = 0.05

# Carro ABC123, moto ABC12D o ABC12, remolque R12345 y similares.
_PLACA = re.compile(r"[A-Z]{3}[ -]?[0-9]{2,3}[A-Z]?|[A-Z][0-9]{5}|[A-Z]{2}[0-9]{4}")
_VIN = re.compile(r"(?=.*[0-9])(?=.*[A-Z])[A-Z0-9]{17}")


class ErrorValidacion(Exception):
    """Los datos no se pueden publicar."""


def parece_identificador(valor):
    texto = str(valor).strip().upper()
    return bool(_PLACA.fullmatch(texto) or _VIN.fullmatch(texto))


def privacidad(tablas):
    """RP-3: solo las columnas esperadas y ningún valor con forma de placa o VIN."""
    for nombre, filas in tablas.items():
        for fila in filas:
            if list(fila) != COLUMNAS[nombre]:
                raise ErrorValidacion(f"RP-3: columnas inesperadas en {nombre}: {list(fila)}")
            # El valor no se imprime: el registro de la ejecución es público.
            for columna, valor in fila.items():
                if parece_identificador(valor):
                    raise ErrorValidacion(
                        f"RP-3: {nombre}.{columna} contiene un valor con forma de placa o VIN"
                    )


def total(filas, esperado):
    """RC-1: la suma coincide con el total de la fuente."""
    if esperado <= 0:
        raise ErrorValidacion("RC-1: la fuente no tiene registros")
    suma = sum(fila["instalaciones"] for fila in filas)
    if suma != esperado:
        raise ErrorValidacion(f"RC-1: la tabla suma {suma} y la fuente tiene {esperado}")


def caida(actual, anterior):
    """RC-4: el total no cae más de 5 % frente a la publicación anterior."""
    if anterior and actual < anterior * (1 - CAIDA_MAXIMA):
        raise ErrorValidacion(f"RC-4: el total cayó de {anterior} a {actual}")


def referencias(instalaciones, municipios):
    """Todo código de la tabla de hechos existe en la dimensión."""
    faltan = {f["codigo_dane"] for f in instalaciones} - {m["codigo_dane"] for m in municipios}
    if faltan:
        raise ErrorValidacion(f"Códigos DANE sin municipio: {sorted(faltan)}")
