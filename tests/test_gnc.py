"""Pruebas con respuestas inventadas: ninguna placa ni VIN es real."""
import csv
import io
import json
import urllib.error

import pytest

from gnc import actualizar, api, transformar, validar


def hecho(anio="2025", mes="3", codigo="05001", estado="ACTIVO", n="10"):
    return {
        "anio_instalacion": anio,
        "mes_instalacion": mes,
        "codigo_municipio_dane": codigo,
        "estado": estado,
        "instalaciones": n,
    }


def lugar(codigo="05001", municipio="MEDELLIN", departamento="ANTIOQUIA", n="10"):
    return {
        "codigo_municipio_dane": codigo,
        "municipio_instalacion": municipio,
        "departamento_instalacion": departamento,
        "latitud_municipio": "6.24663",
        "longitud_municipio": "-75.581",
        "registros": n,
    }


class Fuente:
    """Imita la API. `totales` son las respuestas sucesivas del control."""

    def __init__(self, hechos, lugares, totales=None):
        self.hechos, self.lugares = hechos, lugares
        self.totales = totales or [sum(int(h["instalaciones"]) for h in hechos)]
        self.consultas = []

    def __call__(self, parametros):
        self.consultas.append(parametros)
        seleccion = parametros["$select"]
        if "AS total" in seleccion:
            total = self.totales.pop(0) if len(self.totales) > 1 else self.totales[0]
            return [
                {
                    "total": str(total),
                    "placas_distintas": str(total),
                    "ultima_instalacion": "2025-03-31T00:00:00.000",
                }
            ]
        filas = self.hechos if "AS instalaciones" in seleccion else self.lugares
        inicio = parametros["$offset"]
        return filas[inicio : inicio + parametros["$limit"]]


@pytest.fixture
def fuente():
    return Fuente([hecho(), hecho(estado="INACTIVO", n="2")], [lugar(n="12")])


def contenido(carpeta):
    return {r.name: r.read_bytes() for r in carpeta.iterdir()}


# --- Transformación


def test_conserva_cero_inicial_y_agrupa_sin_dato():
    filas = transformar.instalaciones(
        [hecho(), hecho(codigo="0", n="1"), hecho(codigo=None, n="3"), hecho(anio=None, n="4")]
    )
    assert "05001" in {f["codigo_dane"] for f in filas}
    assert [f["instalaciones"] for f in filas if f["codigo_dane"] == "00000"] == [4]
    assert (filas[-1]["anio"], filas[-1]["mes"], filas[-1]["instalaciones"]) == ("", "", 4)


def test_municipio_repetido_usa_la_version_con_mas_registros():
    tabla, excepciones = transformar.municipios([lugar(n="3"), lugar(municipio="MEDELLÍN", n="9")])
    assert tabla[0]["municipio"] == "MEDELLÍN"
    assert excepciones == ["05001"]


def test_sin_definir_pasa_a_sin_dato():
    tabla, _ = transformar.municipios([lugar("0", "SIN DEFINIR", "SIN DEFINIR")])
    assert (tabla[0]["codigo_dane"], tabla[0]["departamento"]) == ("00000", "Sin dato")


# --- Privacidad


def test_las_consultas_no_piden_identificadores(fuente, tmp_path):
    actualizar.ejecutar(fuente, tmp_path / "data")
    for consulta in fuente.consultas:
        texto = json.dumps(consulta).lower().replace("count(distinct placa) as placas_distintas", "")
        assert not any(campo in texto for campo in ("placa", "vin", "idrom"))


def test_falla_con_una_columna_placa():
    filas = transformar.instalaciones([hecho()])
    filas[0]["placa"] = "XXX000"
    with pytest.raises(validar.ErrorValidacion, match="RP-3"):
        validar.privacidad({"instalaciones": filas})


@pytest.mark.parametrize("valor", ["XXX000", "xxx-000", "XXX00X", "X00000", "XXXXXXXXXXX000000"])
def test_falla_con_un_valor_con_forma_de_identificador(valor):
    filas = transformar.instalaciones([hecho(estado=valor)])
    with pytest.raises(validar.ErrorValidacion) as error:
        validar.privacidad({"instalaciones": filas})
    assert valor not in str(error.value)


@pytest.mark.parametrize("valor", ["ACTIVO", "05001", "BOGOTA, D.C.", "-74.107", 2025, "BARRANCABERMEJAAAA"])
def test_acepta_valores_normales(valor):
    assert not validar.parece_identificador(valor)


# --- Publicación


def test_publica_tablas_y_metadatos(fuente, tmp_path):
    cambio, _ = actualizar.ejecutar(fuente, tmp_path / "data")
    assert cambio
    with open(tmp_path / "data" / "instalaciones.csv", encoding="utf-8") as archivo:
        filas = list(csv.DictReader(archivo))
    assert sum(int(f["instalaciones"]) for f in filas) == 12
    metadatos = actualizar.leer_metadatos(tmp_path / "data")
    assert metadatos["total"] == 12
    assert metadatos["ultima_instalacion"] == "2025-03-31"
    assert [r.name for r in tmp_path.iterdir()] == ["data"]


def test_sin_cambios_no_reescribe(fuente, tmp_path):
    actualizar.ejecutar(fuente, tmp_path / "data")
    antes = contenido(tmp_path / "data")
    cambio, _ = actualizar.ejecutar(fuente, tmp_path / "data")
    assert not cambio
    assert contenido(tmp_path / "data") == antes


@pytest.mark.parametrize(
    "mala",
    [
        Fuente([], [], [0]),
        Fuente([hecho(n="11")], [lugar()]),
        Fuente([hecho(n="12")], [lugar()], [500]),
        Fuente([hecho(n="12")], [lugar("11001")]),
        Fuente([hecho(n="12")], [lugar()], [12, 13, 14, 15]),
    ],
    ids=["vacía", "cae más de 5 %", "no suma el total", "código sin municipio", "cambia siempre"],
)
def test_si_algo_falla_quedan_los_datos_previos(fuente, tmp_path, mala):
    actualizar.ejecutar(fuente, tmp_path / "data")
    antes = contenido(tmp_path / "data")
    with pytest.raises((api.ErrorFuente, validar.ErrorValidacion)):
        actualizar.ejecutar(mala, tmp_path / "data")
    assert contenido(tmp_path / "data") == antes


def test_caida_aceptada_a_mano(fuente, tmp_path):
    actualizar.ejecutar(fuente, tmp_path / "data")
    menor = Fuente([hecho(n="5")], [lugar()])
    assert actualizar.ejecutar(menor, tmp_path / "data", aceptar_caida=True)[0]


def test_repite_si_la_fuente_cambia_una_vez(tmp_path):
    fuente = Fuente([hecho(n="12")], [lugar()], [11, 12])
    assert actualizar.ejecutar(fuente, tmp_path / "data")[1]["total"] == 12


# --- API


def test_pagina_hasta_el_final(monkeypatch):
    monkeypatch.setattr(api, "TAMANO_PAGINA", 2)
    fuente = Fuente([hecho(mes=str(m)) for m in range(1, 6)], [])
    assert len(api.consultar(api.INSTALACIONES, fuente)) == 5


def _http(codigo):
    return urllib.error.HTTPError("https://ejemplo.invalid", codigo, "error", {}, io.BytesIO())


def _abrir(*respuestas):
    pendientes = list(respuestas)

    def abrir(solicitud, timeout):
        respuesta = pendientes.pop(0)
        if isinstance(respuesta, Exception):
            raise respuesta
        return io.BytesIO(respuesta)

    return abrir


def test_reintenta_fallos_temporales():
    esperas = []
    abrir = _abrir(_http(503), TimeoutError(), b"<html>", b'[{"n": "1"}]')
    assert api.pedir({}, abrir, esperas.append) == [{"n": "1"}]
    assert esperas == [5, 20, 60]


def test_se_rinde_tras_los_reintentos():
    with pytest.raises(api.ErrorFuente, match="varios intentos"):
        api.pedir({}, _abrir(*[_http(500)] * 4), lambda s: None)


def test_no_reintenta_una_consulta_invalida():
    with pytest.raises(api.ErrorFuente, match="HTTP 400"):
        api.pedir({}, _abrir(_http(400)), lambda s: pytest.fail("no debía esperar"))


def test_respuesta_de_error_en_json():
    with pytest.raises(api.ErrorFuente):
        api.pedir({}, _abrir(b'{"error": true}'), lambda s: None)
