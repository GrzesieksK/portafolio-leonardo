/*
  Geometría de la sala del palco (la foto de adentro, dentro.webp: 1920×1080, y en espejo para los
  palcos de la derecha): dónde está la pantalla de la tele, dónde cuelga la banderola, hasta dónde
  se agranda la tele al hacerle clic y cómo se reparten las piezas en diapositivas.
*/

// el vidrio de la tele en la foto (sin el marco negro)
export const TELE = { x0: 258, y0: 227, x1: 1344, y1: 793 }
// la banderola: en la pared, al costado de la tele (del lado contrario a las ventanas)
const BANDEROLA = { cx: 146, y: 150, w: 148 }

// aire dentro de la pantalla, en fracciones del lado corto (las mismas medidas que PalcoTele.css en cqmin)
// (en columna, abajo va el nombre de la serie encima de los puntos: más aire)
export const AIRE = { arriba: 0.17, abajo: 0.11, abajoColumna: 0.17, lado: 0.07, entre: 0.035 }
// una pieza no baja de este tamaño (fracción del alto disponible en fila, del ancho en columna): si
// no entra, pasa a la diapositiva siguiente. En columna (celular) se pide más: si no, quedan chiquitas.
// Una serie (un carrusel, una etapa de campaña) se deja achicar un poco más para no partirla
const MINIMO = { fila: 0.7, columna: 0.75, serie: 0.45 }

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

// caja: el recorte de la foto en pantalla (PalcoInterior.jsx: medir). conBandera: false en los palcos
// libres (sin banderola, la tele no tiene que correrse)
export function salaGeo({ left, top, w, h, k, ox, oy, espejo, movil }, conBandera = true) {
  const fx = (X) => left + ox + k * (espejo ? 1920 - X : X)
  const fy = (Y) => top + oy + k * Y
  if (movil && 1920 * k > w + 1) {
    // La pared entera se puede recorrer. La bandera cuelga sobre el frigobar
    // y el contenido de la pantalla queda centrado en el encuadre de llegada.
    const x = Math.min(fx(TELE.x0), fx(TELE.x1))
    const vidrio = { x, y: fy(TELE.y0), w: (TELE.x1 - TELE.x0) * k, h: (TELE.y1 - TELE.y0) * k }
    const bw = BANDEROLA.w * k
    const bandera = { x: fx(BANDEROLA.cx) - bw / 2, y: fy(BANDEROLA.y), w: bw }
    const alto = Math.min(vidrio.h, h - 40)
    const ancho = Math.min(vidrio.w, conBandera ? w - 20 : w)
    const centro = clamp(w / 2, x + ancho / 2, x + vidrio.w - ancho / 2)
    const tele = { x: centro - ancho / 2, y: vidrio.y + (vidrio.h - alto) / 2, w: ancho, h: alto, movil: true }
    return { tele, vidrio, bandera: conBandera ? bandera : null, luz: espejo ? 1 : -1 }
  }
  const m = 10
  const L = Math.max(left, 0) + m, R = Math.min(left + w, window.innerWidth) - m
  const T = Math.max(top, 0) + m, B = Math.min(top + h, window.innerHeight) - m

  // la banderola (en el celular no se ve la pared: queda en el borde, sobre la tele)
  const bw = Math.min(BANDEROLA.w * k, (R - L) * 0.21)
  const bx = clamp(fx(BANDEROLA.cx) - bw / 2, L, R - bw)
  const by = Math.max(fy(BANDEROLA.y), T + 66)   // debajo del botón "Volver"
  const bh = bw * 2.2

  // la tele: lo que se ve de ella
  let x0 = Math.max(Math.min(fx(TELE.x0), fx(TELE.x1)), L)
  let x1 = Math.min(Math.max(fx(TELE.x0), fx(TELE.x1)), R)
  const y0 = Math.max(fy(TELE.y0), T), y1 = Math.min(fy(TELE.y1), B)
  if (conBandera && bx < x1 && bx + bw > x0 && by + bh > y0) {   // la banderola la tapa: la pantalla se corre
    if (bx + bw / 2 < (x0 + x1) / 2) x0 = Math.max(x0, bx + bw + m)
    else x1 = Math.min(x1, bx - m)
  }
  return {
    tele: { x: x0, y: y0, w: Math.max(40, x1 - x0), h: Math.max(40, y1 - y0) },
    bandera: conBandera ? { x: bx, y: by, w: bw } : null,
    luz: espejo ? 1 : -1,   // de qué lado cae la sombra (la luz entra por las ventanas)
  }
}

// la tele ampliada: la misma forma, lo más grande posible y al centro
export function destino(t) {
  const vw = window.innerWidth, vh = window.innerHeight
  if (t.movil && vh > vw) {
    const w = vw - 24, h = vh - 140
    const s = Math.max(w / t.w, h / t.h)
    return { s, w, h, x: 12, y: 70, fuera: false }
  }
  const ancho = vw >= 720
  const lado = ancho ? Math.max(64, vw * 0.045) : 12   // en pantallas anchas las flechas van afuera
  const arriba = ancho ? 76 : 72, abajo = ancho ? 44 : 24
  const s = Math.max(1, Math.min((vw - 2 * lado) / t.w, (vh - arriba - abajo) / t.h))
  const w = t.w * s, h = t.h * s
  return { s, x: (vw - w) / 2, y: arriba + (vh - arriba - abajo - h) / 2, w, h, fuera: (vw - w) / 2 >= 60 }
}

// la sala se acerca a la tele al mismo ritmo (la tele termina justo en su lugar ampliado)
export const zoomEscena = (t, d) => `translate(${d.x - d.s * t.x}px, ${d.y - d.s * t.y}px) scale(${d.s})`

// piezas en diapositivas: en fila (pantalla apaisada) o en columna (vertical), todas del mismo alto
// (o ancho); entra la siguiente mientras ninguna quede más chica que el MINIMO. En fila, cada serie
// va en su propia diapositiva (si entera queda muy chica, se reparte en varias).
// tope: dónde termina la cabecera de la tele (marca y funciones), medida en px; si no, el AIRE de arriba
// maximo: (opcional) piezas por diapositiva como mucho (porPantalla del cliente)
export function paginar(piezas, W, H, tope, maximo = Infinity) {
  const u = Math.min(W, H)
  const fila = W >= H
  const arriba = tope == null ? AIRE.arriba * u : tope + AIRE.entre * u
  const largo = fila ? W - 2 * AIRE.lado * u : H - arriba - AIRE.abajoColumna * u
  const corto = fila ? H - arriba - AIRE.abajo * u : W - 2 * AIRE.lado * u
  // lo que mediría el lado común si no hubiera tope de alto (o ancho); lado: con el tope
  const libre = (grupo) => {
    const suma = grupo.reduce((s, p) => s + (fila ? p.w / p.h : p.h / p.w), 0)
    return (largo - AIRE.entre * u * (grupo.length - 1)) / suma
  }
  const lado = (grupo) => Math.min(corto, libre(grupo))
  const minimo = corto * MINIMO[fila ? 'fila' : 'columna']

  // tramos: las piezas seguidas de una misma serie (solo en fila) o cada pieza suelta
  const tramos = []
  for (const p of piezas) {
    const ultimo = tramos.at(-1)
    if (fila && p.serie && ultimo?.serie === p.serie) ultimo.piezas.push(p)
    else tramos.push({ serie: fila ? p.serie : undefined, piezas: [p] })
  }
  // repartir una tanda: cuántas diapositivas hacen falta (llenando de a una) y, con esas, el corte
  // más parejo (que la pieza más chica quede lo más grande posible: 6 videos van 3 + 3, no 5 + 1)
  const repartir = (tanda) => {
    let k = 0
    for (let i = 0, actual = []; i < tanda.length; i++) {
      if (!actual.length || actual.length >= maximo || lado([...actual, tanda[i]]) < minimo) { k++; actual = [] }
      actual.push(tanda[i])
    }
    const n = tanda.length
    // [lado más chico, cortes] de tanda[desde..] en `quedan` diapositivas (sin el tope: si no, con
    // piezas que llegan al alto todas empatan y el corte sale chueco)
    const mejor = (desde, quedan) => {
      if (quedan === 1) return [n - desde > maximo ? -1 : libre(tanda.slice(desde)), []]
      let res = [-1, []]
      for (let hasta = desde + 1; hasta <= Math.min(n - quedan + 1, desde + maximo); hasta++) {
        const [resto, cortes] = mejor(hasta, quedan - 1)
        const m = Math.min(libre(tanda.slice(desde, hasta)), resto)
        if (m > res[0]) res = [m, [hasta, ...cortes]]
      }
      return res
    }
    const cortes = [0, ...mejor(0, k)[1], n]
    return cortes.slice(1).map((c, i) => tanda.slice(cortes[i], c))
  }
  const paginas = []
  let sueltas = []
  const cerrar = () => { if (sueltas.length) paginas.push(...repartir(sueltas)); sueltas = [] }
  for (const t of tramos) {
    if (!t.serie) { sueltas.push(t.piezas[0]); continue }
    cerrar()
    if (t.piezas.length <= maximo && lado(t.piezas) >= corto * MINIMO.serie) paginas.push(t.piezas)
    else paginas.push(...repartir(t.piezas))
  }
  cerrar()

  return {
    arriba,
    paginas: paginas.map((grupo) => {
      const l = lado(grupo)
      const serie = grupo.every((p) => p.serie && p.serie === grupo[0].serie) ? grupo[0].serie : null
      return { fila, serie, piezas: grupo.map((p) => ({ ...p, ancho: fila ? l * p.w / p.h : l, alto: fila ? l : l * p.h / p.w })) }
    }),
  }
}
