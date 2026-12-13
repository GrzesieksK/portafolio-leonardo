import { BASE, ASIENTOS } from '../../data/palcosGeo.js'
import { vestir } from './persona.js'
import { CLIENTES } from '../../data/clientes.js'

/*
  Guion de las personas de cada palco (todo en coordenadas del fotograma de 1920×1080).

  Medidas sacadas de la imagen: la hoja de la puerta mide 52 px de alto (y 497–547) y cada
  silla ~15,5 px de ancho → ~25 px por metro: una persona mide ~42 px. El piso de la sala
  está a la altura del umbral de la puerta (y 547); delante de la puerta bajan tres
  escalones (554, 561, 568) hasta los asientos, que están en el borde del palco (568).

  Cada palco tiene su propio grupo de personas y su propia rutina (de distinto largo, así
  nunca se repiten juntas): conversan, miran el partido, hablan por teléfono, un mozo
  pasa con la bandeja, salen por SU puerta (la hoja se abre hacia adentro), bajan la
  escalera, se sientan en la silla del pasillo o sacan una foto, y vuelven a entrar.

  Pasos del guion (x de la sala: 0 = junto a la pared izquierda … 1 = junto a la puerta;
  z = hondura: 0 junto al vidrio … 1 al fondo de la sala):
    ['ir', x, z, accion?]          caminar dentro de la sala (accion: lo que lleva en la mano)
    ['estar', seg, accion, mira°]  quedarse (mira°: 0 de frente, 90 a la derecha, -90 a la izquierda)
    ['salir']                      ir a la puerta, abrirla, salir y bajar la escalera
    ['afuera', seg, accion, mira°] quedarse abajo, junto a los asientos
    ['sentarse', seg, accion]      sentarse en la silla del pasillo y luego volver al pasillo
    ['entrar', x, z]               subir, entrar y caminar hasta (x, z)
  Acciones: 'charla:grupo' · 'mira' · 'copa' · 'celular' · 'llamada' · 'foto' · 'bandeja' · 'aplaude'
    · 'celebra' (gol: brazos arriba y saltitos) · 'saluda' · 'señala' · 'selfie' · 'pose' · 'brinda'
    · 'come' (plato) · 'reloj' · 'estira' · 'baila'
*/

const PI = Math.PI
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const suave = (t) => { t = clamp(t); return t * t * (3 - 2 * t) }
const mezcla = (a, b, t) => a + (b - a) * t
const angDif = (a, b) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return d }
const girar = (a, b, t) => a + angDif(a, b) * t
const ruido = (t, s) => 0.6 * Math.sin(1.31 * t + s * 12.9) + 0.4 * Math.sin(2.73 * t + s * 7.3)
const rad = (g) => (g * PI) / 180
const mezclaV = (a, b, t) => [mezcla(a[0], b[0], t), mezcla(a[1], b[1], t), mezcla(a[2], b[2], t)]

export const PISO = 547          // piso de la sala (umbral de la puerta)
export const BORDE = 568         // borde del palco: tapa los pies de quien está junto a los asientos
export const HOJA_Y = [497.5, 544.5]
const ABAJO = 569.5              // pies de quien está abajo, junto a los asientos
const VEL = 23                   // px por segundo (~0,9 m/s: caminar tranquilo)
const yDentro = (z) => PISO + 2.6 * z
const sDentro = (z) => 1 - 0.13 * z

/* Hoja de la puerta que usan para salir (medida en la imagen): x de la hoja con su
   parante (el borde que se mueve), bisagra y el vidrio de la hoja (para la abertura).
   En los palcos 2, 3 y 9 los asientos del vecino tapan la hoja derecha: salen por la izquierda. */
const PUERTAS = [
  { hoja: [197, 219.5], bis: 'der', vidrio: [201, 219] },
  { hoja: [379.5, 401.5], bis: 'izq', vidrio: [380, 397.5] },
  { hoja: [585.5, 608.5], bis: 'izq', vidrio: [586, 604.5] },
  { hoja: [770, 793.5], bis: 'der', vidrio: [774.5, 793] },
  { hoja: [960, 982.5], bis: 'der', vidrio: [964.5, 982.5] },
  { hoja: [1158, 1178.5], bis: 'der', vidrio: [1161.5, 1178.5] },
  { hoja: [1339, 1363.5], bis: 'der', vidrio: [1343.5, 1363.5] },
  { hoja: [1546, 1567.5], bis: 'der', vidrio: [1550.5, 1567.5] },
  { hoja: [1727.5, 1751.5], bis: 'izq', vidrio: [1727.5, 1745.5] },
  null,   // la del palco 10 queda en el borde de la imagen
]

export const GEO = BASE.map((p, i) => {
  const [pi, , pd] = p.puerta
  const prev = BASE[i - 1]
  const sala = prev && prev.puerta[2] - p.L > 3 ? prev.puerta[2] : p.L
  const a = ASIENTOS[i], vecino = ASIENTOS[i + 1]
  const n = a.e.length - 1
  const puerta = PUERTAS[i]
  return {
    dentro: [sala + 1.5, pd - 1.5],                 // recorte de la sala
    a: sala + 10, b: pi - 8,                         // donde se mueven (x 0 … 1)
    puerta,
    xd: puerta && (puerta.vidrio[0] + puerta.vidrio[1]) / 2,   // por dónde cruzan la puerta
    xp: (a.der.at(-1)[0] + (vecino ? vecino.izq.at(-1)[0] : pd)) / 2,   // pie de la escalera
    asiento: (a.e[n - 1] + a.e[n]) / 2,             // silla junto al pasillo
  }
})

// ---------- ropa (alto en px del fotograma, de pie junto al vidrio)
const L = (o) => vestir(o)
const LOOK = {
  ejecutivo: L({ alto: 44, piel: '#d7a98a', pelo: '#2a1f1a', peinado: 'corto', torso: '#1f2a3d', camisa: '#eef1f3', corbata: '#7d1d2c', pantalon: '#1c2230', zapatos: '#121212' }),
  vestidoVerde: L({ alto: 41, mujer: true, piel: '#e3bc9c', pelo: '#2b1c15', peinado: 'largo', torso: '#1f5a47', falda: '#1f5a47', piernas: '#d2a88a', zapatos: '#1a1a1a', cortas: true }),
  celeste: L({ alto: 43.5, piel: '#b98361', pelo: '#1a1410', peinado: 'corto', torso: '#a9c3dc', pantalon: '#c8b998', zapatos: '#5a3a24' }),
  canoso: L({ alto: 43, piel: '#e0b89a', pelo: '#a8a8a6', peinado: 'corto', torso: '#3a3c40', camisa: '#ffffff', corbata: '#24344f', pantalon: '#2d2f33', zapatos: '#151515', ancho: 1.06 }),
  crema: L({ alto: 40.5, mujer: true, piel: '#c8916b', pelo: '#3a271c', peinado: 'cola', torso: '#efe6d6', pantalon: '#202124', zapatos: '#2a2020' }),
  mozo: L({ alto: 43.5, piel: '#a8724f', pelo: '#141010', peinado: 'corto', torso: '#16181a', mangas: '#efefef', camisa: '#f2f2f2', corbata: '#0d0d0d', pantalon: '#141618', zapatos: '#0c0c0c', ancho: 0.95 }),
  granate: L({ alto: 44.5, piel: '#c58f6b', pelo: '#211813', peinado: 'corto', torso: '#7a1e2e', cortas: true, pantalon: '#3a4a66', zapatos: '#e6e6e6' }),
  rubia: L({ alto: 41.5, mujer: true, piel: '#ecc9ad', pelo: '#c9a56b', peinado: 'melena', torso: '#26324a', camisa: '#f4f4f4', pantalon: '#26324a', zapatos: '#1b1b1b' }),
  sueter: L({ alto: 44, piel: '#8d5a3b', pelo: '#120e0c', peinado: 'calvo', torso: '#8a8d91', pantalon: '#2b2d31', zapatos: '#191919', ancho: 1.08 }),
  vinoMono: L({ alto: 41, mujer: true, piel: '#a86f4c', pelo: '#16100d', peinado: 'moño', torso: '#5c1424', falda: '#5c1424', piernas: '#94603f', zapatos: '#140d0d', cortas: true }),
  blanca: L({ alto: 43, piel: '#d9ae8c', pelo: '#3d2b1f', peinado: 'corto', torso: '#f1f1ee', pantalon: '#2a3140', zapatos: '#202020' }),
  polo: L({ alto: 43.5, piel: '#b07b56', pelo: '#2a1d14', peinado: 'corto', torso: '#2f5d4a', cortas: true, pantalon: '#c7b99a', zapatos: '#4a3424' }),
  abrigoRojo: L({ alto: 41, mujer: true, piel: '#e6c3a6', pelo: '#5a3a22', peinado: 'largo', torso: '#8e2a2a', pantalon: '#1d1f24', zapatos: '#151515' }),
  nino: L({ alto: 29, piel: '#d6a582', pelo: '#3b2a1e', peinado: 'corto', torso: '#e3b23c', cortas: true, pantalon: '#3b4f7a', zapatos: '#f0f0f0', cabeza: 1.28, ancho: 0.92 }),
  guardia: L({ alto: 45, piel: '#9a6646', pelo: '#0f0c0a', peinado: 'corto', torso: '#25282c', camisa: '#e9e9e9', corbata: '#c99a12', pantalon: '#1d2024', zapatos: '#0d0d0d', ancho: 1.1 }),
  beige: L({ alto: 44, piel: '#e2b796', pelo: '#6b4a2f', peinado: 'corto', torso: '#b49c7a', camisa: '#ffffff', pantalon: '#a8906e', zapatos: '#3a2a1c' }),
  negro: L({ alto: 40.5, mujer: true, piel: '#d4a07a', pelo: '#1d1411', peinado: 'largo', torso: '#18191b', falda: '#18191b', piernas: '#bf8e6a', zapatos: '#0f0f0f', cortas: true }),
  azul: L({ alto: 44, piel: '#c99472', pelo: '#151110', peinado: 'corto', torso: '#3d5f8f', pantalon: '#2a2a2c', zapatos: '#141414' }),
  blusa: L({ alto: 40, mujer: true, piel: '#9a6543', pelo: '#0f0b09', peinado: 'cola', torso: '#f3f3f1', pantalon: '#4b5568', zapatos: '#e0e0e0' }),
  cuero: L({ alto: 44.5, piel: '#e5bf9f', pelo: '#2b211b', peinado: 'corto', torso: '#3b2a22', camisa: '#d9d9d9', pantalon: '#202226', zapatos: '#141414' }),
  camisaNegra: L({ alto: 43.5, piel: '#c08a66', pelo: '#1c1512', peinado: 'corto', torso: '#1f2022', pantalon: '#5b5f66', zapatos: '#151515' }),
  celesteM: L({ alto: 41.5, mujer: true, piel: '#dcb090', pelo: '#4a3020', peinado: 'melena', torso: '#7fa7c9', pantalon: '#2c2f36', zapatos: '#1a1a1a' }),
  mostaza: L({ alto: 41, mujer: true, piel: '#b57f5a', pelo: '#2b1b12', peinado: 'largo', torso: '#c9a03f', falda: '#c9a03f', piernas: '#a5704e', zapatos: '#2a1d12', cortas: true }),
  ejecutivoGris: L({ alto: 44, piel: '#e0b393', pelo: '#3a2d24', peinado: 'corto', torso: '#4a4f57', camisa: '#e9edf1', corbata: '#1d3b6e', pantalon: '#3f444c', zapatos: '#141414' }),
  turquesa: L({ alto: 41, mujer: true, piel: '#d9a982', pelo: '#1e1612', peinado: 'largo', torso: '#1c8c8c', pantalon: '#e9e4da', zapatos: '#c9b49a' }),
  voluntario: L({ alto: 43, piel: '#b9805a', pelo: '#15100c', peinado: 'corto', torso: '#2b9bea', cortas: true, pantalon: '#2b3444', zapatos: '#f2f2f2' }),
  voluntaria: L({ alto: 40.5, mujer: true, piel: '#c48a62', pelo: '#2a1a10', peinado: 'cola', torso: '#2b9bea', cortas: true, pantalon: '#3a4256', zapatos: '#f0f0f0' }),
  deportivo: L({ alto: 44, piel: '#d8a27c', pelo: '#2a2018', peinado: 'calvo', torso: '#5a5f66', pantalon: '#25272b', zapatos: '#e8e8e8', ancho: 1.05 }),
  rojoClaro: L({ alto: 43.5, piel: '#a87150', pelo: '#100c0a', peinado: 'corto', torso: '#c0392b', pantalon: '#c9bfa8', zapatos: '#3a2a1c' }),
  hinchaAzul: L({ alto: 44, piel: '#c99472', pelo: '#1a120e', peinado: 'corto', torso: '#3b4bff', cortas: true, pantalon: '#e9e9e9', zapatos: '#111111' }),
  hinchaBlanca: L({ alto: 41, mujer: true, piel: '#e6c1a3', pelo: '#3b2618', peinado: 'melena', torso: '#f4f4f4', cortas: true, pantalon: '#3b4bff', zapatos: '#f4f4f4' }),
  nina: L({ alto: 28, mujer: true, piel: '#d29d78', pelo: '#2c1d14', peinado: 'cola', torso: '#3b4bff', cortas: true, pantalon: '#1f2a44', zapatos: '#f0f0f0', cabeza: 1.28, ancho: 0.9 }),
  abuela: L({ alto: 39.5, mujer: true, piel: '#e2b99b', pelo: '#cfcfcf', peinado: 'moño', torso: '#6b4a6b', falda: '#3a2f3a', piernas: '#c9a283', zapatos: '#2a2020' }),
  moza: L({ alto: 41, mujer: true, piel: '#b07651', pelo: '#140f0c', peinado: 'moño', torso: '#16181a', mangas: '#efefef', camisa: '#f2f2f2', pantalon: '#141618', zapatos: '#0c0c0c' }),
  floreada: L({ alto: 41, mujer: true, piel: '#d7a985', pelo: '#4b2e1c', peinado: 'largo', torso: '#e07a5f', falda: '#e07a5f', piernas: '#c7966f', zapatos: '#f2e7da', cortas: true }),
  lino: L({ alto: 44, piel: '#c58b63', pelo: '#2b1d14', peinado: 'corto', torso: '#e8dfcf', pantalon: '#3c4a5c', zapatos: '#5a3a24' }),
  mozoBlanco: L({ alto: 43.5, piel: '#9c6a48', pelo: '#0e0b09', peinado: 'corto', torso: '#f1f1ee', pantalon: '#1b1d20', zapatos: '#0c0c0c', ancho: 0.95 }),
}

/* ---------- Escenas: cada palco con su gente y su rutina (palcos 1 a 10) ----------
   Solo se usan en los palcos CON cliente (data/clientes.js): los libres ("Disponible")
   quedan vacíos y se llenan solos cuando se les asigna un cliente.
   ini: [x, z, mira°] · manos: postura cuando escucha o mira ('copa', 'bolsillos',
   'espalda', 'cruzados') · solo: qué hace si se queda sin con quién conversar
   · lado: corrimiento abajo en la escalera (si bajan dos)
   · sincro: los que van juntos (misma rutina de igual largo, sin desfasarse nunca) */
const ESCENAS = [
  // 1 · tres conversando; uno sale a sacar una foto de la cancha y vuelve
  [
    { look: LOOK.ejecutivo, ini: [0.2, 0.35, 75], manos: 'bolsillos', pasos: [['estar', 60, 'charla:a']] },
    { look: LOOK.vestidoVerde, ini: [0.36, 0.42, -80], manos: 'copa', pasos: [['estar', 60, 'charla:a']] },
    { look: LOOK.celeste, ini: [0.8, 0.18, -15], pasos: [
      ['estar', 5, 'celular'], ['ir', 0.55, 0.22], ['estar', 7, 'charla:a', -110], ['salir'],
      ['afuera', 4.5, 'foto'], ['afuera', 6, 'mira', -10], ['entrar', 0.72, 0.3], ['estar', 4, 'mira', 10]] },
  ],
  // 2 · un señor mirando el partido; ella sale a sentarse un rato
  [
    { look: LOOK.canoso, ini: [0.3, 0.08, 0], manos: 'espalda', pasos: [
      ['estar', 11, 'mira'], ['ir', 0.48, 0.12], ['estar', 8, 'mira', 12], ['ir', 0.3, 0.08]] },
    { look: LOOK.crema, ini: [0.75, 0.4, -100], solo: 'celular', pasos: [
      ['estar', 3, 'celular'], ['salir'], ['sentarse', 16, 'mira'], ['entrar', 0.62, 0.45], ['estar', 7, 'celular', 170]] },
  ],
  // 3 · Prosegur: tres conversan y cada tanto brindan juntos; el mozo pasa con la bandeja; uno
  //     mira el partido, señala una jugada y aplaude; ella baja a sacarse una selfie y saluda
  [
    { look: LOOK.granate, ini: [0.17, 0.3, 70], manos: 'bolsillos', sincro: 'brindis3', desfase: 0, pasos: [
      ['estar', 15, 'charla:c'], ['estar', 4, 'brinda'], ['estar', 18, 'charla:c'], ['estar', 4, 'brinda'], ['estar', 12, 'charla:c']] },
    { look: LOOK.rubia, ini: [0.33, 0.32, -70], manos: 'copa', sincro: 'brindis3', desfase: 0, pasos: [
      ['estar', 15, 'charla:c'], ['estar', 4, 'brinda'], ['estar', 18, 'charla:c'], ['estar', 4, 'brinda'], ['estar', 12, 'charla:c']] },
    { look: LOOK.sueter, ini: [0.25, 0.64, 0], manos: 'cruzados', sincro: 'brindis3', desfase: 0, pasos: [
      ['estar', 15, 'charla:c'], ['estar', 4, 'brinda'], ['estar', 18, 'charla:c'], ['estar', 4, 'brinda'], ['estar', 12, 'charla:c']] },
    { look: LOOK.mozo, ini: [0.95, 0.15, -90], vel: 1.15, pasos: [
      ['ir', 0.47, 0.16, 'bandeja'], ['estar', 3.5, 'bandeja', -40], ['ir', 0.04, 0.22, 'bandeja'], ['estar', 2.5, 'bandeja', 180],
      ['ir', 0.95, 0.15, 'bandeja'], ['estar', 5, 'bandeja', 0]] },
    { look: LOOK.ejecutivoGris, ini: [0.62, 0.05, 0], manos: 'espalda', pasos: [
      ['estar', 7, 'mira'], ['estar', 2.8, 'señala'], ['estar', 4, 'mira', 15], ['estar', 2.2, 'aplaude'], ['estar', 6, 'reloj', -20],
      ['ir', 0.5, 0.07], ['estar', 8, 'mira'], ['ir', 0.62, 0.05]] },
    { look: LOOK.turquesa, ini: [0.86, 0.5, -90], solo: 'celular', desfase: 11, pasos: [
      ['estar', 9, 'celular'], ['salir'], ['afuera', 2, 'mira'], ['afuera', 5, 'selfie', 175], ['afuera', 3, 'saluda', 165],
      ['entrar', 0.8, 0.52], ['estar', 6, 'celular', -90]] },
  ],
  // 4 · Techo Perú: uno camina hablando por teléfono; ella baja a sentarse; otro mira desde el
  //     fondo; dos voluntarios pegados al vidrio gritan el gol, aplauden y bailan
  [
    { look: LOOK.azul, ini: [0.2, 0.3, 90], pasos: [
      ['ir', 0.66, 0.25, 'llamada'], ['estar', 3, 'llamada', 25], ['ir', 0.24, 0.36, 'llamada'], ['estar', 4, 'llamada', -30]] },
    { look: LOOK.vinoMono, ini: [0.84, 0.2, 0], pasos: [
      ['estar', 2, 'mira'], ['salir'], ['afuera', 3, 'mira'], ['sentarse', 18, 'mira'], ['entrar', 0.55, 0.5], ['estar', 8, 'celular', 200]] },
    { look: LOOK.blanca, ini: [0.45, 0.75, 0], manos: 'copa', pasos: [
      ['estar', 12, 'mira'], ['ir', 0.6, 0.7], ['estar', 8, 'copa', -20], ['ir', 0.45, 0.75]] },
    { look: LOOK.voluntario, ini: [0.28, 0.04, 8], sincro: 'gol4', desfase: 3, pasos: [
      ['estar', 10, 'mira'], ['estar', 3.2, 'celebra'], ['estar', 2.5, 'aplaude'], ['estar', 12, 'mira'], ['estar', 2.2, 'señala'], ['estar', 8, 'mira']] },
    { look: LOOK.voluntaria, ini: [0.44, 0.05, -8], sincro: 'gol4', desfase: 3, pasos: [
      ['estar', 10, 'mira'], ['estar', 3.2, 'celebra'], ['estar', 2.5, 'aplaude'], ['estar', 7, 'mira'], ['estar', 4, 'baila'], ['estar', 11.2, 'mira']] },
  ],
  // 5 · Refuerza: dos conversan con un trago; ella mira la cancha pegada al vidrio; uno come algo
  //     al fondo, se estira y mira la hora; otro baja a aplaudir junto a los asientos
  [
    { look: LOOK.beige, ini: [0.27, 0.38, 75], manos: 'copa', pasos: [['estar', 60, 'charla:e']] },
    { look: LOOK.cuero, ini: [0.42, 0.4, -75], manos: 'bolsillos', pasos: [['estar', 60, 'charla:e']] },
    { look: LOOK.negro, ini: [0.73, 0.06, 0], manos: 'cruzados', pasos: [
      ['estar', 10, 'mira'], ['ir', 0.6, 0.24], ['estar', 7, 'celular', 175], ['ir', 0.73, 0.06]] },
    { look: LOOK.deportivo, ini: [0.1, 0.6, 30], pasos: [
      ['estar', 8, 'come'], ['ir', 0.2, 0.72], ['estar', 7, 'come', 10], ['estar', 3.2, 'estira'], ['ir', 0.1, 0.6], ['estar', 4, 'reloj']] },
    { look: LOOK.rojoClaro, ini: [0.92, 0.34, -90], desfase: 20, pasos: [
      ['estar', 12, 'mira', 0], ['salir'], ['afuera', 3, 'mira'], ['afuera', 2.6, 'aplaude'], ['afuera', 3.5, 'señala', -10],
      ['entrar', 0.9, 0.36], ['estar', 5, 'mira', -60]] },
  ],
  // 6 · Goalerz: él sale a sacar fotos y vuelve a la conversación; tres hinchas (una nena)
  //     celebran el gol saltando con los brazos arriba, aplauden, saludan y bailan
  [
    { look: LOOK.polo, ini: [0.58, 0.3, -80], pasos: [
      ['estar', 8, 'charla:f'], ['salir'], ['afuera', 4, 'foto'], ['afuera', 5, 'mira', 15], ['entrar', 0.5, 0.36],
      ['estar', 9, 'charla:f', -85], ['ir', 0.58, 0.3]] },
    { look: LOOK.abrigoRojo, ini: [0.36, 0.42, 70], manos: 'copa', solo: 'celular', pasos: [['estar', 45, 'charla:f']] },
    { look: LOOK.hinchaAzul, ini: [0.14, 0.06, 6], sincro: 'gol6', desfase: 7, pasos: [
      ['estar', 9, 'mira'], ['estar', 3.5, 'celebra'], ['estar', 2, 'aplaude'], ['estar', 10, 'mira'], ['estar', 2.4, 'señala'], ['estar', 6, 'mira'],
      ['estar', 3, 'aplaude'], ['estar', 5, 'mira']] },
    { look: LOOK.hinchaBlanca, ini: [0.3, 0.08, -4], sincro: 'gol6', desfase: 7, pasos: [
      ['estar', 9, 'mira'], ['estar', 3.5, 'celebra'], ['estar', 2, 'aplaude'], ['estar', 10, 'mira'], ['estar', 3, 'saluda'], ['estar', 5.4, 'mira'],
      ['estar', 4, 'baila'], ['estar', 4, 'mira']] },
    { look: LOOK.nina, ini: [0.22, 0.02, 0], sincro: 'gol6', desfase: 7, pasos: [
      ['estar', 9, 'mira'], ['estar', 3.5, 'celebra'], ['estar', 2, 'celebra'], ['estar', 10, 'mira'], ['estar', 3, 'aplaude'], ['estar', 13.4, 'mira']] },
  ],
  // 7 · Grupo Man Pan: mamá e hijo bajan juntos a ver el partido; la abuela conversa y come un
  //     pan; la moza pasa con la bandeja
  [
    { look: LOOK.blusa, ini: [0.68, 0.28, 0], lado: -5, sincro: 'mamá', desfase: 2, pasos: [
      ['estar', 4, 'mira'], ['salir'], ['afuera', 8, 'mira'], ['entrar', 0.6, 0.34], ['estar', 6, 'charla:g', -100]] },
    { look: LOOK.nino, ini: [0.76, 0.33, 0], lado: 7, sincro: 'mamá', desfase: 2, pasos: [
      ['estar', 5, 'mira'], ['salir'], ['afuera', 3, 'mira'], ['afuera', 2.5, 'celebra'], ['afuera', 1.5, 'saluda', 170], ['entrar', 0.68, 0.42], ['estar', 5.4, 'mira', -60]] },
    { look: LOOK.camisaNegra, ini: [0.24, 0.36, 65], manos: 'bolsillos', solo: 'mira', pasos: [['estar', 40, 'charla:g']] },
    { look: LOOK.abuela, ini: [0.4, 0.42, -65], solo: 'mira', pasos: [
      ['estar', 14, 'charla:g'], ['estar', 6, 'come', -40], ['estar', 14, 'charla:g'], ['estar', 3.5, 'saluda', 10]] },
    { look: LOOK.moza, ini: [0.96, 0.18, -90], vel: 1.1, desfase: 9, pasos: [
      ['ir', 0.12, 0.2, 'bandeja'], ['estar', 3, 'bandeja', 60], ['ir', 0.55, 0.62, 'bandeja'], ['estar', 2.5, 'bandeja', 160],
      ['ir', 0.96, 0.18, 'bandeja'], ['estar', 8, 'bandeja', 0]] },
  ],
  // 8 · Choza Náutica: el de seguridad recorre el palco; dos conversan; una pareja se saca una
  //     selfie de espaldas a la cancha y baila; el mozo atiende con la bandeja
  [
    { look: LOOK.guardia, ini: [0.88, 0.16, 0], manos: 'cruzados', pasos: [
      ['estar', 14, 'mira'], ['ir', 0.2, 0.2], ['estar', 5, 'mira', 10], ['ir', 0.88, 0.16], ['estar', 6, 'mira', -20]] },
    { look: LOOK.celesteM, ini: [0.42, 0.5, 70], manos: 'copa', pasos: [['estar', 60, 'charla:h']] },
    { look: LOOK.blanca, ini: [0.56, 0.47, -70], manos: 'bolsillos', pasos: [['estar', 60, 'charla:h']] },
    { look: LOOK.floreada, ini: [0.6, 0.03, 0], sincro: 'pareja8', desfase: 5, pasos: [
      ['estar', 6, 'mira'], ['estar', 4.5, 'selfie', 170], ['estar', 8, 'mira'], ['estar', 5, 'baila'], ['estar', 7, 'mira']] },
    { look: LOOK.lino, ini: [0.7, 0.04, 0], sincro: 'pareja8', desfase: 5, manos: 'bolsillos', pasos: [
      ['estar', 6, 'mira'], ['estar', 4.5, 'pose', -170], ['estar', 8, 'mira'], ['estar', 5, 'baila'], ['estar', 7, 'mira']] },
    { look: LOOK.mozoBlanco, ini: [0.04, 0.55, 90], vel: 1.1, desfase: 4, pasos: [
      ['ir', 0.4, 0.66, 'bandeja'], ['estar', 3, 'bandeja', 180], ['ir', 0.28, 0.32, 'bandeja'], ['estar', 2.5, 'bandeja', -60],
      ['ir', 0.04, 0.55, 'bandeja'], ['estar', 6, 'bandeja', 90]] },
  ],
  // 9 · ella sale y se queda sentada con el celular; él camina hablando por teléfono
  [
    { look: LOOK.mostaza, ini: [0.5, 0.3, 0], pasos: [
      ['estar', 3, 'mira'], ['salir'], ['sentarse', 22, 'celular'], ['entrar', 0.45, 0.35], ['estar', 5, 'mira', 0]] },
    { look: LOOK.camisaNegra, ini: [0.15, 0.5, 90], pasos: [
      ['ir', 0.55, 0.56, 'llamada'], ['estar', 4, 'llamada', 0], ['ir', 0.15, 0.5, 'llamada'], ['estar', 3, 'llamada', 180]] },
  ],
  // 10 · dos conversan; un tercero se acerca un rato
  [
    { look: LOOK.cuero, ini: [0.22, 0.3, 75], manos: 'bolsillos', pasos: [['estar', 60, 'charla:j']] },
    { look: LOOK.crema, ini: [0.38, 0.36, -75], manos: 'copa', pasos: [['estar', 60, 'charla:j']] },
    { look: LOOK.sueter, ini: [0.85, 0.2, 0], manos: 'espalda', pasos: [
      ['estar', 9, 'mira'], ['ir', 0.5, 0.58], ['estar', 6, 'charla:j', -150], ['ir', 0.85, 0.2]] },
  ],
]

// ---------- velocidad con arranque y frenado suaves
function trapecio(t, dur, D, r) {
  const v = D / (dur - r)
  if (t <= 0) return { s: 0, w: 0 }
  if (t >= dur) return { s: D, w: 0 }
  if (t < r) return { s: (0.5 * v * t * t) / r, w: t / r }
  if (t > dur - r) { const q = dur - t; return { s: D - (0.5 * v * q * q) / r, w: q / r } }
  return { s: 0.5 * v * r + v * (t - r), w: 1 }
}
// cuándo se llega a la distancia d en un trapecio
function tiempoEn(d, dur, D, r) {
  const v = D / (dur - r)
  if (d <= 0.5 * v * r) return Math.sqrt((2 * d * r) / v)
  return r + (d - 0.5 * v * r) / v
}

// ---------- arma la rutina de una persona: tramos con su duración y cómo evaluarlos
function compilar(palco, A) {
  const G = GEO[palco]
  const X = (r) => G.a + r * (G.b - G.a)
  const zancada = 0.42 * A.look.alto
  const vel = VEL * (A.vel || 1) * (A.look.alto < 35 ? 0.92 : 1)
  const ini = { x: X(A.ini[0]), z: A.ini[1], yaw: rad(A.ini[2] ?? 0), afuera: false, fase: 0 }
  let st = { ...ini }
  const segs = []
  let t = 0
  const push = (seg) => { seg.t0 = t; segs.push(seg); t += seg.dur; st = seg.hasta }

  const ir = (x1, z1, acc) => {
    const s0 = { ...st }
    const dx = x1 - s0.x, dz = z1 - s0.z
    const D = Math.hypot(dx, dz * 100)
    if (D < 0.5) return
    let yw = Math.atan2(dx, -dz * 100)
    if (Math.abs(yw) <= PI / 2) yw = Math.sign(yw || 1) * Math.min(Math.abs(yw), 1.3)   // de costado, un poco hacia la cámara
    const r = Math.min(0.45, D / vel / 2)
    const dur = D / vel + r
    push({ tipo: 'ir', dur, acc, eval: (τ) => {
      const { s, w } = trapecio(τ, dur, D, r)
      const k = s / D, z = s0.z + dz * k
      return { lugar: 'dentro', x: s0.x + dx * k, z, y: yDentro(z), s: sDentro(z), yaw: girar(s0.yaw, yw, suave(τ / 0.4)),
        anda: w, fase: s0.fase + (s * PI) / zancada }
    }, hasta: { ...s0, x: x1, z: z1, yaw: yw, fase: s0.fase + (D * PI) / zancada } })
  }

  const estar = (dur, acc, yawG) => {
    const s0 = { ...st }
    const y1 = yawG == null ? s0.yaw : rad(yawG)
    push({ tipo: 'estar', dur, acc, eval: (τ) => ({
      lugar: s0.afuera ? 'afuera' : 'dentro', x: s0.x, z: s0.afuera ? -1 : s0.z,
      y: s0.afuera ? s0.y : yDentro(s0.z), s: s0.afuera ? s0.s : sDentro(s0.z),
      yaw: girar(s0.yaw, y1, suave(τ / 0.55)), anda: 0, fase: s0.fase,
    }), hasta: { ...s0, yaw: y1 } })
  }

  const salir = () => {
    ir(G.xd, 0.06)
    estar(0.01)
    const s0 = { ...st }
    const xd = G.xd, xp = G.xp + (A.lado || 0)
    const z0 = 0.06, y0 = yDentro(z0), sc0 = sDentro(z0)
    const D1 = 14, D2 = Math.hypot(xp - xd, 30), D = D1 + D2
    const T0 = 0.6, r = 0.35, Tw = D / vel + r, dur = T0 + Tw + 0.25
    const tCierra = T0 + tiempoEn(D1 + 8, Tw, D, r)
    push({ tipo: 'salir', dur, eval: (τ) => {
      const o = suave((τ - 0.25) / 0.6) * (1 - suave((τ - tCierra) / 0.8))
      let x = xd, y = y0, s = sc0, w = 0, fase = s0.fase, lugar = τ < 0.25 ? 'dentro' : 'puerta', g = 1 - o
      if (τ >= T0) {
        const m = trapecio(τ - T0, Tw, D, r)
        w = m.w; fase = s0.fase + (m.s * PI) / zancada
        if (m.s < D1) { const k = m.s / D1; y = mezcla(y0, PISO + 1, k); s = mezcla(sc0, 1, k) }
        else {
          const k = (m.s - D1) / D2
          x = mezcla(xd, xp, k); y = mezcla(PISO + 1, ABAJO, k); s = mezcla(1, 1.055, k); lugar = 'afuera'
        }
        if (m.s > D1 * 0.5) g = 0
      }
      const yaw = girar(s0.yaw, 0, suave(τ / 0.45)) + 0.1 * Math.sin(fase) * w
      return { lugar, x, y, s, z: lugar === 'dentro' ? z0 : -1, yaw, anda: w, fase, g, puerta: o }
    }, hasta: { ...s0, x: xp, y: ABAJO, s: 1.055, yaw: 0, afuera: true, fase: s0.fase + (D * PI) / zancada } })
  }

  const entrar = (xr, zr) => {
    const s0 = { ...st }
    const xd = G.xd, xp = s0.x
    const xin = xd - 26, zin = 0.3
    const D2 = Math.hypot(xp - xd, 30), D1 = 14, D3 = Math.hypot(xin - xd, (zin - 0.06) * 100), D = D2 + D1 + D3
    const T0 = 0.45, r = 0.4, Tw = D / vel + r, dur = T0 + Tw
    const tLlega = T0 + tiempoEn(D2 - 4, Tw, D, r)       // llega arriba: la puerta ya está abierta
    const tCierra = T0 + tiempoEn(D2 + D1 + 10, Tw, D, r) // ya pasó la hoja: se cierra
    const ywIn = Math.atan2(xin - xd, -(zin - 0.06) * 100)
    push({ tipo: 'entrar', dur, eval: (τ) => {
      const o = suave((τ - (tLlega - 0.6)) / 0.6) * (1 - suave((τ - tCierra) / 0.75))
      let x = xp, y = ABAJO, s = 1.055, w = 0, fase = s0.fase, lugar = 'afuera', z = -1, g = 0
      let yaw = girar(s0.yaw, PI, suave(τ / 0.45))
      if (τ >= T0) {
        const m = trapecio(τ - T0, Tw, D, r)
        w = m.w; fase = s0.fase + (m.s * PI) / zancada
        if (m.s < D2) { const k = m.s / D2; x = mezcla(xp, xd, k); y = mezcla(ABAJO, PISO + 1, k); s = mezcla(1.055, 1, k) }
        else if (m.s < D2 + D1) {
          const k = (m.s - D2) / D1
          x = xd; z = 0.06 * k; y = mezcla(PISO + 1, yDentro(0.06), k); s = mezcla(1, sDentro(0.06), k); lugar = 'puerta'
          if (k > 0.5) g = 1 - o
        } else {
          const k = (m.s - D2 - D1) / D3
          x = mezcla(xd, xin, k); z = mezcla(0.06, zin, k); y = yDentro(z); s = sDentro(z)
          lugar = τ < tCierra + 0.75 ? 'puerta' : 'dentro'; g = 1 - o
          yaw = girar(PI, ywIn, suave(k * 2))
        }
      }
      return { lugar, x, y, s, z, yaw, anda: w, fase, g, puerta: o }
    }, hasta: { ...s0, x: xin, z: zin, yaw: ywIn, afuera: false, fase: s0.fase + (D * PI) / zancada } })
    if (xr != null) ir(X(xr), zr)
  }

  const sentarse = (seg, acc) => {
    const s0 = { ...st }
    const xs = G.asiento, dx = xs - s0.x, D = Math.abs(dx), sg = Math.sign(dx) || -1
    const r = 0.35, tw = D / vel + r
    const yw = sg * 1.3
    const t1 = tw, t2 = t1 + 0.5, t3 = t2 + 0.95, t4 = t3 + seg, t5 = t4 + 0.9, t6 = t5 + 0.45, t7 = t6 + tw
    const pasos = (D * PI) / zancada
    push({ tipo: 'sentarse', dur: t7, acc, eval: (τ) => {
      let x = xs, w = 0, fase = s0.fase + pasos, yaw = 0, sd = 0
      if (τ < t1) { const m = trapecio(τ, tw, D, r); x = s0.x + sg * m.s; w = m.w; fase = s0.fase + (m.s * PI) / zancada; yaw = girar(s0.yaw, yw, suave(τ / 0.35)) }
      else if (τ < t2) yaw = girar(yw, 0, suave((τ - t1) / 0.5))
      else if (τ < t5) sd = τ < t3 ? suave((τ - t2) / 0.95) : τ < t4 ? 1 : 1 - suave((τ - t4) / 0.9)
      else if (τ < t6) yaw = girar(0, -yw, suave((τ - t5) / 0.45))
      else { const m = trapecio(τ - t6, tw, D, r); x = xs - sg * m.s; w = m.w; yaw = -yw; fase = s0.fase + pasos + (m.s * PI) / zancada }
      return { lugar: 'afuera', x, y: ABAJO, s: s0.s, z: -1, yaw, anda: w, fase, sentado: sd, sentadoAcc: τ >= t2 && τ < t5 }
    }, hasta: { ...s0, yaw: -yw, fase: s0.fase + 2 * pasos } })
  }

  for (const p of A.pasos) {
    const [k, ...a] = p
    if (k === 'ir') ir(X(a[0]), a[1], a[2])
    else if (k === 'estar' || k === 'afuera') estar(a[0], a[1], a[2])
    else if (k === 'salir') salir()
    else if (k === 'sentarse') sentarse(a[0], a[1])
    else if (k === 'entrar') entrar(a[0], a[1])
  }
  // vuelve al principio para que la rutina no salte al repetirse
  if (st.afuera) entrar()
  ir(ini.x, ini.z)
  if (Math.abs(angDif(st.yaw, ini.yaw)) > 0.05) estar(0.7, null, A.ini[2] ?? 0)
  return { segs, total: t }
}

// ---------- conversaciones: quién habla en cada momento (turnos de largo variado)
function azar(seed) {
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const TURNOS = {}
function turnos(g) {
  if (TURNOS[g]) return TURNOS[g]
  const rnd = azar([...g].reduce((h, c) => h * 31 + c.charCodeAt(0), 7))
  const lista = []
  let t = 0
  for (let i = 0; i < 36; i++) { const d = 2.4 + rnd() * 3.8; lista.push({ t0: t, d, risa: rnd() < 0.22 }); t += d }
  return (TURNOS[g] = { lista, total: t })
}

// ---------- manos y cabeza según lo que hace
const MANOS = {
  relax: [[0.14, 0.45, 0.03], [-0.14, 0.45, 0.03]],
  bolsillos: [[0.118, 0.535, 0.03], [-0.118, 0.535, 0.03]],
  espalda: [[0.035, 0.535, -0.085], [-0.035, 0.535, -0.085]],
  cruzados: [[-0.075, 0.69, 0.1], [0.08, 0.705, 0.112]],
  regazo: [[0.085, 0.5, 0.2], [-0.085, 0.5, 0.2]],
}
const COPA = [0.05, 0.69, 0.15], SORBO = [0.02, 0.905, 0.075]

function columpio(b, sig) {
  const p = b.fase + (sig > 0 ? 0 : PI), s = -Math.sin(p)
  return [sig * 0.14, 0.45 + 0.035 * Math.abs(s), 0.03 + 0.13 * s]
}

function postura(nombre, A, b, t, info, tr) {
  const s = A.semilla
  const o = { cabeceo: 0, giro: 0, ladeo: 0, objetos: [null, null] }
  const quieto = 1 - b.anda
  o.vaiven = 0.012 * Math.sin(0.37 * t + s * 40) * quieto
  o.apoyo = Math.abs(o.vaiven) > 0.004 ? Math.sign(o.vaiven) : 0
  o.resp = 0.0035 * Math.sin(1.5 * t + s * 9)
  const sentado = (b.sentado || 0) > 0.5

  // postura de base: sus manos cuando escucha o mira (con el trago en la mano si tiene)
  const base = (cual) => {
    if (sentado) return [MANOS.regazo[0], MANOS.regazo[1]]
    if (cual === 'copa') {
      const c = (t + s * 31) % 11, k = c < 1.7 ? suave(c / 0.5) * (1 - suave((c - 1.15) / 0.55)) : 0
      o.objetos[0] = 'copa'; o.cabeceo -= 0.18 * k
      return [mezclaV(COPA, SORBO, k), MANOS.relax[1]]
    }
    return [...(MANOS[cual] || MANOS.relax)]
  }
  let [R, Lm] = base(A.manos)
  if (b.anda > 0.01) { R = mezclaV(R, columpio(b, 1), b.anda); Lm = mezclaV(Lm, columpio(b, -1), b.anda); if (A.manos === 'copa') R = COPA }

  if (nombre === 'mira') {
    o.giro = 0.3 * Math.sin(0.21 * t + s * 20) + 0.08 * ruido(0.4 * t, s)
    o.cabeceo += 0.1
  } else if (nombre === 'copa') {
    ;[R] = base('copa')
  } else if (nombre === 'celular') {
    R = sentado ? [0.02, 0.6, 0.22] : [0.022, 0.715, 0.16]
    Lm = sentado ? [-0.02, 0.6, 0.21] : [-0.028, 0.705, 0.155]
    R = [R[0], R[1] + 0.006 * Math.max(0, Math.sin(6 * t + s)), R[2]]
    o.objetos = ['celular', null]; o.cabeceo = 0.34 + 0.04 * ruido(0.3 * t, s)
  } else if (nombre === 'llamada') {
    R = [0.062, 0.915, 0.015]; o.objetos = ['celular', null]
    if (b.anda < 0.5) Lm = mezclaV(Lm, [-0.1 + 0.03 * ruido(1.4 * t, s), 0.63 + 0.05 * ruido(1.7 * t, s + 1), 0.16], 0.5 + 0.5 * Math.sin(0.5 * t + s * 5))
    o.cabeceo = 0.07 + 0.05 * ruido(0.6 * t, s); o.giro = 0.22 * ruido(0.35 * t, s + 2); o.ladeo = 0.08
  } else if (nombre === 'foto') {
    const c = (t + s * 7) % 6.5, k = suave(c / 0.6) * (1 - suave((c - 4) / 0.7))
    R = mezclaV(MANOS.relax[0], [0.03, 0.935, 0.24], k); Lm = mezclaV(MANOS.relax[1], [-0.03, 0.935, 0.24], k)
    o.objetos = ['celular', null]; o.cabeceo = 0.05 + 0.1 * (1 - k)
  } else if (nombre === 'bandeja') {
    Lm = [-0.13, 0.79, 0.14]; o.objetos = [null, 'bandeja']
    if (b.anda < 0.01) R = MANOS.espalda[0]
  } else if (nombre === 'aplaude') {   // aplausos: las palmas se juntan delante del pecho
    const c = 0.5 + 0.5 * Math.cos(2 * PI * 2.6 * t + s * 3)
    R = [0.022 + 0.05 * c, 0.74, 0.2]; Lm = [-0.022 - 0.05 * c, 0.74, 0.2]
    o.cabeceo = 0.02
  } else if (nombre === 'celebra') {   // ¡gol!: brazos arriba, puños que suben y bajan, saltitos
    const f = Math.abs(Math.sin(PI * 2.1 * t + s * 2))
    R = [0.17, 1.05 + 0.07 * f, 0.06]; Lm = [-0.17, 1.05 + 0.07 * (1 - f * 0.6), 0.06]
    o.salto = 0.035 * f; o.cabeceo = -0.18
  } else if (nombre === 'saluda') {   // saluda con la mano en alto
    R = [0.2 + 0.05 * Math.sin(2 * PI * 1.8 * t + s), 1.0, 0.08]
    o.cabeceo = -0.05
  } else if (nombre === 'señala') {   // señala una jugada en la cancha
    R = [0.09, 0.88, 0.36]; o.cabeceo = -0.04; o.giro = 0.12 + 0.05 * ruido(0.8 * t, s)
  } else if (nombre === 'selfie') {   // celular en alto, la cabeza inclinada
    R = [0.1, 0.98 + 0.01 * Math.sin(1.3 * t), 0.3]; Lm = [-0.12, 0.56, 0.02]
    o.objetos = ['celular', null]; o.cabeceo = -0.12; o.ladeo = 0.12
  } else if (nombre === 'pose') {     // posa para la selfie: mano en la cintura y la otra en alto
    R = [0.07, 0.94, 0.12]; Lm = [-0.12, 0.55, 0.02]; o.ladeo = -0.14; o.cabeceo = -0.1
  } else if (nombre === 'brinda') {   // todos levantan la copa a la vez (mismo tramo) y toman
    const k = tr ? suave(tr.τ / 0.7) * (1 - suave((tr.τ - tr.dur + 1.4) / 0.6)) : 0
    const sorbo = tr ? suave((tr.τ - tr.dur + 1.4) / 0.6) * (1 - suave((tr.τ - tr.dur + 0.6) / 0.5)) : 0
    R = mezclaV(mezclaV(COPA, [0.06, 1.0, 0.3], k), SORBO, sorbo); o.objetos[0] = 'copa'
    o.cabeceo = -0.1 * k - 0.18 * sorbo
  } else if (nombre === 'come') {     // plato en una mano; con la otra se lleva el pan a la boca
    Lm = [-0.05, 0.68, 0.2]; o.objetos = [null, 'plato']
    const c = (t + s * 13) % 4.2, k = c < 1.6 ? suave(c / 0.5) * (1 - suave((c - 1.0) / 0.5)) : 0
    R = mezclaV([0.0, 0.69, 0.22], [0.02, 0.9, 0.07], k); o.cabeceo = 0.2 - 0.25 * k
  } else if (nombre === 'reloj') {    // mira la hora
    Lm = [-0.01, 0.8, 0.22]; o.cabeceo = 0.32; o.giro = -0.18
  } else if (nombre === 'estira') {   // se estira con los brazos arriba
    const k = tr ? suave(tr.τ / 0.9) * (1 - suave((tr.τ - tr.dur + 0.9) / 0.8)) : 0
    R = mezclaV(R, [0.1, 1.14, -0.03], k); Lm = mezclaV(Lm, [-0.1, 1.14, -0.03], k); o.cabeceo = -0.2 * k
  } else if (nombre === 'baila') {    // se mueve al ritmo: cadera, brazos y rebote
    const b2 = Math.sin(2 * PI * 1.1 * t + s * 4)
    o.vaiven = 0.03 * b2; o.apoyo = Math.sign(b2); o.ladeo = 0.06 * b2
    R = [0.15, 0.76 + 0.06 * Math.sin(2 * PI * 2.2 * t), 0.14]; Lm = [-0.15, 0.76 + 0.06 * Math.sin(2 * PI * 2.2 * t + PI), 0.14]
    o.salto = 0.006 * Math.abs(Math.sin(2 * PI * 1.1 * t))
  } else if (nombre === 'charla' && info) {
    if (info.habla) {
      const n1 = ruido(1.6 * t, s), n2 = ruido(1.9 * t, s + 3), n3 = ruido(1.2 * t, s + 5)
      const gesto = [0.09 + 0.03 * n1, 0.665 + 0.06 * n2, 0.17 + 0.03 * n3]
      // gesticula con la mano libre (si tiene el trago en la derecha, con la izquierda)
      if (A.manos === 'copa') Lm = [-gesto[0], gesto[1], gesto[2]]
      else {
        R = gesto
        if (ruido(0.3 * t, s + 9) > 0.55) Lm = [-0.09 - 0.03 * n2, 0.66 + 0.05 * n1, 0.17]
      }
      o.cabeceo = 0.05 * Math.sin(6.3 * t) * (0.5 + 0.5 * Math.sin(1.1 * t + s))
    } else {
      o.cabeceo += 0.13 * Math.pow(Math.max(0, Math.sin(2.2 * t + s * 10)), 8)
    }
    o.giro = info.giro
    if (info.risa) { o.cabeceo = -0.2; o.resp += 0.006 * Math.sin(28 * t) }
  }
  o.manos = [R, Lm]
  return o
}

// ---------- la escena completa
const ACTORES = []
ESCENAS.forEach((lista, palco) => CLIENTES[palco] && lista.forEach((A, i) => {
  const id = ACTORES.length
  const actor = { ...A, id, palco, semilla: ((id * 0.618034) % 1) + 0.05, desfase: A.desfase ?? (i * 4.3 + palco * 1.7) }
  Object.assign(actor, compilar(palco, actor))
  ACTORES.push(actor)
}))
// los que van juntos: la rutina más corta espera al final hasta igualar a la más larga
const SINCRO = {}
ACTORES.forEach((A) => { if (A.sincro) (SINCRO[A.sincro] ||= []).push(A) })
Object.values(SINCRO).forEach((g) => {
  const total = Math.max(...g.map((A) => A.total))
  g.forEach((A) => {
    const extra = total - A.total
    if (extra < 0.01) return
    const ult = A.segs.at(-1), fin = ult.eval(ult.dur)
    A.segs.push({ tipo: 'estar', t0: A.total, dur: extra, acc: null, eval: () => ({ ...fin, anda: 0 }) })
    A.total = total
  })
})

function tramo(A, T) {
  const t = (((T + A.desfase) % A.total) + A.total) % A.total
  let k = A.segs.length - 1
  for (let i = 0; i < A.segs.length; i++) if (t < A.segs[i].t0 + A.segs[i].dur) { k = i; break }
  return { k, τ: t - A.segs[k].t0 }
}

// Devuelve todas las personas con su pose en el tiempo T (segundos) y cuánto está abierta cada puerta
export function escena(T) {
  const base = ACTORES.map((A) => {
    const { k, τ } = tramo(A, T)
    const seg = A.segs[k]
    return { A, k, τ, seg, b: seg.eval(τ) }
  })
  // conversaciones: quiénes están y quién habla
  const grupos = {}
  for (const e of base) {
    const [n, g] = (e.seg.acc || '').split(':')
    if (n === 'charla' && e.b.lugar === 'dentro') (grupos[g] ||= []).push(e)
  }
  const habla = {}
  for (const g in grupos) {
    const m = grupos[g]
    if (m.length < 2) continue
    const tu = turnos(g), t = T % tu.total
    let i = tu.lista.findIndex((x) => t < x.t0 + x.d)
    if (i < 0) i = tu.lista.length - 1
    habla[g] = { quien: m[i % m.length], risa: tu.lista[i].risa && t - tu.lista[i].t0 < 1.3, m }
  }
  const infoDe = (e, acc) => {
    const [n, g] = (acc || '').split(':')
    if (n !== 'charla') return null
    const h = habla[g]
    if (!h || !h.m.includes(e)) return null
    // la cabeza gira hacia quien habla (o, si habla, hacia los demás)
    const otros = h.quien === e ? h.m.filter((x) => x !== e) : [h.quien]
    const ox = otros.reduce((s, x) => s + x.b.x, 0) / otros.length, oz = otros.reduce((s, x) => s + x.b.z, 0) / otros.length
    const hacia = Math.atan2(ox - e.b.x, -(oz - e.b.z) * 100)
    return { habla: h.quien === e, risa: h.risa, giro: clamp(angDif(e.b.yaw, hacia), -0.7, 0.7) * 0.7 }
  }
  const accDe = (e, acc) => {
    const [n] = (acc || '').split(':')
    if (n === 'charla' && !infoDe(e, acc)) return e.A.solo || 'mira'
    return n || null
  }

  const puertas = new Array(GEO.length).fill(0)
  const figuras = base.map((e) => {
    const { A, k, τ, seg, b } = e
    if (b.puerta) puertas[A.palco] = Math.max(puertas[A.palco], b.puerta)
    let acc = seg.acc
    if (seg.tipo === 'sentarse' && !b.sentadoAcc) acc = null
    let p = postura(accDe(e, acc), A, b, T, infoDe(e, acc), { τ, dur: seg.dur })
    // al cambiar de tramo, manos y cabeza pasan suave de lo anterior a lo nuevo
    if (τ < 0.5 && A.segs.length > 1) {
      const prev = A.segs[(k - 1 + A.segs.length) % A.segs.length]
      const q = postura(accDe(e, prev.acc), A, b, T, infoDe(e, prev.acc), { τ: prev.dur, dur: prev.dur })
      const m = suave(τ / 0.5)
      p = { ...p, manos: [mezclaV(q.manos[0], p.manos[0], m), mezclaV(q.manos[1], p.manos[1], m)],
        cabeceo: mezcla(q.cabeceo, p.cabeceo, m), giro: mezcla(q.giro, p.giro, m), ladeo: mezcla(q.ladeo, p.ladeo, m),
        salto: mezcla(q.salto || 0, p.salto || 0, m), vaiven: mezcla(q.vaiven, p.vaiven, m),
        objetos: m < 0.5 ? q.objetos : p.objetos }
    }
    return {
      look: A.look, palco: A.palco, lugar: b.lugar, g: b.lugar === 'dentro' ? 1 : (b.g || 0), z: b.z,
      q: { x: b.x, s: b.s, yaw: b.yaw, anda: b.anda, fase: b.fase, sentado: b.sentado || 0, ...p, y: b.y - (p.salto || 0) * A.look.alto * b.s },
    }
  })
  return { figuras, puertas }
}
