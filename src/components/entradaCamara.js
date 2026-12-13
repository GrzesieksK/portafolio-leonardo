/*
  La cámara de la entrada a los palcos (PalcoInterior.jsx), para la foto del estadio: la misma
  cámara del video (medida cuadro a cuadro, entradaPalco.js) corrida hacia el palco elegido.
  Todo en px del fotograma (1920×1080).
*/
import { ENTRADA } from '../data/entradaPalco.js'

const D = 2058, CX = 960, CY = 540                          // perspectiva y centro de la cámara
export const FUNDIDO = [ENTRADA.cruce[0] - 1, ENTRADA.cruce[1]]   // cuadros en que la foto se va
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const suave = (x) => x * x * (3 - 2 * x)

// la cámara del video en el cuadro p (con fracción): [lnS, tx, ty, giroY, giroX]
function camara(p) {
  const c = ENTRADA.camara, n = c.length - 1
  const q = clamp(p, 0, n), i = Math.min(n - 1, Math.floor(q)), f = q - i
  return c[i].map((v, j) => v + (c[i + 1][j] - v) * f)
}

// la misma cuenta que al medir el video: un punto del fotograma (px de 1920×1080) → dónde queda
// en ese cuadro del video. Matriz 3×3 (homografía)
function homografia([lnS, tx, ty, th, ph]) {
  const S = Math.exp(lnS), ct = Math.cos(th), st = Math.sin(th), cp = Math.cos(ph), sp = Math.sin(ph)
  const R = [[ct, st * sp, st * cp], [0, cp, -sp], [-st, ct * sp, ct * cp]]
  const ax = CX + tx, ay = CY + ty
  const M = [
    [S * R[0][0] - ax * S * R[2][0] / D, S * R[0][1] - ax * S * R[2][1] / D, ax],
    [S * R[1][0] - ay * S * R[2][0] / D, S * R[1][1] - ay * S * R[2][1] / D, ay],
    [-S * R[2][0] / D, -S * R[2][1] / D, 1],
  ]
  return M.map((r) => [r[0], r[1], r[2] - r[0] * CX - r[1] * CY])
}
export const por = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]))
const correr = (dx) => [[1, 0, dx], [0, 1, 0], [0, 0, 1]]
const ESPEJO = [[-1, 0, 1920], [0, 1, 0], [0, 0, 1]]
// la cámara del video (o la del video en espejo) para la foto
const camaraH = (cam, espejo) => (espejo ? por(por(ESPEJO, homografia(cam)), ESPEJO) : homografia(cam))
function invertir(m) {
  const [a, b, c] = m[0], [d, e, f] = m[1], [g, h, i] = m[2]
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C
  return [[A / det, -(b * i - c * h) / det, (b * f - c * e) / det], [B / det, (a * i - c * g) / det, -(a * f - c * d) / det], [C / det, -(a * h - b * g) / det, (a * e - b * d) / det]]
}
// ¿la foto vista con M tapa toda la parte visible r = [x0, y0, x1, y1]? (nunca se ven sus bordes)
function tapa(M, r) {
  const G = invertir(M)
  return [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]].every(([x, y]) => {
    const w = G[2][0] * x + G[2][1] * y + G[2][2]
    if (w <= 0) return false
    const u = (G[0][0] * x + G[0][1] * y + G[0][2]) / w, v = (G[1][0] * x + G[1][1] * y + G[1][2]) / w
    return u >= 0 && u <= 1920 && v >= 0 && v <= 1080
  })
}
// la foto en el cuadro p: corrida dx hacia el palco y con e de acercamiento extra
function pose(p, dx, espejo, w, e, origen = 0) {
  const cam = camara(p)
  return por(camaraH(e ? [cam[0] + e, ...cam.slice(1)] : cam, espejo), correr(origen + w * (dx - origen)))
}
// el mínimo acercamiento extra para que no se vean los bordes de la foto (r: lo visible)
function minimo(p, dx, r, espejo, w, origen) {
  const cubre = (e) => tapa(pose(p, dx, espejo, w, e, origen), r)
  if (cubre(0)) return 0
  let lo = 0, hi = 0.02
  while (!cubre(hi) && hi < 2) { lo = hi; hi *= 1.6 }
  for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (cubre(m)) hi = m; else lo = m }
  return hi + 0.004
}

/*
  El recorrido de la foto hacia el palco (uno por palco y tamaño de pantalla), sin mareos:
  · el giro hacia el palco: w = suave((p / fin)^k), arranca y frena suave (sin latigazos);
  · si los bordes de la foto se verían, se acerca un poco más (e), pero ese extra cambia despacio
    (el acercamiento total nunca va a menos del 60% del del video: no se frena ni retrocede).
  Se prueban algunas curvas y queda la que menos acercamiento extra necesita sin desalinearse en
  el cruce con el video (los palcos lejanos giran un poco más tarde, cuando ya hay más zoom).
*/
const PASO = 0.25, N = Math.round(FUNDIDO[1] / PASO)
const OPCIONES = [[16.5, 1], [16.5, 1.3], [16.5, 1.6], [17.25, 1.3], [17.25, 1.6], [18, 1.3], [18, 1.6], [18, 2]]
export function planear(dx, r, espejo, origen = 0) {
  // El primer cuadro parte del desplazamiento que se ve al tocar la puerta.
  // Al fundirse con el video la cámara ya ha absorbido ese desplazamiento.
  const recorrido = dx - origen
  const ln = Array.from({ length: N + 1 }, (_, i) => camara(i * PASO)[0])
  let mejor = null
  for (const [fin, k] of OPCIONES) {
    const w = [], e = []
    for (let i = 0; i <= N; i++) {
      const p = i * PASO
      w.push(suave(Math.min(1, p / fin) ** k))
      e.push(minimo(p, dx, r, espejo, w[i], origen))
    }
    for (let i = N - 1; i >= 0; i--) e[i] = Math.max(e[i], e[i + 1] - 0.4 * Math.max(0, ln[i + 1] - ln[i]))
    for (let i = 1; i <= N; i++) e[i] = Math.max(e[i], e[i - 1] - 0.4 * Math.max(0, ln[i] - ln[i - 1]))
    let lateral = 0
    for (let i = 1; i <= N; i++) lateral = Math.max(lateral, Math.abs(w[i] - w[i - 1]) * Math.abs(recorrido) / PASO)
    const ic = Math.round(ENTRADA.cruce[0] / PASO)
    const costo = Math.max(...e) + 0.5 * e[ic] + (1 - w[ic]) * Math.abs(recorrido) / 500 + lateral / 2000
    if (!mejor || costo < mejor.costo) mejor = { w, e, costo, fin, k, origen }
  }
  return mejor
}
// la foto del estadio en el cuadro p según el plan
export function poseFoto(p, dx, espejo, plan) {
  const x = clamp(p / PASO, 0, N), i = Math.min(N - 1, Math.floor(x)), f = x - i
  const w = plan.w[i] + (plan.w[i + 1] - plan.w[i]) * f
  const e = plan.e[i] + (plan.e[i + 1] - plan.e[i]) * f
  return pose(p, dx, espejo, w, e, plan.origen)
}
export const matriz3d = (G) => `matrix3d(${[G[0][0], G[1][0], 0, G[2][0], G[0][1], G[1][1], 0, G[2][1], 0, 0, 1, 0, G[0][2], G[1][2], 0, G[2][2]].map((v) => +v.toPrecision(9)).join(',')})`
