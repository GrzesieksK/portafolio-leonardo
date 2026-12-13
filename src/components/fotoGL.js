/*
  La foto del estadio durante la entrada a un palco (PalcoInterior.jsx), en WebGL.

  Es la misma cámara que antes hacía CSS (matrix3d), pero cada píxel de la pantalla busca su
  punto en la foto con un filtro bicúbico (Catmull-Rom) y un enfoque que crece con el acercamiento.
  CSS la estiraba con un filtro bilineal, y al acercarse (hasta ~1,8 veces) se veía blanda.
  Al principio (la foto igual a la página) no hay enfoque extra, así que no se nota el cambio.

  Hay un solo canvas para todas las entradas: la foto se sube a la tarjeta de video una vez.
  Si no hay WebGL, devuelve null y PalcoInterior usa la imagen con CSS.
*/
let cache = null

const VS = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }'
const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D foto;
uniform vec2 tam;        // tamaño de la foto (px)
uniform mat3 inv;        // píxel del canvas (desde arriba a la izquierda) → píxel de la foto
uniform float alto;      // alto del canvas (px)
uniform float enfoque;   // 0 … ~0.6

vec4 tx(vec2 p) { return texture2D(foto, p / tam); }

// Catmull-Rom con 9 lecturas bilineales (en vez de 16)
vec3 bicubica(vec2 p) {
  vec2 s = p - 0.5, b = floor(s), f = s - b;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  vec2 w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2;
  vec2 t0 = b - 0.5, t3 = b + 2.5, t12 = b + 0.5 + w2 / w12;
  vec3 r = tx(vec2(t0.x, t0.y)).rgb * w0.x * w0.y
         + tx(vec2(t12.x, t0.y)).rgb * w12.x * w0.y
         + tx(vec2(t3.x, t0.y)).rgb * w3.x * w0.y
         + tx(vec2(t0.x, t12.y)).rgb * w0.x * w12.y
         + tx(vec2(t12.x, t12.y)).rgb * w12.x * w12.y
         + tx(vec2(t3.x, t12.y)).rgb * w3.x * w12.y
         + tx(vec2(t0.x, t3.y)).rgb * w0.x * w3.y
         + tx(vec2(t12.x, t3.y)).rgb * w12.x * w3.y
         + tx(vec2(t3.x, t3.y)).rgb * w3.x * w3.y;
  return r;
}

void main() {
  vec3 q = inv * vec3(gl_FragCoord.x, alto - gl_FragCoord.y, 1.0);
  vec2 p = q.xy / q.z;
  if (q.z <= 0.0 || p.x < 0.0 || p.y < 0.0 || p.x > tam.x || p.y > tam.y) { gl_FragColor = vec4(0.0); return; }
  vec3 c = bicubica(p);
  if (enfoque > 0.001) {
    vec3 n = (tx(p + vec2(1.0, 0.0)).rgb + tx(p - vec2(1.0, 0.0)).rgb + tx(p + vec2(0.0, 1.0)).rgb + tx(p - vec2(0.0, 1.0)).rgb) * 0.25;
    c += enfoque * (c - n);
  }
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`

function invertir(m) {
  const [[a, b, c], [d, e, f], [g, h, i]] = m
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g
  const det = a * A + b * B + c * C
  return [
    [A / det, -(b * i - c * h) / det, (b * f - c * e) / det],
    [B / det, (a * i - c * g) / det, -(a * f - c * d) / det],
    [C / det, -(a * h - b * g) / det, (a * e - b * d) / det],
  ]
}

function crear(img) {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false })
  if (!gl) return null
  const sombreador = (tipo, src) => {
    const s = gl.createShader(tipo)
    gl.shaderSource(s, src); gl.compileShader(s)
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null
  }
  const vs = sombreador(gl.VERTEX_SHADER, VS), fs = sombreador(gl.FRAGMENT_SHADER, FS)
  if (!vs || !fs) return null
  const prog = gl.createProgram()
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null
  gl.useProgram(prog)

  // un triángulo que cubre todo el canvas
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const a = gl.getAttribLocation(prog, 'a')
  gl.enableVertexAttribArray(a)
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0)

  // la foto (tamaño no potencia de 2: sin mipmaps y con los bordes fijos)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)

  const u = (n) => gl.getUniformLocation(prog, n)
  const U = { tam: u('tam'), inv: u('inv'), alto: u('alto'), enfoque: u('enfoque') }
  gl.uniform1i(u('foto'), 0)
  gl.uniform2f(U.tam, img.naturalWidth || 1920, img.naturalHeight || 1080)

  const yo = { canvas, img, ok: true, escala: 1 }
  canvas.addEventListener('webglcontextlost', () => { yo.ok = false; if (cache === yo) cache = null })

  // w, h: tamaño del marco en px de CSS
  yo.medir = (w, h) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.max(1, Math.round(w * dpr)); canvas.height = Math.max(1, Math.round(h * dpr))
    Object.assign(canvas.style, { width: `${w}px`, height: `${h}px` })
    yo.escala = canvas.width / Math.max(1, w)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform1f(U.alto, canvas.height)
  }

  // G: foto (px) → marco (px de CSS) · base: la escala de la foto en la página (sin acercar)
  yo.pintar = (G, base) => {
    if (!yo.ok) return
    const e = yo.escala
    const M = invertir([[G[0][0] * e, G[0][1] * e, G[0][2] * e], [G[1][0] * e, G[1][1] * e, G[1][2] * e], G[2]])
    gl.uniformMatrix3fv(U.inv, false, [M[0][0], M[1][0], M[2][0], M[0][1], M[1][1], M[2][1], M[0][2], M[1][2], M[2][2]])
    const s = Math.sqrt(Math.abs(G[0][0] * G[1][1] - G[0][1] * G[1][0])) / Math.abs(G[2][2] || 1)
    const acerca = s / base
    gl.uniform1f(U.enfoque, 0.55 * Math.min(1, Math.max(0, (acerca - 1.08) / 0.4)))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  return yo
}

// la foto ya decodificada → el pintor (o null: sin WebGL)
export function fotoGL(img) {
  if (cache && cache.img === img && cache.ok) return cache
  try { cache = crear(img) } catch { cache = null }
  return cache
}
