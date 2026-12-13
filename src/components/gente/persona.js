/*
  Una persona vista desde la cancha, dibujada en coordenadas del fotograma
  (1 unidad = 1 px del fotograma de 1920×1080; una persona mide ~42 px, como la puerta
  y las sillas del palco: 52 px la hoja de la puerta, 15,5 px cada silla).

  Es un esqueleto sencillo en 3D, en unidades de su altura (H = 1):
    r → hacia su derecha · u → hacia arriba (desde el piso) · f → hacia adelante
  girado según hacia dónde mira (yaw: 0 = de frente a la cámara, ±π/2 = de perfil,
  π = de espaldas) y proyectado de frente.

  Volumen (que no se vea plano): la luz viene de arriba a la izquierda.
   · brazos y piernas son cilindros: claros del lado de la luz, oscuros del otro
   · el tronco se sombrea de lado a lado y de los hombros (luz) a la cintura (sombra)
   · la cabeza es una esfera (cara, pelo con brillo, cuencas de los ojos, nariz, boca)
   · cada parte proyecta una sombra sobre lo que tiene detrás (la cabeza sobre el cuello,
     los brazos sobre el tronco, el saco sobre el pantalón)
   · las sombras son un poco más frías (azuladas), como en una foto
  Ropa: saco con camisa, corbata y solapas, cinturón, escote, cuello de camisa, vestido.
*/

const LX = -0.45, LY = -0.89   // hacia dónde está la luz en pantalla (arriba a la izquierda)
const LUZ = [255, 248, 236]

const hex = (c) => {
  const h = c.length === 4 ? c.slice(1).split('').map((d) => d + d).join('') : c.slice(1)
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
}
const css = (v) => `rgb(${v.map((c) => Math.round(Math.max(0, Math.min(255, c)))).join(',')})`
const desat = (v, s = 0.95) => { const l = 0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]; return v.map((c) => l + (c - l) * s) }
function tono(v, k = 1) {
  const m = v.map((c) => c * k)
  return {
    hi: css(m.map((c, i) => (c + (LUZ[i] * k - c) * 0.24) * 1.05)),
    md: css(m),
    lo: css([m[0] * 0.44, m[1] * 0.47, m[2] * 0.56]),
  }
}

// Prepara los colores de un "look" (una vez): luz, medio y sombra; y el lado lejano más oscuro
export function vestir(look) {
  const c = {}
  for (const k of ['piel', 'pelo', 'torso', 'mangas', 'camisa', 'corbata', 'pantalon', 'zapatos', 'falda', 'piernas']) {
    if (!look[k]) continue
    const v = desat(hex(look[k]))
    c[k] = tono(v)
    c[k + 'L'] = tono(v, 0.8)
  }
  const pv = desat(hex(look.piel))
  c.cuello = { hi: css(pv.map((x) => x * 0.86)), md: css(pv.map((x) => x * 0.66)), lo: css([pv[0] * 0.4, pv[1] * 0.42, pv[2] * 0.5]) }
  return { ...look, c }
}

// Tronco: [u, medio ancho, media hondura, adelanto] (en unidades de la altura)
const TRONCO_H = [[0.842, 0.07, 0.05, 0], [0.818, 0.128, 0.064, 0], [0.76, 0.123, 0.072, 0.01],
  [0.66, 0.108, 0.07, 0.008], [0.58, 0.103, 0.066, 0], [0.47, 0.104, 0.068, 0]]
const TRONCO_M = [[0.836, 0.062, 0.045, 0], [0.812, 0.106, 0.058, 0], [0.75, 0.1, 0.07, 0.016],
  [0.665, 0.084, 0.06, 0.004], [0.58, 0.098, 0.064, 0], [0.49, 0.112, 0.07, 0]]
const FALDA = [[0.42, 0.128, 0.09, 0.005], [0.31, 0.142, 0.1, 0.01]]

const BRAZO = 0.172, ANTEBRAZO = 0.205  // antebrazo + mano

function ik(S, T, a, b, pole) {
  let d = [T[0] - S[0], T[1] - S[1], T[2] - S[2]]
  let len = Math.hypot(d[0], d[1], d[2]) || 1e-4
  const max = (a + b) * 0.995
  if (len > max) { d = d.map((v) => (v * max) / len); len = max }
  const dir = d.map((v) => v / len)
  const cosA = Math.max(-1, Math.min(1, (a * a + len * len - b * b) / (2 * a * len)))
  const sinA = Math.sqrt(1 - cosA * cosA)
  const pd = pole[0] * dir[0] + pole[1] * dir[1] + pole[2] * dir[2]
  let pp = [pole[0] - dir[0] * pd, pole[1] - dir[1] * pd, pole[2] - dir[2] * pd]
  const pl = Math.hypot(pp[0], pp[1], pp[2]) || 1
  pp = pp.map((v) => v / pl)
  const el = [0, 1, 2].map((i) => S[i] + a * (cosA * dir[i] + sinA * pp[i]))
  return { el, mano: [S[0] + d[0], S[1] + d[1], S[2] + d[2]] }
}

/*
  q (pose): x, y (punto del piso bajo sus pies) · s (escala por la hondura) · yaw
    anda (0 quieto … 1 caminando) · fase (ciclo de los pasos) · sentado (0 … 1)
    manos: [[r,u,f] derecha, [r,u,f] izquierda] (adónde van las manos, sin contar al sentarse)
    cabeceo (+ = mira abajo) · giro (cabeza respecto del cuerpo) · ladeo
    vaiven (cadera de lado) · apoyo (pierna que descansa: ±1) · resp (respiración)
    objetos: [derecha, izquierda] → 'copa' | 'celular' | 'bandeja' | 'vaso' | 'plato'
*/
export function dibujarPersona(ctx, L, q) {
  const H = L.alto * q.s
  const yaw = q.yaw, cs = Math.cos(yaw), sn = Math.sin(yaw)
  const w = q.anda || 0, sd = q.sentado || 0
  const fase = q.fase || 0
  const ancho = L.ancho || 1
  const lean = 0.035 * w * (1 - sd) - 0.025 * sd
  const sway = (q.vaiven || 0) * (1 - w) * (1 - sd)
  const resp = q.resp || 0
  const c = L.c

  const P = (r, u, f) => [q.x + H * (-r * cs + f * sn), q.y - H * u, r * sn + f * cs]

  // cilindro sombreado de A a B (ancho en px del fotograma)
  const tubo = (A, B, ancho_, t, sil) => {
    ctx.lineWidth = ancho_
    if (sil) ctx.strokeStyle = '#000'
    else {
      const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy)
      let nx = LX, ny = LY
      if (l > ancho_ * 0.3) { nx = -dy / l; ny = dx / l; if (nx * LX + ny * LY < 0) { nx = -nx; ny = -ny } }
      const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, h = ancho_ / 2
      const g = ctx.createLinearGradient(mx + nx * h, my + ny * h, mx - nx * h, my - ny * h)
      g.addColorStop(0, t.hi); g.addColorStop(0.36, t.md); g.addColorStop(1, t.lo)
      ctx.strokeStyle = g
    }
    ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke()
  }
  // esfera (manos, puños)
  const bola = (x, y, r, t, sil) => {
    if (sil) ctx.fillStyle = '#000'
    else {
      const g = ctx.createRadialGradient(x + LX * r * 0.5, y + LY * r * 0.5, 0, x, y, r * 1.25)
      g.addColorStop(0, t.hi); g.addColorStop(0.5, t.md); g.addColorStop(1, t.lo)
      ctx.fillStyle = g
    }
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  }

  // ---- piernas (el pie más bajo queda en el piso: así sube y baja el cuerpo al caminar)
  const pier = [1, -1].map((sig) => {
    const p = fase + (sig > 0 ? 0 : Math.PI)
    let a = w * 0.42 * Math.sin(p)
    let k = w * (0.06 + 0.85 * Math.pow(Math.max(0, Math.cos(p)), 1.6))
    if (q.apoyo && sig * q.apoyo < 0) k += 0.14 * (1 - w)
    a = a * (1 - sd) + 1.42 * sd
    k = k * (1 - sd) + 1.42 * sd
    const hr = sig * 0.052 + sway, ar = sig * (0.055 + 0.012 * sd)
    const knee = [(hr + ar) / 2, 0.5 - 0.23 * Math.cos(a), 0.23 * Math.sin(a)]
    const b = a - k
    const ank = [ar, knee[1] - 0.23 * Math.cos(b), knee[2] + 0.23 * Math.sin(b)]
    return { sig, hip: [hr, 0.5, 0], knee, ank }
  })
  const dy = 0.04 - Math.min(pier[0].ank[1], pier[1].ank[1])
  const up = (v) => [v[0], v[1] + dy, v[2]]

  const items = []   // [z, dibujo(silueta), proyecta sombra]

  for (const g of pier) {
    const hip = P(...up(g.hip)), knee = P(...up(g.knee)), ank = P(...up(g.ank))
    const toe = P(g.ank[0], g.ank[1] + dy - 0.03, g.ank[2] + 0.065)
    const z = (hip[2] + knee[2] + ank[2]) / 3
    const lejos = z < -0.02
    const tela = L.falda && !L.pantalon ? null : (lejos ? c.pantalonL : c.pantalon)
    const pielP = c.piernas ? (lejos ? c.piernasL : c.piernas) : (lejos ? c.pielL : c.piel)
    items.push([z - 1, (sil) => {
      tubo(ank, toe, 0.046 * H, lejos ? c.zapatosL : c.zapatos, sil)
      tubo(knee, ank, 0.064 * H, tela ?? pielP, sil)
      tubo(hip, knee, 0.09 * H, tela ?? pielP, sil)
    }, false])
  }

  // ---- tronco (con falda o vestido si lleva) y su ropa
  const filas = (L.mujer ? TRONCO_M : TRONCO_H).concat(L.falda ? FALDA : [])
  const izq = [], der = []
  for (const [u, a, b, adel] of filas) {
    const uu = u + dy + (u > 0.6 ? resp : 0)
    const ff = adel + lean * (u - 0.5) * 2.8
    const [cx, cy] = P(sway * (u > 0.55 ? 0.6 : 1), uu, ff)
    const m = H * Math.hypot(a * ancho * cs, b * sn)
    izq.push([cx - m, cy]); der.push([cx + m, cy])
  }
  const contorno = () => {
    const pts = izq.concat([...der].reverse())
    ctx.beginPath()
    ctx.moveTo((izq[0][0] + der[0][0]) / 2, izq[0][1] - 0.012 * H)
    const n = pts.length
    for (let i = 0; i < n; i++) {
      const p0 = pts[i], p1 = pts[(i + 1) % n]
      ctx.quadraticCurveTo(p0[0], p0[1], (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2)
    }
    ctx.closePath()
  }
  const xl = Math.min(...izq.map((p) => p[0])), xr = Math.max(...der.map((p) => p[0]))
  const yTop = izq[0][1] - 0.02 * H, yBot = izq.at(-1)[1]
  const ladoLuz = (t) => {   // de lado a lado: luz a la izquierda, sombra a la derecha
    const g = ctx.createLinearGradient(xl, 0, xr, 0)
    g.addColorStop(0, t.hi); g.addColorStop(0.3, t.md); g.addColorStop(1, t.lo)
    return g
  }
  const yU = (u) => P(0, u + dy, 0)[1]
  items.push([0, (sil) => {
    contorno()
    if (sil) { ctx.fillStyle = '#000'; ctx.fill(); return }
    ctx.fillStyle = ladoLuz(c.torso); ctx.fill()
    ctx.save(); ctx.clip()
    const ancho2 = xr - xl + 4
    if (L.falda) { ctx.fillStyle = ladoLuz(c.falda); ctx.fillRect(xl - 2, yU(0.585), ancho2, yBot - yU(0.585) + 2) }
    else if (!c.camisa) {   // sin saco: el pantalón empieza en la cintura, con cinturón
      ctx.fillStyle = ladoLuz(c.pantalon); ctx.fillRect(xl - 2, yU(0.5), ancho2, yBot - yU(0.5) + 2)
      if (!L.mujer) { ctx.fillStyle = 'rgba(18,14,12,0.85)'; ctx.fillRect(xl - 2, yU(0.512), ancho2, 0.016 * H) }
    }
    if (c.camisa && cs > 0.15) {   // saco abierto: camisa en V, corbata y solapas
      ctx.globalAlpha = Math.min(1, (cs - 0.15) * 2.5)
      const a1 = P(0.036, 0.83 + dy + resp, 0.062), a2 = P(-0.036, 0.83 + dy + resp, 0.062)
      const v = P(0, 0.64 + dy, 0.072 + lean * 0.4)
      ctx.beginPath(); ctx.moveTo(a1[0], a1[1]); ctx.lineTo(v[0], v[1]); ctx.lineTo(a2[0], a2[1]); ctx.closePath()
      const gc = ctx.createLinearGradient(a2[0], 0, a1[0], 0)
      gc.addColorStop(0, c.camisa.hi); gc.addColorStop(1, c.camisa.md)
      ctx.fillStyle = gc; ctx.fill()
      if (c.corbata) tubo(P(0, 0.815 + dy + resp, 0.068), [v[0], v[1] + 0.01 * H], 0.02 * H, c.corbata, false)
      ctx.strokeStyle = c.torso.lo; ctx.lineWidth = 0.014 * H
      ctx.beginPath(); ctx.moveTo(a1[0], a1[1]); ctx.lineTo(v[0], v[1]); ctx.lineTo(a2[0], a2[1]); ctx.stroke()
      ctx.globalAlpha = 1
    } else if (cs > 0.2) {   // escote (remera, vestido) o cuello de camisa
      ctx.globalAlpha = Math.min(1, (cs - 0.2) * 2.5)
      const n0 = P(0, 0.838 + dy + resp, 0.05)
      if (L.cortas || L.falda || L.mujer) {
        ctx.fillStyle = c.cuello.hi
        ctx.beginPath(); ctx.ellipse(n0[0], n0[1], 0.036 * H * cs, 0.026 * H, 0, 0, Math.PI); ctx.fill()
      } else {
        ctx.strokeStyle = c.torso.hi; ctx.lineWidth = 0.014 * H
        const p1 = P(0.04, 0.835 + dy + resp, 0.05), p2 = P(-0.04, 0.835 + dy + resp, 0.05), pv = P(0, 0.805 + dy, 0.065)
        ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(pv[0], pv[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke()
      }
      ctx.globalAlpha = 1
    }
    // de los hombros (luz) a la cintura (sombra)
    const gv = ctx.createLinearGradient(0, yTop, 0, yBot)
    gv.addColorStop(0, 'rgba(255,250,240,0.12)'); gv.addColorStop(0.35, 'rgba(0,0,0,0)'); gv.addColorStop(1, 'rgba(8,10,16,0.3)')
    ctx.fillStyle = gv; ctx.fillRect(xl - 2, yTop - 2, xr - xl + 4, yBot - yTop + 4)
    ctx.restore()
  }, true])

  // ---- brazos (la mano va adonde diga la pose; el codo hacia abajo y atrás)
  const manos = q.manos || []
  for (const sig of [1, -1]) {
    const sh = [sig * (L.mujer ? 0.1 : 0.114) * ancho + sway * 0.5, 0.815 + dy + resp, lean * 0.9]
    const t = manos[sig > 0 ? 0 : 1] || [sig * 0.14, 0.45, 0.03]
    const { el, mano } = ik(sh, [t[0], t[1] + dy, t[2]], BRAZO, ANTEBRAZO, [sig * 0.45, -0.55, -0.7])
    const S = P(...sh), E = P(...el), M = P(...mano)
    const z = (S[2] + E[2] + M[2]) / 3 + 0.015
    const lejos = z < -0.03
    const obj = q.objetos?.[sig > 0 ? 0 : 1]
    const sup = lejos ? c.torsoL : c.torso
    const ant = L.cortas ? (lejos ? c.pielL : c.piel) : (lejos ? (c.mangasL ?? c.torsoL) : (c.mangas ?? c.torso))
    items.push([lejos ? z - 0.5 : z + 0.5, (sil) => {
      tubo(E, M, 0.056 * H, ant, sil)
      tubo(S, E, 0.07 * H, sup, sil)
      bola(M[0], M[1], 0.03 * H, lejos ? c.pielL : c.piel, sil)
      if (obj && !sil) objeto(ctx, obj, M, H, cs)
    }, !lejos])
  }

  // ---- cuello, cabeza y pelo
  const cab = q.cabeceo || 0
  const yh = yaw + (q.giro || 0), ch = Math.cos(yh), shh = Math.sin(yh)
  const C = P(sway * 0.5, 0.926 + dy + resp - 0.01 * cab, lean * 1.25 + 0.012 + 0.022 * cab)
  const rx = 0.05 * H * (L.cabeza || 1), ry = 0.064 * H * (L.cabeza || 1)
  const pe = L.peinado
  const largo = pe === 'largo' || pe === 'melena'
  const cabello = (r) => {   // pelo con volumen y brillo arriba
    const g = ctx.createRadialGradient(LX * 0.35 * rx, -0.55 * ry, 0, 0, -0.1 * ry, r)
    g.addColorStop(0, c.pelo.hi); g.addColorStop(0.45, c.pelo.md); g.addColorStop(1, c.pelo.lo)
    return g
  }
  if (largo) {   // pelo largo: cae por detrás de los hombros (de espaldas, sobre la espalda)
    items.push([ch > -0.2 ? -0.08 : 0.08, (sil) => {
      const hasta = pe === 'largo' ? 0.76 : 0.85
      const [, yb] = P(0, hasta + dy, 0)
      const xc = C[0] - shh * 0.35 * rx, an = rx * (1.15 - 0.25 * Math.abs(shh))
      ctx.beginPath()
      ctx.ellipse(xc, C[1] + 0.05 * ry, rx * 1.12, ry * 0.95, 0, Math.PI, 0)
      ctx.lineTo(xc + an, yb)
      ctx.quadraticCurveTo(xc, yb + 0.15 * ry, xc - an, yb)
      ctx.closePath()
      if (sil) ctx.fillStyle = '#000'
      else {
        const g = ctx.createLinearGradient(xc - an, 0, xc + an, 0)
        g.addColorStop(0, c.pelo.hi); g.addColorStop(0.4, c.pelo.md); g.addColorStop(1, c.pelo.lo)
        ctx.fillStyle = g
      }
      ctx.fill()
    }, false])
  }
  items.push([0.04, (sil) => {
    const n0 = P(sway * 0.5, 0.82 + dy + resp, lean)
    tubo(n0, [C[0], C[1] + ry * 0.55], 0.05 * H, c.cuello, sil)
  }, false])
  items.push([0.05, (sil) => {
    ctx.save()
    ctx.translate(C[0], C[1]); ctx.rotate((q.ladeo || 0) + 0.12 * cab * shh)
    let piel = '#000'
    if (!sil) {   // la cabeza es una esfera iluminada de arriba a la izquierda
      piel = ctx.createRadialGradient(LX * 0.45 * rx, LY * 0.5 * ry, 0, 0, 0, ry * 1.45)
      piel.addColorStop(0, c.piel.hi); piel.addColorStop(0.5, c.piel.md); piel.addColorStop(1, c.piel.lo)
    }
    ctx.fillStyle = piel
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill()
    const capa = sil ? '#000' : cabello(ry * 1.25)
    ctx.fillStyle = capa
    if (pe !== 'calvo') {   // casquete arriba
      ctx.beginPath()
      ctx.ellipse(-shh * 0.2 * rx, -0.3 * ry, rx * 1.07, ry * (largo ? 0.8 : 0.72), 0, 0, Math.PI * 2)
      ctx.fill()
    }
    const espalda = Math.max(0, -ch)
    if (espalda > 0 || Math.abs(shh) > 0.3) {   // nuca y costado de atrás
      ctx.globalAlpha = pe === 'calvo' ? 0.55 : 1
      ctx.beginPath()
      ctx.ellipse(-shh * 0.42 * rx, 0.02 * ry, rx * (0.62 + 0.4 * espalda), ry * (0.86 + 0.1 * espalda), 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = 1
    }
    if (pe === 'cola') { ctx.beginPath(); ctx.ellipse(-shh * 1.05 * rx, 0.25 * ry, rx * 0.42, ry * 0.75, shh * 0.3, 0, Math.PI * 2); ctx.fill() }
    else if (pe === 'moño') { ctx.beginPath(); ctx.arc(-shh * 0.55 * rx, -0.85 * ry, rx * 0.5, 0, Math.PI * 2); ctx.fill() }
    if (sil) { ctx.restore(); return }

    // brillo del pelo
    if (pe !== 'calvo') {
      ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 0.16 * rx
      ctx.beginPath(); ctx.ellipse(-shh * 0.2 * rx, -0.3 * ry, rx * 0.8, ry * 0.5, 0, Math.PI * 1.08, Math.PI * 1.5); ctx.stroke()
    }
    // cara: la piel vuelve a verse del lado que mira
    if (ch > -0.15) {
      const vis = Math.min(1, (ch + 0.15) * 2.2)
      ctx.globalAlpha = vis
      ctx.fillStyle = piel
      ctx.beginPath()
      ctx.ellipse(shh * 0.3 * rx, 0.2 * ry, rx * (0.8 - 0.3 * Math.abs(shh)), ry * 0.7, 0, 0, Math.PI * 2)
      ctx.fill()
      if (Math.abs(shh) > 0.55) {   // perfil: la nariz sobresale
        ctx.beginPath(); ctx.ellipse(shh * 0.98 * rx, 0.14 * ry, 0.16 * rx, 0.17 * ry, 0, 0, Math.PI * 2); ctx.fill()
      }
      // rasgos: cuencas de los ojos, sombra de la nariz y boca
      const fx = shh * 0.45 * rx, sep = 0.34 * rx * Math.max(0.15, ch)
      ctx.fillStyle = 'rgba(20,12,10,0.42)'
      for (const sx of [-1, 1]) {
        if (Math.abs(shh) > 0.6 && sx === -Math.sign(shh)) continue
        ctx.beginPath(); ctx.ellipse(fx + sx * sep, -0.02 * ry, 0.17 * rx, 0.1 * ry, 0, 0, Math.PI * 2); ctx.fill()
      }
      ctx.globalAlpha = vis * 0.3
      ctx.fillRect(fx + 0.06 * rx, 0.08 * ry, 0.08 * rx, 0.26 * ry)
      ctx.globalAlpha = vis * 0.35
      ctx.fillRect(fx - 0.17 * rx * ch, 0.5 * ry, 0.34 * rx * Math.max(0.3, ch), 0.06 * ry)
      ctx.globalAlpha = 1
    }
    ctx.restore()
  }, true])

  // sombra de una parte sobre lo que ya está dibujado detrás (solo sobre el cuerpo): su silueta
  // corrida hacia abajo a la derecha, en dos pasadas suaves (sin shadowBlur: es carísimo y a este
  // tamaño, con el suavizado de la capa, se ve igual)
  const proyectar = (d) => {
    ctx.save()
    ctx.globalCompositeOperation = 'source-atop'
    for (const [k, al] of [[1, 0.2], [0.5, 0.18]]) {
      ctx.globalAlpha = al
      ctx.setTransform(ctx.getTransform().translate(0.024 * H * k, 0.03 * H * k))
      d(true)
      ctx.setTransform(ctx.getTransform().translate(-0.024 * H * k, -0.03 * H * k))
    }
    ctx.restore()
  }

  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  items.sort((a, b) => a[0] - b[0]).forEach(([, d, sombra], i) => {
    if (sombra && i > 0) proyectar(d)
    d(false)
  })
}

// cosas en la mano
function objeto(ctx, tipo, M, H, cs) {
  ctx.save()
  ctx.translate(M[0], M[1])
  if (tipo === 'copa' || tipo === 'vaso') {
    ctx.fillStyle = 'rgba(232,238,240,0.75)'
    if (tipo === 'copa') {
      ctx.fillRect(-0.005 * H, -0.05 * H, 0.01 * H, 0.04 * H)
      ctx.beginPath(); ctx.ellipse(0, -0.065 * H, 0.022 * H, 0.028 * H, 0, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = 'rgba(110,20,32,0.85)'
      ctx.beginPath(); ctx.ellipse(0, -0.058 * H, 0.018 * H, 0.016 * H, 0, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,0.7)'
      ctx.fillRect(-0.016 * H, -0.08 * H, 0.006 * H, 0.02 * H)
    } else {
      ctx.fillRect(-0.017 * H, -0.06 * H, 0.034 * H, 0.06 * H)
    }
  } else if (tipo === 'celular') {
    ctx.fillStyle = '#111416'
    ctx.fillRect(-0.02 * H, -0.06 * H, 0.04 * H, 0.07 * H)
    if (cs < 0) {   // de espaldas a la cámara: se ve la pantalla encendida
      ctx.fillStyle = 'rgba(170,205,255,0.85)'
      ctx.fillRect(-0.015 * H, -0.054 * H, 0.03 * H, 0.058 * H)
    }
  } else if (tipo === 'plato') {   // plato chico con un pan
    ctx.fillStyle = 'rgba(240,242,243,0.92)'
    ctx.beginPath(); ctx.ellipse(0, -0.01 * H, 0.06 * H, 0.014 * H, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#b07a3e'
    ctx.beginPath(); ctx.ellipse(-0.008 * H, -0.024 * H, 0.03 * H, 0.014 * H, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = 'rgba(255,226,170,0.6)'
    ctx.beginPath(); ctx.ellipse(-0.014 * H, -0.03 * H, 0.014 * H, 0.005 * H, 0, 0, Math.PI * 2); ctx.fill()
  } else if (tipo === 'bandeja') {
    const g = ctx.createLinearGradient(0, -0.035 * H, 0, 0.01 * H)
    g.addColorStop(0, '#e4e6e7'); g.addColorStop(1, '#7d8183')
    ctx.fillStyle = g
    ctx.beginPath(); ctx.ellipse(0, -0.012 * H, 0.13 * H, 0.022 * H, 0, 0, Math.PI * 2); ctx.fill()
    for (const dx of [-0.07, -0.01, 0.055]) {
      ctx.fillStyle = 'rgba(235,240,242,0.8)'
      ctx.fillRect((dx - 0.012) * H, -0.075 * H, 0.024 * H, 0.055 * H)
      ctx.fillStyle = 'rgba(255,255,255,0.9)'
      ctx.fillRect((dx - 0.01) * H, -0.073 * H, 0.006 * H, 0.04 * H)
    }
  }
  ctx.restore()
}
