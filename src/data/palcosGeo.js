/*
  Geometría de los palcos del último fotograma del zoom (medida sobre el fotograma de 1920×1080).
  La usan Palcos.jsx (líneas, luz, escudos) y PalcosGente.jsx (personas dentro de cada palco).
*/
// Alturas (y) en el fotograma
export const Y = {
  techo: 401,     // borde de arriba de la ventana del segundo piso
  piso2: 452,     // borde de abajo de la ventana del segundo piso
  banda: 474,     // la franja entre pisos termina: empieza la sala
  puerta: 483,    // dintel de la puerta
  umbral: 547,    // pie de la puerta
  escalon1: 554,
  escalon2: 561,
  base: 568,      // pie de los asientos y de la escalera
}

// L: borde izquierdo de la sala · puerta: [marco izquierdo, parante del medio, marco derecho]
// (la puerta doble de su derecha, medida sobre sus marcos blancos) · umbral / escalones: solo
// donde la foto los tiene más arriba que Y.umbral / Y.escalon1-2 (los palcos 9 y 10)
export const BASE = [
  { L: 32, puerta: [178, 199, 222] },
  { L: 220, puerta: [377, 400, 424] },
  { L: 415, puerta: [583, 608, 634] },
  { L: 614, puerta: [751, 772, 797] },
  { L: 796, puerta: [940, 963, 987] },
  { L: 986, puerta: [1140, 1160, 1183] },
  { L: 1182, puerta: [1320, 1341, 1365] },
  { L: 1367, puerta: [1528, 1548, 1571] },
  // la puerta del palco 9 queda pegada a sus asientos (que tapan el pie de su marco izquierdo)
  // y a su derecha hay un paño de vidrio del palco 10 antes de los asientos de este
  { L: 1572, puerta: [1705, 1727, 1750], umbral: 544, escalones: [553, 560] },
  { L: 1750, puerta: [1897, null, 1919], umbral: 542, escalones: [552, 558] },
]

/* Asientos medidos sobre el fotograma (sobre el reborde blanco de cada respaldo):
   e: bordes de cada silla (x) · y: alto del reborde del primer y del último respaldo
   (los del medio, en línea) · izq / der: costados del bloque [x, y] de arriba hacia abajo.
   Por la perspectiva, en los palcos de la izquierda el pie de los asientos se abre hacia
   la izquierda y en los de la derecha hacia la derecha. */
export const ASIENTOS = [
  { e: [50.5, 66.5, 82, 98, 113.5, 129.5, 145, 161, 176.5],
    y: [529.1, 529.4], izq: [[45, 536], [39.5, 541.5], [36.5, 546.5], [35.5, 553], [35, 568]], der: [[175.9, 535], [176, 568]] },
  { e: [243, 258.5, 274.5, 290.5, 306, 322, 338, 353.5, 369.5],
    y: [529.7, 529.9], izq: [[228.5, 536], [225.5, 545], [222, 553], [221, 568]], der: [[368.9, 535.5], [369.5, 568]] },
  { e: [423, 438.5, 453.5, 469, 484, 499.5, 515, 530, 545.5, 560.5, 576],
    y: [531.2, 529.6], izq: [[422.5, 536], [418, 546], [415, 551], [414.5, 568]], der: [[575.4, 535], [576.5, 546], [574.5, 557], [574, 568]] },
  { e: [620.5, 636.5, 653, 669, 685, 701, 717, 733, 749],
    y: [529.6, 528.9], izq: [[620.5, 536], [616.5, 545], [614.5, 552], [614, 568]], der: [[748.4, 534.5], [749, 568]] },
  { e: [798.5, 814, 829, 844.5, 859.5, 875.5, 891, 907, 922.5, 939.5],
    y: [529.5, 529.5], izq: [[799, 535], [797.5, 550], [797, 568]], der: [[938.9, 535], [939, 568]] },
  { e: [989, 1004, 1019, 1034, 1049, 1064, 1079, 1094, 1109, 1124, 1139],
    y: [529.9, 530.1], izq: [[989.6, 535.5], [988.5, 550], [988, 568]], der: [[1138.4, 535.5], [1139, 568]] },
  { e: [1185, 1200, 1215, 1230, 1245, 1260, 1273.5, 1288.5, 1303.5, 1319.5],
    y: [531.5, 530.7], izq: [[1185.6, 537], [1184.5, 545], [1184.5, 568]], der: [[1318.9, 536], [1320.5, 553], [1321, 568]] },
  { e: [1369.5, 1385.5, 1402, 1418, 1434, 1450, 1466, 1482, 1498, 1514, 1530],
    y: [533.1, 531.7], izq: [[1370.1, 538.5], [1369, 547], [1369, 568]], der: [[1529.4, 537], [1530, 550], [1531, 568]] },
  { e: [1573.5, 1589, 1604, 1619, 1634, 1648, 1662, 1676.5, 1690.5, 1705],
    y: [529.5, 528.7], izq: [[1574.1, 535], [1572.5, 548], [1573, 568]], der: [[1704.4, 534], [1707.5, 541], [1711, 546], [1715, 555], [1717.5, 563], [1718, 568]] },
  { e: [1758, 1774.5, 1792, 1808.5, 1825, 1842, 1857.5, 1874.5, 1893],
    y: [528.1, 527.3], izq: [[1758.6, 534], [1758.5, 568]], der: [[1892.4, 533], [1893, 539], [1897, 546], [1897.5, 568]] },
]

export const f = (n) => Math.round(n * 10) / 10
export const G = 0.6   // media separación entre dos sillas
const D = 5.5   // hondura de la muesca entre dos respaldos
export const radio = (a, k) => Math.min(4.5, (a.e[k + 1] - a.e[k] - 2 * G) / 3)        // esquina redondeada del respaldo
const alto = (a, k) => { const n = a.e.length - 2; return a.y[0] + (a.y[1] - a.y[0]) * (n > 0 ? k / n : 0) }
export const por = (pts) => pts.map(([x, y]) => `L${f(x)} ${f(y)}`).join('')
export const xEn = (poly, y) => {        // x de una línea (de arriba hacia abajo) a la altura y
  if (y <= poly[0][1]) return poly[0][0]
  for (let i = 1; i < poly.length; i++) {
    const [ax, ay] = poly[i - 1], [bx, by] = poly[i]
    if (y <= by) return by === ay ? bx : ax + (bx - ax) * (y - ay) / (by - ay)
  }
  return poly.at(-1)[0]
}

// Contorno de los asientos: sube por el costado izquierdo, recorre cada respaldo
// (esquinas redondeadas, muesca entre silla y silla) y baja por el costado derecho
export function contornoAsientos(a) {
  const n = a.e.length - 1
  let d = `M${f(a.izq.at(-1)[0])} ${f(a.izq.at(-1)[1])}` + por(a.izq.slice(0, -1).reverse())
  for (let k = 0; k < n; k++) {
    const x0 = a.e[k] + G, x1 = a.e[k + 1] - G, y = alto(a, k), r = radio(a, k)
    d += (k > 0 ? `L${f(x0)} ${f(y + D)}` : '') +
      `L${f(x0)} ${f(y + r)}Q${f(x0)} ${f(y)} ${f(x0 + r)} ${f(y)}H${f(x1 - r)}Q${f(x1)} ${f(y)} ${f(x1)} ${f(y + r)}` +
      (k < n - 1 ? `V${f(y + D)}` : '')
  }
  return d + por(a.der)
}

// Borde izquierdo de los asientos del palco siguiente, solo la parte que tapa la puerta (x ≤ pd)
export function bordeVecino(a, pd) {
  if (!a) return null
  const x0 = a.e[0] + G, y = a.y[0], r = radio(a, 0)
  const P = [[x0 + r, y], [x0 + r / 4, y + r / 4], [x0, y + r], ...a.izq]
  if (Math.min(...P.map((p) => p[0])) > pd - 3) return null
  if (P[0][0] <= pd) return P
  for (let i = 0; i < P.length - 1; i++) {
    const [ax, ay] = P[i], [bx, by] = P[i + 1]
    if (ax > pd && bx <= pd) return [[pd, ay + (by - ay) * (ax - pd) / (ax - bx)], ...P.slice(i + 1)]
  }
  return null
}
