// Lectura y cálculo de los datos, sin tocar la página.
export const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const MESES_LARGOS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto",
  "septiembre", "octubre", "noviembre", "diciembre"];
const BASE_MINIMA = 30; // con menos registros, un porcentaje engaña

export function leerCsv(texto) {
  const filas = [];
  let fila = [], campo = "", comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c !== '"') campo += c;
      else if (texto[i + 1] === '"') { campo += '"'; i++; }
      else comillas = false;
    } else if (c === '"') comillas = true;
    else if (c === ",") { fila.push(campo); campo = ""; }
    else if (c === "\n") { fila.push(campo); filas.push(fila); fila = []; campo = ""; }
    else if (c !== "\r") campo += c;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  const [columnas, ...resto] = filas;
  return resto.map(f => Object.fromEntries(columnas.map((c, i) => [c, f[i]])));
}

// La fuente escribe en mayúsculas y sin tildes. Si aparece un nombre que no
// está aquí, se muestra igual, solo que sin tilde.
const TILDES = Object.fromEntries(("Medellín Apartadó Itagüí Bolívar Magangué Chiquinquirá Saboyá Sotaquirá " +
  "Chinchiná Villamaría Popayán Montería Cereté Montelíbano Sahagún Cajicá Chía Facatativá Fusagasugá " +
  "Gachancipá Sopó Tocancipá Ubaté Zipaquirá Ciénaga Acacías Martín Calarcá Girón Ibagué Lérida Jamundí " +
  "Unión Riofrío Tuluá Atlántico Bogotá Boyacá Caquetá Córdoba Quindío")
  .split(" ").map(p => [p.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase(), p]));

export function nombre(texto) {
  if (texto === "Sin dato") return texto;
  return texto.replace(",", "").split(" ").map((p, i) => {
    if (p === "D.C.") return "D. C.";
    if (i && ["DE", "DEL"].includes(p)) return p.toLowerCase();
    return TILDES[p] ?? p[0] + p.slice(1).toLowerCase();
  }).join(" ");
}

export const suma = filas => filas.reduce((t, f) => t + f.n, 0);

export function agrupar(filas, clave) {
  const grupos = new Map();
  for (const f of filas) grupos.set(clave(f), (grupos.get(clave(f)) ?? 0) + f.n);
  return grupos;
}

export function preparar(hechos, municipios) {
  const lugares = new Map(municipios.map(m => [m.codigo_dane, {
    codigo: m.codigo_dane, municipio: nombre(m.municipio), depto: nombre(m.departamento),
    lat: m.latitud === "" ? null : +m.latitud, lon: m.longitud === "" ? null : +m.longitud,
  }]));
  const filas = hechos.map(h => ({
    anio: h.anio === "" ? null : +h.anio, mes: h.mes === "" ? null : +h.mes,
    lugar: lugares.get(h.codigo_dane), estado: h.estado, n: +h.instalaciones,
  }));
  const ultimo = Math.max(...filas.filter(f => f.anio).map(f => f.anio * 12 + f.mes - 1));
  const aMes = t => ({ anio: Math.floor(t / 12), mes: t % 12 + 1 });
  // El último mes con datos es provisional: las comparaciones cierran en el anterior.
  return { filas, lugares, ultimo: aMes(ultimo), cierre: aMes(ultimo - 1) };
}

/** Periodo que se compara con el mismo del año anterior, o null si no se puede. */
export function periodo(datos, anio) {
  const y = anio ?? datos.cierre.anio;
  const primero = Math.min(...datos.filas.filter(f => f.anio).map(f => f.anio));
  if (y > datos.cierre.anio || y <= primero) return null;
  return { anio: y, hasta: y === datos.cierre.anio ? datos.cierre.mes : 12 };
}

export function variacion(filas, p) {
  if (!p) return null;
  const total = y => suma(filas.filter(f => f.anio === y && f.mes <= p.hasta));
  const actual = total(p.anio), previo = total(p.anio - 1);
  return { actual, previo, cambio: previo >= BASE_MINIMA ? actual / previo - 1 : null };
}
