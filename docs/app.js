import { MESES, MESES_LARGOS, agrupar, leerCsv, periodo, preparar, suma, variacion } from "./calculos.js";

const $ = id => document.getElementById(id);
const num = n => n.toLocaleString("es-CO", { useGrouping: "always" });
const pct = (x, d = 1) => (x * 100).toLocaleString("es-CO", { minimumFractionDigits: d, maximumFractionDigits: d }) + "\u00a0%";
const signo = c => c === null ? "n. c." : (Math.abs(c) < 0.0005 ? "" : c > 0 ? "+" : "−") + pct(Math.abs(c));
const parte = x => x > 0 && x < 0.0005 ? "<\u00a00,1\u00a0%" : pct(x);
const capital = t => t[0].toUpperCase() + t.slice(1).toLowerCase();
const plural = (n, uno, varios) => `${num(n)} ${n === 1 ? uno : varios}`;

function el(tipo, atributos = {}, ...hijos) {
  const nodo = document.createElement(tipo);
  for (const [k, v] of Object.entries(atributos)) k in nodo ? (nodo[k] = v) : nodo.setAttribute(k, v);
  nodo.append(...hijos);
  return nodo;
}
function svg(tipo, atributos = {}, texto) {
  const nodo = document.createElementNS("http://www.w3.org/2000/svg", tipo);
  for (const [k, v] of Object.entries(atributos)) nodo.setAttribute(k, v);
  if (texto !== undefined) nodo.textContent = texto;
  return nodo;
}

const globo = $("globo");
function mostrarGlobo(x, y, valor, detalle) {
  globo.replaceChildren(el("strong", {}, valor), detalle);
  globo.hidden = false;
  const { width, height } = globo.getBoundingClientRect();
  globo.style.left = Math.max(8, Math.min(x - width / 2, innerWidth - width - 8)) + "px";
  globo.style.top = (y - height - 14 < 8 ? y + 18 : y - height - 14) + "px";
}
const ocultarGlobo = () => { globo.hidden = true; };
addEventListener("scroll", ocultarGlobo, { passive: true });

let datos, contorno, verTodos = false;
const filtro = () => ({
  anio: $("f-anio").value ? +$("f-anio").value : null,
  depto: $("f-depto").value || null,
  estado: $("f-estado").value || null,
});

function textoPeriodo(p) {
  const meses = p.hasta === 12 ? "" : p.hasta === 1 ? "enero de " : `enero a ${MESES_LARGOS[p.hasta - 1]} de `;
  return { actual: meses + p.anio, previo: p.hasta === 12 ? `${p.anio - 1}` : `los mismos meses de ${p.anio - 1}` };
}

function pintar() {
  ocultarGlobo();
  const f = filtro();
  const porEstado = datos.filas.filter(r => !f.estado || r.estado === f.estado);
  const porDepto = porEstado.filter(r => !f.depto || r.lugar.depto === f.depto);
  const delAnio = r => !f.anio || r.anio === f.anio;
  const p = periodo(datos, f.anio);

  pintarResumen(f, porDepto, porDepto.filter(delAnio), p);
  pintarMeses(f, porDepto);
  pintarDeptos(f, porEstado, porEstado.filter(delAnio), p);
  pintarMapa(f, porEstado.filter(delAnio));
  pintarMunicipios(f, porDepto, porDepto.filter(delAnio), p);
  pintarEstados(f, datos.filas.filter(r => !f.depto || r.lugar.depto === f.depto));
}

function pintarResumen(f, filas, seleccion, p) {
  const v = variacion(filas, p);
  const donde = f.depto ? ` en ${f.depto}` : "";
  const cuales = f.estado ? ` con estado ${capital(f.estado)}` : "";
  const titular = $("titular");
  if (v?.cambio != null) {
    const t = textoPeriodo(p);
    const cambio = Math.abs(v.cambio) < 0.0005 ? "igual que"
      : `${pct(Math.abs(v.cambio))} ${v.cambio > 0 ? "más" : "menos"} que`;
    titular.replaceChildren(`${capital(plural(v.actual, "instalación", "instalaciones"))}${cuales}${donde} ${p.hasta > 1 && p.hasta < 12 ? "de" : "en"} ${t.actual}: `,
      el("em", {}, cambio), ` en ${t.previo}.`);
  } else {
    titular.replaceChildren(`${plural(suma(seleccion), "instalación", "instalaciones")}${cuales}${donde}${f.anio ? ` en ${f.anio}` : " desde 2022"}.`);
  }
  const municipios = new Set(seleccion.filter(r => r.n && r.lugar.codigo !== "00000").map(r => r.lugar.codigo)).size;
  const { anio: ua, mes: um } = datos.ultimo;
  const incluye = !f.anio || f.anio === ua;
  const pieV = !p ? (f.anio && f.anio > datos.cierre.anio ? "Aún no hay un mes cerrado" : "No hay año anterior en la fuente")
    : v.cambio === null ? "Menos de 30 registros en el año anterior"
    : `${capital(textoPeriodo(p).actual)} frente a ${textoPeriodo(p).previo}`;
  const cifra = (valor, titulo, pie) => el("div", {}, el("dt", {}, titulo), el("dd", { className: "valor" }, valor), el("dd", { className: "pie" }, pie));
  $("cifras").replaceChildren(
    cifra(num(suma(seleccion)), "Instalaciones", incluye ? `Hasta ${MESES_LARGOS[um - 1]} de ${ua}, que es provisional` : `Todo ${f.anio}`),
    cifra(v ? signo(v.cambio) : "n. c.", "Variación anual", pieV),
    cifra(num(municipios), "Municipios", "Con al menos una instalación"));
}

function pintarMeses(f, filas) {
  const primero = Math.min(...datos.filas.filter(r => r.anio).map(r => r.anio)) * 12;
  const fin = datos.ultimo.anio * 12 + datos.ultimo.mes - 1;
  const totales = agrupar(filas.filter(r => r.anio), r => r.anio * 12 + r.mes - 1);
  const serie = Array.from({ length: fin - primero + 1 }, (_, i) => {
    const t = primero + i;
    return { anio: Math.floor(t / 12), mes: t % 12, n: totales.get(t) ?? 0 };
  });
  $("nota-mes").textContent = `Instalaciones por mes${f.depto ? ` en ${f.depto}` : ""}. ` +
    (f.anio ? `En rojo, ${f.anio}. ` : "") + "El punto hueco es el último mes, provisional.";

  const caja = $("g-mes"), W = Math.max(280, caja.clientWidth), H = W < 600 ? 250 : 320;
  const m = { a: 28, d: 14, b: 28, i: 46 };
  const maximo = Math.max(...serie.map(s => s.n), 1);
  const bruto = maximo / 4, base = 10 ** Math.floor(Math.log10(bruto));
  const paso = Math.max(1, [1, 2, 2.5, 5, 10].map(k => k * base).find(k => k >= bruto && Number.isInteger(k)) ?? 1);
  const tope = Math.ceil(maximo / paso) * paso;
  const x = i => m.i + i * (W - m.i - m.d) / (serie.length - 1);
  const y = n => H - m.b - n / tope * (H - m.a - m.b);
  const g = svg("svg", { viewBox: `0 0 ${W} ${H}`, height: H, tabindex: 0, role: "img",
    "aria-label": `Línea de instalaciones por mes. Usa las flechas para recorrerla; los valores están en la tabla de meses.` });
  for (let n = 0; n <= tope; n += paso) {
    g.append(svg("line", { x1: m.i, x2: W - m.d, y1: y(n), y2: y(n), stroke: n ? "#e6e9ed" : "#16233a" }),
      svg("text", { x: m.i - 8, y: y(n) + 4, "text-anchor": "end" }, num(n)));
  }
  serie.forEach((s, i) => {
    if (s.mes === 0) g.append(svg("line", { x1: x(i), x2: x(i), y1: y(0), y2: y(0) + 5, stroke: "#16233a" }),
      svg("text", { x: x(i) + 3, y: H - 8, class: f.anio === s.anio ? "fuerte" : "" }, s.anio));
  });
  const trazo = (desde, hasta, color, extra = {}) => {
    if (hasta <= desde) return;
    const d = serie.slice(desde, hasta + 1).map((s, i) => `${i ? "L" : "M"}${x(desde + i).toFixed(1)} ${y(s.n).toFixed(1)}`).join("");
    g.append(svg("path", { d, fill: "none", stroke: color, "stroke-width": 2, "stroke-linejoin": "round", ...extra }));
  };
  const u = serie.length - 1, tono = f.anio ? "#9fb0c2" : "#2f5d8a";
  trazo(0, u - 1, tono);
  trazo(u - 1, u, f.anio === serie[u].anio ? "#a8322b" : tono, { "stroke-dasharray": "3 4" });
  let colorFin = tono;
  if (f.anio) {
    const desde = serie.findIndex(s => s.anio === f.anio);
    const hasta = serie.findLastIndex(s => s.anio === f.anio);
    trazo(desde, Math.min(hasta, u - 1), "#a8322b");
    if (hasta === u) colorFin = "#a8322b";
  }
  g.append(svg("circle", { cx: x(u), cy: y(serie[u].n), r: 4.5, fill: "#fff", stroke: colorFin, "stroke-width": 2 }));
  // Una sola etiqueta directa: el máximo de lo que está resaltado.
  const candidatos = serie.map((s, i) => i).filter(i => !f.anio || serie[i].anio === f.anio);
  const pico = candidatos.reduce((a, b) => serie[b].n > serie[a].n ? b : a);
  if (serie[pico].n) {
    const px = x(pico);
    g.append(svg("circle", { cx: px, cy: y(serie[pico].n), r: 4.5, fill: f.anio ? "#a8322b" : "#2f5d8a", stroke: "#fff", "stroke-width": 2 }),
      svg("text", { x: px, y: y(serie[pico].n) - 11, class: "fuerte halo",
        "text-anchor": px > W - 90 ? "end" : px < m.i + 60 ? "start" : "middle" },
        `${num(serie[pico].n)} en ${MESES[serie[pico].mes]} ${serie[pico].anio}`));
  }
  const guia = svg("line", { y1: m.a, y2: y(0), stroke: "#16233a", visibility: "hidden" });
  const punto = svg("circle", { r: 5, fill: "#16233a", stroke: "#fff", "stroke-width": 2, visibility: "hidden" });
  g.append(guia, punto);
  let actual = u;
  const marcar = i => {
    actual = Math.max(0, Math.min(u, i));
    const s = serie[actual], r = g.getBoundingClientRect();
    for (const [k, v] of [["x1", x(actual)], ["x2", x(actual)], ["visibility", "visible"]]) guia.setAttribute(k, v);
    for (const [k, v] of [["cx", x(actual)], ["cy", y(s.n)], ["visibility", "visible"]]) punto.setAttribute(k, v);
    mostrarGlobo(r.left + x(actual) * r.width / W, r.top + y(s.n) * r.height / H, num(s.n),
      `${capital(MESES_LARGOS[s.mes])} de ${s.anio}${actual === u ? " (provisional)" : ""}`);
  };
  const quitar = () => { guia.setAttribute("visibility", "hidden"); punto.setAttribute("visibility", "hidden"); ocultarGlobo(); };
  const mover = e => {
    const r = g.getBoundingClientRect();
    marcar(Math.round(((e.clientX - r.left) * W / r.width - m.i) / (W - m.i - m.d) * u));
  };
  g.addEventListener("pointermove", mover);
  g.addEventListener("pointerdown", mover);
  g.addEventListener("pointerleave", quitar);
  g.addEventListener("focus", () => { if (g.matches(":focus-visible")) marcar(actual); });
  g.addEventListener("blur", quitar);
  g.addEventListener("keydown", e => {
    const cambio = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (cambio) { e.preventDefault(); marcar(actual + cambio); }
  });
  caja.replaceChildren(g);

  const anios = [...new Set(serie.map(s => s.anio))];
  const celda = (a, k) => { const s = serie.find(s => s.anio === a && s.mes === k); return s ? num(s.n) : "–"; };
  $("t-mes").replaceChildren(el("table", {},
    el("thead", {}, el("tr", {}, ...["Año", ...MESES, "Total"].map(t => el("th", { scope: "col" }, t)))),
    el("tbody", {}, ...anios.map(a => el("tr", {}, el("th", { scope: "row" }, `${a}`),
      ...MESES.map((_, k) => el("td", {}, celda(a, k))),
      el("td", {}, num(suma(serie.filter(s => s.anio === a)))))))));
}

function notaVariacion(p) {
  return p ? ` Variación: ${textoPeriodo(p).actual} frente a ${textoPeriodo(p).previo}. «n. c.»: no comparable, menos de 30 registros en el año anterior.`
    : " Sin variación: no hay un periodo anterior comparable.";
}

function porClave(filas, clave) {
  const mapa = new Map();
  for (const r of filas) { const k = clave(r); if (!mapa.has(k)) mapa.set(k, []); mapa.get(k).push(r); }
  return mapa;
}

function pintarDeptos(f, filas, seleccion, p) {
  const total = agrupar(seleccion, r => r.lugar.depto);
  const historia = porClave(filas, r => r.lugar.depto);
  const orden = [...total].sort((a, b) => b[1] - a[1]);
  const maximo = orden[0]?.[1] ?? 1;
  $("nota-depto").textContent = `Instalaciones ${f.anio ? `en ${f.anio}` : "desde 2022"}. Toca uno para filtrar toda la página.` + notaVariacion(p);
  const lista = orden.map(([depto, n]) => {
    const barra = el("span", { className: "barra" });
    barra.style.width = n / maximo * 100 + "%";
    return el("button", { type: "button", className: "fila", "aria-pressed": f.depto === depto,
      onclick: () => {
        $("f-depto").value = f.depto === depto ? "" : depto;
        verTodos = false;
        pintar();
        [...$("g-depto").querySelectorAll(".fila")].find(b => b.dataset.depto === depto)?.focus({ preventScroll: true });
      } },
      el("span", {}, depto), el("b", {}, num(n)), el("i", {}, p ? signo(variacion(historia.get(depto), p).cambio) : "–"), barra);
  });
  lista.forEach((b, i) => { b.dataset.depto = orden[i][0]; });
  $("g-depto").replaceChildren(el("div", { className: "cabeza" }, el("span", {}, "Departamento"), el("span", {}, "Total"), el("span", {}, "Variación")), ...lista);
}

function pintarMapa(f, filas) {
  const totales = agrupar(filas, r => r.lugar.codigo);
  const puntos = [...totales].map(([c, n]) => ({ ...datos.lugares.get(c), n })).filter(q => q.lat !== null && q.n)
    .sort((a, b) => b.n - a.n);
  const visibles = f.depto ? puntos.filter(q => q.depto === f.depto) : puntos;
  $("nota-mapa").textContent = `Un círculo por municipio; el área es el número de instalaciones${f.anio ? ` en ${f.anio}` : ""}.` +
    (f.depto ? ` Vista de ${f.depto}.` : "");
  const caja = $("g-mapa"), W = Math.max(280, caja.clientWidth);
  let lon = contorno.map(c => c[0]), lat = contorno.map(c => c[1]);
  if (f.depto && visibles.length) { lon = visibles.map(q => q.lon); lat = visibles.map(q => q.lat); }
  const centro = [(Math.min(...lon) + Math.max(...lon)) / 2, (Math.min(...lat) + Math.max(...lat)) / 2];
  const minimo = f.depto ? 1.6 : 0;
  const ancho = Math.max(Math.max(...lon) - Math.min(...lon), minimo) * (f.depto ? 1.45 : 1.02);
  const alto = Math.max(Math.max(...lat) - Math.min(...lat), minimo) * (f.depto ? 1.35 : 1.02);
  const H = Math.min(W * 1.3, 620), k = Math.min(W / ancho, H / alto);
  const X = v => W / 2 + (v - centro[0]) * k, Y = v => H / 2 - (v - centro[1]) * k;
  const g = svg("svg", { viewBox: `0 0 ${W} ${H}`, height: H, role: "img",
    "aria-label": "Mapa de instalaciones por municipio. Los valores están en la tabla de municipios." });
  g.append(svg("path", { d: contorno.map((c, i) => `${i ? "L" : "M"}${X(c[0]).toFixed(1)} ${Y(c[1]).toFixed(1)}`).join("") + "Z",
    fill: "#f5f6f8", stroke: "#aab3bf", "stroke-width": 1 }));
  const maximo = visibles[0]?.n ?? 1, radio = n => Math.max(3, Math.sqrt(n / maximo) * W * 0.085);
  for (const q of visibles) {
    q.x = X(q.lon); q.y = Y(q.lat); q.r = radio(q.n);
    q.nodo = svg("circle", { cx: q.x, cy: q.y, r: q.r, fill: "#2f5d8a", "fill-opacity": .72, stroke: "#fff", "stroke-width": 1.5 });
    g.append(q.nodo);
  }
  // Etiquetas de los mayores, solo si no chocan con otra.
  const cajas = [];
  for (const q of visibles.slice(0, 12)) {
    if (cajas.length === (f.depto ? 6 : 5)) break;
    const largo = q.municipio.length * 7.2, izquierda = q.x + q.r + 5 + largo > W - 4;
    const c = { x: izquierda ? q.x - q.r - 5 - largo : q.x + q.r + 5, y: q.y - 9, w: largo, h: 18 };
    if (c.x < 2 || cajas.some(o => c.x < o.x + o.w && o.x < c.x + c.w && c.y < o.y + o.h && o.y < c.y + c.h)) continue;
    cajas.push(c);
    g.append(svg("text", { x: izquierda ? q.x - q.r - 5 : q.x + q.r + 5, y: q.y + 4, class: "fuerte halo", "text-anchor": izquierda ? "end" : "start" }, q.municipio));
  }
  let marcado = null;
  const soltar = () => { marcado?.nodo.setAttribute("fill", "#2f5d8a"); marcado = null; ocultarGlobo(); };
  const mover = e => {
    const r = g.getBoundingClientRect(), px = (e.clientX - r.left) * W / r.width, py = (e.clientY - r.top) * H / r.height;
    let mejor = null, cerca = Infinity;
    for (const q of visibles) {
      const d = Math.hypot(q.x - px, q.y - py);
      // Dentro de un círculo grande gana el centro más cercano.
      if (d < Math.max(14, q.r) && d < cerca) { mejor = q; cerca = d; }
    }
    soltar();
    if (!mejor) return;
    marcado = mejor;
    mejor.nodo.setAttribute("fill", "#a8322b");
    mostrarGlobo(r.left + mejor.x * r.width / W, r.top + (mejor.y - Math.min(mejor.r, 20)) * r.height / H, num(mejor.n),
      mejor.municipio === mejor.depto ? mejor.depto : `${mejor.municipio}, ${mejor.depto}`);
  };
  g.addEventListener("pointermove", mover);
  g.addEventListener("pointerdown", mover);
  g.addEventListener("pointerleave", soltar);
  caja.replaceChildren(g);
}

function pintarMunicipios(f, filas, seleccion, p) {
  const total = [...agrupar(seleccion, r => r.lugar.codigo)].sort((a, b) => b[1] - a[1]);
  const historia = porClave(filas, r => r.lugar.codigo);
  const todo = suma(seleccion) || 1;
  $("nota-muni").textContent = `Instalaciones ${f.anio ? `en ${f.anio}` : "desde 2022"}${f.depto ? ` en ${f.depto}` : ""}.` + notaVariacion(p);
  const corte = 12, lista = verTodos ? total : total.slice(0, corte);
  $("t-muni").replaceChildren(el("table", {},
    el("thead", {}, el("tr", {}, el("th", { scope: "col" }, "Municipio"),
      ...["Total", "Parte", "Variación"].map(t => el("th", { scope: "col" }, t)))),
    el("tbody", {}, ...lista.map(([c, n]) => {
      const q = datos.lugares.get(c);
      return el("tr", {}, el("th", { scope: "row" }, q.municipio, ...(f.depto || q.depto === q.municipio ? [] : [el("small", {}, q.depto)])),
        el("td", {}, num(n)), el("td", {}, parte(n / todo)), el("td", {}, p ? signo(variacion(historia.get(c), p).cambio) : "–"));
    }))));
  const boton = $("mas-muni");
  boton.hidden = total.length <= corte;
  boton.textContent = verTodos ? "Ver solo los primeros 12" : "Ver todos los municipios";
}

const COLOR_ESTADO = { ACTIVO: "#2f5d8a", INACTIVO: "#b9781a" };
function pintarEstados(f, filas) {
  const estados = [...new Set(datos.filas.map(r => r.estado))].sort();
  const color = e => COLOR_ESTADO[e] ?? "#4f5a6b";
  const anios = [...new Set(datos.filas.map(r => r.anio))].filter(Boolean).sort();
  const total = suma(filas) || 1, porEstado = agrupar(filas, r => r.estado);
  $("nota-estado").textContent = `Parte de cada año según el estado que hoy registra la fuente${f.depto ? ` en ${f.depto}` : ""}. A la derecha, el porcentaje inactivo. Este gráfico no usa el filtro de estado.`;
  const leyenda = el("ul", { className: "leyenda" }, ...estados.map(e => {
    const li = el("li", {}, `${capital(e)}: ${num(porEstado.get(e) ?? 0)} (${pct((porEstado.get(e) ?? 0) / total)})`);
    li.style.setProperty("--c", color(e));
    return li;
  }));
  const lista = el("ul", { className: "anios" }, ...anios.map(a => {
    const delAnio = filas.filter(r => r.anio === a), t = suma(delAnio), g = agrupar(delAnio, r => r.estado);
    const tira = el("span", { className: "tira" }, ...estados.filter(e => g.get(e)).map(e => {
      const s = el("span", {});
      s.style.cssText = `flex:${g.get(e)} 0 0;background:${color(e)}`;
      s.onpointermove = ev => mostrarGlobo(ev.clientX, ev.clientY, num(g.get(e)), `${capital(e)} en ${a} (${pct(g.get(e) / t)})`);
      s.onpointerleave = ocultarGlobo;
      return s;
    }));
    return el("li", { className: f.anio === a ? "activo" : "" }, el("span", {}, `${a}`), tira,
      el("span", { className: "pct" }, t ? parte((g.get("INACTIVO") ?? 0) / t) : "–"));
  }));
  $("g-estado").replaceChildren(leyenda, lista);
}

function llenar(id, todos, valores, texto = v => v) {
  $(id).replaceChildren(el("option", { value: "" }, todos), ...valores.map(v => el("option", { value: v }, texto(v))));
}

async function traer(ruta, tipo) {
  const r = await fetch(ruta, { cache: "no-cache" });
  if (!r.ok) throw new Error(`${ruta}: ${r.status}`);
  return r[tipo]();
}

async function iniciar() {
  const [hechos, municipios, meta, linea] = await Promise.all([
    traer("data/instalaciones.csv", "text"), traer("data/municipios.csv", "text"),
    traer("data/metadatos.json", "json"), traer("colombia.json", "json")]);
  datos = preparar(leerCsv(hechos), leerCsv(municipios));
  contorno = linea;

  const fecha = new Date(meta.fecha_actualizacion);
  $("fecha").textContent = `Datos del ${fecha.toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Bogota" })}.`;
  const dias = Math.floor((Date.now() - fecha) / 864e5);
  if (dias > 7) {
    $("aviso").textContent = `Los datos no cambian desde hace ${dias} días. Puede que la fuente no se haya actualizado o que la extracción esté detenida.`;
    $("aviso").hidden = false;
  }
  $("duplicados").textContent = `Hay ${num(meta.total)} registros y ${num(meta.placas_distintas)} placas distintas.`;

  llenar("f-anio", "Todos", [...new Set(datos.filas.map(r => r.anio))].filter(Boolean).sort((a, b) => b - a));
  llenar("f-depto", "Todos", [...new Set(datos.filas.map(r => r.lugar.depto))].sort((a, b) => a.localeCompare(b, "es")));
  llenar("f-estado", "Todos", [...new Set(datos.filas.map(r => r.estado))].sort(), capital);
  $("contenido").hidden = false;
  const filtros = $("filtros");
  filtros.addEventListener("change", () => { verTodos = false; pintar(); });
  filtros.addEventListener("reset", () => setTimeout(() => { verTodos = false; pintar(); }));
  filtros.addEventListener("submit", e => e.preventDefault());
  $("mas-muni").addEventListener("click", () => { verTodos = !verTodos; pintar(); });
  pintar();
  let ancho = innerWidth;
  addEventListener("resize", () => { if (innerWidth !== ancho) { ancho = innerWidth; pintar(); } });
}

iniciar().catch(error => {
  console.error(error);
  $("aviso").textContent = "No se pudieron cargar los datos. Recarga la página en unos minutos.";
  $("aviso").hidden = false;
});
