/*
  INTRO DEL TÍTULO — fuente única de la animación.
  La usan la web (React) y el proyecto HyperFrames (intro-hyperframes/) para
  previsualizar y renderizar. Es un script clásico: define globalThis.IntroRig.
  Después de editarlo: `npm run sync:intro` (copia a intro-hyperframes/assets).

  Coreografía (2 s):
    0.00  aparece la cara, mirando hacia arriba
    0.05  cae la pelota desde arriba
    0.42  dominada de cabeza (anticipa, golpea, vuelve)
    0.72  la pelota sube y baja por el lado derecho hasta el "pie"
    1.10  patada: vuela en arco hacia la derecha girando
    1.52  aterriza en su lugar final, rebota y rueda hasta asentarse (1.80)
    1.40  aparecen PORT / FOLI letra por letra; 1.60 cargo y año (todo listo en 2.0)
  La cara nunca se deforma: solo se traslada/rota entera. Los ojos van por capas:
  la cara base tiene el ojo sin iris (solo el blanco, con la sombra del párpado) y
  encima va el iris suelto (iris-*.webp) recortado a la abertura del ojo, así el
  iris sigue a la pelota y lo que sale de la abertura queda bajo los párpados.
  Las imágenes y medidas salen de scratchpad/recorte/titulo2.mjs (cara y pelota 3D).
*/
;(function (root) {
  // ---------------------------------------------------------------- proporciones
  const P = {
    letterGap: 0.035, // separación entre letras (× alto de mayúscula)
    imgGap: 0.17,     // letra ↔ ilustración
    faceRatio: 2.1,   // alto de la cara / alto de mayúscula
    ballRatio: 0.7385, // alto de la pelota / alto de la cara
    labelCap: 0.2,    // alto del cargo / alto de mayúscula
    labelGap: 0.125,  // cargo → letras
    yearInset: 0.125, // año: distancia al borde derecho
  }
  // Medidas del dibujo (px de su imagen) y ubicación respecto de la línea media de las letras
  const FACE = { w: 584.56, h: 745.96, topFromMid: -0.6193 }
  const BALL = { w: 627.54, h: 627.54, centerFromMid: 0.0072 }
  // Imágenes con margen transparente alrededor del dibujo (dx, dy = margen izq/arriba)
  const FACE_IMG = { file: 'cara-3d.webp', dx: 7.02, dy: 7.02, w: 599, h: 760 }
  const BALL_IMG = { file: 'pelota-3d.webp', dx: 6.23, dy: 6.23, w: 640, h: 640 }
  // Ojos (px de la imagen de la cara): abertura del ojo (recorta al iris) e iris suelto en reposo
  // (img: su imagen y dónde va; cx, cy, r: el círculo del iris)
  const EYES = {
    izq: {
      clip: [[158.6,432.69],[163.96,429.04],[169.33,425.4],[174.69,421.81],[180.06,418.32],[185.42,414.97],[190.79,411.8],[196.15,408.86],[201.52,406.18],[206.89,403.81],[212.25,401.79],[217.62,400.16],[222.98,398.96],[228.35,398.24],[233.71,398.04],[239.08,398.4],[244.44,399.36],[249.81,400.96],[255.18,403.25],[260.54,406.27],[265.91,410.06],[271.27,414.67],[276.64,420.12],[282,426.48],[287.37,433.77],[282,435.73],[276.64,437.65],[271.27,439.38],[265.91,440.92],[260.54,442.28],[255.18,443.45],[249.81,444.43],[244.44,445.23],[239.08,445.84],[233.71,446.26],[228.35,446.5],[222.98,446.55],[217.62,446.42],[212.25,446.1],[206.89,445.59],[201.52,444.9],[196.15,444.03],[190.79,442.97],[185.42,441.73],[180.06,440.3],[174.69,438.69],[169.33,436.9],[163.96,434.93]],
      iris: { img: 'iris-izq.webp', x: 197.19, y: 384.56, lado: 70.88, cx: 232.63, cy: 420.13, r: 32.38 },
    },
    der: {
      clip: [[367.72,432.68],[372.79,424.75],[377.87,417.77],[382.94,411.68],[388.01,406.45],[393.08,402.04],[398.16,398.4],[403.23,395.51],[408.3,393.3],[413.38,391.75],[418.45,390.82],[423.52,390.46],[428.6,390.63],[433.67,391.29],[438.74,392.4],[443.82,393.92],[448.89,395.81],[453.96,398.02],[459.04,400.52],[464.11,403.27],[469.18,406.22],[474.25,409.34],[479.33,412.58],[484.4,415.9],[489.47,419.26],[484.4,422.57],[479.33,425.43],[474.25,427.95],[469.18,430.14],[464.11,432.03],[459.04,433.63],[453.96,434.96],[448.89,436.03],[443.82,436.86],[438.74,437.48],[433.67,437.89],[428.6,438.11],[423.52,438.16],[418.45,438.05],[413.38,437.81],[408.3,437.45],[403.23,436.99],[398.16,436.44],[393.08,435.83],[388.01,435.16],[382.94,434.46],[377.87,433.73],[372.79,433.01]],
      iris: { img: 'iris-der.webp', x: 388.77, y: 381.05, lado: 66.67, cx: 422.2, cy: 414.12, r: 30.86 },
    },
  }
  // Todas las imágenes de la intro (para cargarlas antes de arrancar)
  const ASSETS = [FACE_IMG.file, EYES.izq.iris.img, EYES.der.iris.img, BALL_IMG.file]
  const LABEL = 'CONTENT CREATOR / DIGITAL MARKETER'
  const YEAR = '2026'
  const DURATION = 2

  // ---------------------------------------------------------------- medición
  // Requiere la fuente Anybody cargada (document.fonts.load antes de llamar).
  function measure() {
    const ctx = document.createElement('canvas').getContext('2d')
    const set = (w, size) => { ctx.font = `${w} ${size}px Anybody`; ctx.fontStretch = 'expanded' }
    set(900, 100)
    const cap = ctx.measureText('H').actualBoundingBoxAscent
    const word = (text) => {
      let cursor = 0
      const letters = [...text].map((ch, i) => {
        const m = ctx.measureText(ch)
        const x = cursor + m.actualBoundingBoxLeft
        cursor += m.actualBoundingBoxLeft + m.actualBoundingBoxRight
        if (i < text.length - 1) cursor += cap * P.letterGap
        return { ch, x }
      })
      return { letters, w: cursor }
    }
    const port = word('PORT'), foli = word('FOLI')
    const fh = cap * P.faceRatio
    const fw = (fh * FACE.w) / FACE.h
    const bh = fh * P.ballRatio
    const bw = (bh * BALL.w) / BALL.h
    const ig = cap * P.imgGap
    const mid = cap / 2
    const xFace = port.w + ig, xFoli = xFace + fw + ig, xBall = xFoli + foli.w + ig
    const total = xBall + bw
    const faceY = mid + FACE.topFromMid * fh
    const ballY = mid + BALL.centerFromMid * fh - bh / 2

    set(600, 100)
    const lcap100 = ctx.measureText('H').actualBoundingBoxAscent
    let lsize = (100 * cap * P.labelCap) / lcap100
    set(600, lsize)
    let lm = ctx.measureText(LABEL)
    const lw = lm.actualBoundingBoxLeft + lm.actualBoundingBoxRight
    if (lw > port.w) { lsize *= port.w / lw; set(600, lsize); lm = ctx.measureText(LABEL) }
    const lcap = (lcap100 * lsize) / 100
    const labelBase = Math.min(-cap * P.labelGap, ballY - cap * 0.1)
    const ym = ctx.measureText(YEAR)
    const top = Math.min(faceY, labelBase - lcap) - cap * 0.05
    const bottom = Math.max(faceY + fh, ballY + bh, cap) + cap * 0.05
    return {
      cap, port, foli, total, top, height: bottom - top, xFoli,
      face: { x: xFace, y: faceY, w: fw, h: fh },
      ball: { x: xBall, y: ballY, w: bw, h: bh },
      label: { x: lm.actualBoundingBoxLeft, y: labelBase, size: lsize },
      year: { x: total - cap * P.yearInset - ym.actualBoundingBoxRight, y: labelBase },
    }
  }

  // Caja del PNG completo a partir de la caja del dibujo
  const imgBox = (box, content, img) => {
    const k = box.h / content.h
    return { x: box.x - img.dx * k, y: box.y - img.dy * k, w: img.w * k, h: img.h * k, k }
  }

  // ---------------------------------------------------------------- SVG
  // fila = true: el cargo y el año van fuera del SVG (celular), el SVG empieza en la cara.
  function svgMarkup(g, { assets = '/titulo/', fila = false, id = 'tit', pelota = `${assets}${BALL_IMG.file}` } = {}) {
    const top = fila ? g.face.y - g.cap * 0.05 : g.top
    const height = g.height - (top - g.top)
    const fb = imgBox(g.face, FACE, FACE_IMG)
    const bb = imgBox(g.ball, BALL, BALL_IMG)
    const pts = (poly) => poly.map((p) => p.join(',')).join(' ')
    // iris suelto, recortado a la abertura de su ojo (coordenadas de la imagen de la cara)
    const eye = (name) => {
      const i = EYES[name].iris
      return `
        <g clip-path="url(#${id}-ojo-${name})">
          <g class="intro-iris" data-ojo="${name}">
            <image href="${assets}${i.img}" x="${i.x}" y="${i.y}" width="${i.lado}" height="${i.lado}"/>
          </g>
        </g>`
    }
    const letters = (word, x0) => word.letters
      .map((l) => `<text class="titulo__letra" x="${(x0 + l.x).toFixed(3)}" y="${g.cap.toFixed(3)}">${l.ch}</text>`)
      .join('')
    const labels = fila ? '' : `
      <g class="intro-labels">
        <text class="titulo__label" x="${g.label.x.toFixed(3)}" y="${g.label.y.toFixed(3)}" font-size="${g.label.size.toFixed(3)}">${LABEL}</text>
        <text class="titulo__label titulo__label--year" x="${g.year.x.toFixed(3)}" y="${g.year.y.toFixed(3)}" font-size="${g.label.size.toFixed(3)}">${YEAR}</text>
      </g>`
    const html = `
      <defs>
        <clipPath id="${id}-ojo-izq"><polygon points="${pts(EYES.izq.clip)}"/></clipPath>
        <clipPath id="${id}-ojo-der"><polygon points="${pts(EYES.der.clip)}"/></clipPath>
      </defs>
      ${labels}
      <g class="titulo__palabra intro-port" font-size="100">${letters(g.port, 0)}</g>
      <g class="titulo__palabra intro-foli" font-size="100">${letters(g.foli, g.xFoli)}</g>
      <g class="intro-cara">
        <g transform="translate(${fb.x.toFixed(3)} ${fb.y.toFixed(3)}) scale(${fb.k.toFixed(5)})">
          <image href="${assets}${FACE_IMG.file}" width="${FACE_IMG.w}" height="${FACE_IMG.h}"/>
          ${eye('izq')}${eye('der')}
        </g>
      </g>
      <g class="intro-balon">
        <image href="${pelota}" x="${bb.x.toFixed(3)}" y="${bb.y.toFixed(3)}" width="${bb.w.toFixed(3)}" height="${bb.h.toFixed(3)}"/>
      </g>`
    return { viewBox: `0 ${top.toFixed(3)} ${g.total.toFixed(3)} ${height.toFixed(3)}`, html }
  }

  // ---------------------------------------------------------------- animación
  /**
   * Construye la línea de tiempo (pausada) de la intro.
   * gsap: instancia de GSAP · svg: el <svg> con svgMarkup · g: measure()
   * htmlLabels: cargo/año cuando van fuera del SVG (celular)
   */
  function buildTimeline(gsap, svg, g, { htmlLabels = [], onComplete } = {}) {
    const q = (s) => svg.querySelector(s)
    const qa = (s) => Array.from(svg.querySelectorAll(s))
    const cara = q('.intro-cara')
    const balon = q('.intro-balon')
    const iris = { izq: q('.intro-iris[data-ojo="izq"]'), der: q('.intro-iris[data-ojo="der"]') }
    const port = qa('.intro-port .titulo__letra')
    const foli = qa('.intro-foli .titulo__letra')
    const svgLabels = qa('.intro-labels .titulo__label')

    const u = g.cap
    const F = g.face, B = g.ball
    const R = B.h / 2, bd = B.h
    const fcx = F.x + F.w / 2
    const Bcx = B.x + B.w / 2, Bcy = B.y + B.h / 2
    const neck = `${fcx.toFixed(2)} ${(F.y + F.h).toFixed(2)}`
    // posición del CENTRO de la pelota → desplazamiento desde su lugar final
    const at = (cx, cy) => ({ x: cx - Bcx, y: cy - Bcy })
    const headY = F.y - R * 0.86 // pelota apoyada en el pelo
    const P0 = at(fcx + R * 0.3, F.y - R - 3.4 * bd)
    const H1 = at(fcx + R * 0.06, headY)
    const A1 = at(fcx + R * 0.7, F.y - R - 1.35 * bd)
    const FOOT = at(F.x + F.w + R * 1.4, F.y + F.h - R * 0.05)
    const PEAK_Y = Math.min(F.y, B.y) - bd * 0.5 - Bcy
    const LAND = at(Bcx - bd * 0.22, Bcy)

    const tl = gsap.timeline({ paused: true, onComplete })

    // ---- estado inicial
    tl.set(cara, { opacity: 0, x: 0, y: u * 0.22, rotation: 0, svgOrigin: neck }, 0)
    tl.set(balon, { opacity: 0, x: P0.x, y: P0.y, rotation: -160, transformOrigin: '50% 50%' }, 0)
    tl.set([...port, ...foli], { opacity: 0, y: u * 0.32 }, 0)
    tl.set(svgLabels, { opacity: 0, y: u * 0.12 }, 0)
    if (htmlLabels.length) tl.set(htmlLabels, { opacity: 0, yPercent: 70 }, 0)

    // ---- la cara aparece
    tl.to(cara, { opacity: 1, y: 0, duration: 0.25, ease: 'power3.out' }, 0)

    // ---- pelota: horizontal casi constante, vertical con gravedad
    tl.to(balon, { opacity: 1, duration: 0.08, ease: 'none' }, 0.05)
    tl.to(balon, { y: H1.y, duration: 0.37, ease: 'power2.in' }, 0.05)       // cae
    tl.to(balon, { x: H1.x, duration: 0.37, ease: 'sine.inOut' }, 0.05)
    tl.to(balon, { y: A1.y, duration: 0.3, ease: 'power2.out' }, 0.42)       // dominada: sube…
    tl.to(balon, { x: A1.x, duration: 0.3, ease: 'none' }, 0.42)
    tl.to(balon, { y: FOOT.y, duration: 0.38, ease: 'power2.in' }, 0.72)     // …y baja por la derecha
    tl.to(balon, { x: FOOT.x, duration: 0.38, ease: 'power1.out' }, 0.72)
    tl.to(balon, { y: PEAK_Y, duration: 0.2, ease: 'power2.out' }, 1.1)      // patada: arco
    tl.to(balon, { y: LAND.y, duration: 0.22, ease: 'power2.in' }, 1.3)
    tl.to(balon, { x: LAND.x, duration: 0.42, ease: 'power1.out' }, 1.1)
    tl.to(balon, { y: -bd * 0.12, duration: 0.08, ease: 'power2.out' }, 1.52) // rebote
    tl.to(balon, { y: 0, duration: 0.08, ease: 'power2.in' }, 1.6)
    tl.to(balon, { y: -bd * 0.03, duration: 0.05, ease: 'power2.out' }, 1.68)
    tl.to(balon, { y: 0, duration: 0.05, ease: 'power2.in' }, 1.73)
    tl.to(balon, { x: 0, duration: 0.28, ease: 'power2.out' }, 1.52)          // rueda a su lugar
    // giro: termina en 720° (= orientación original del dibujo)
    tl.to(balon, { rotation: -70, duration: 0.37, ease: 'none' }, 0.05)
    tl.to(balon, { rotation: 60, duration: 0.68, ease: 'power1.out' }, 0.42)
    tl.to(balon, { rotation: 470, duration: 0.42, ease: 'power2.out' }, 1.1)
    tl.to(balon, { rotation: 720, duration: 0.28, ease: 'power2.out' }, 1.52)

    // ---- cabeza: anticipa, golpea y vuelve (solo traslación/rotación, sin deformar)
    const head = (vars, t) => tl.to(cara, { svgOrigin: neck, ...vars }, t)
    head({ y: u * 0.05, rotation: 1.5, duration: 0.1, ease: 'power2.inOut' }, 0.3)
    head({ y: -u * 0.15, rotation: -3, duration: 0.08, ease: 'power3.out' }, 0.4)
    head({ y: 0, rotation: 0, duration: 0.2, ease: 'power2.inOut' }, 0.48)
    head({ x: u * 0.03, y: u * 0.03, rotation: 5, duration: 0.32, ease: 'power2.inOut' }, 0.75) // sigue la pelota que baja
    head({ y: -u * 0.07, rotation: 1, duration: 0.08, ease: 'power3.out' }, 1.07)                // golpe de la patada
    head({ x: u * 0.04, y: 0, rotation: 4, duration: 0.26, ease: 'power2.out' }, 1.15)          // mira el vuelo
    head({ x: 0, y: 0, rotation: 0, duration: 0.36, ease: 'power2.inOut' }, 1.44)               // se asienta

    // ---- ojos: siguen a la pelota (muestreo de su trayectoria real en la línea de tiempo)
    const fb = imgBox(F, FACE, FACE_IMG)
    const eyeCenter = (name) => ({
      x: fb.x + EYES[name].iris.cx * fb.k,
      y: fb.y + EYES[name].iris.cy * fb.k,
    })
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
    // desplazamiento máximo del iris (px de la imagen de la cara; el iris mide ~31 de radio)
    const LOOK = { x: 14, up: 6, down: 4.5 }
    const look = (ec, bx, by) => {
      const dx = bx - ec.x, dy = by - ec.y
      const d = Math.hypot(dx, dy) || 1
      const reach = clamp(d / (bd * 1.2), 0, 1) // más cerca → mirada menos extrema
      const ox = (dx / d) * LOOK.x * (0.45 + 0.55 * reach)
      const oy = dy < 0 ? (dy / d) * LOOK.up : (dy / d) * LOOK.down
      return { x: clamp(ox, -LOOK.x, LOOK.x), y: clamp(oy, -LOOK.up, LOOK.down) }
    }
    const samples = []
    for (let t = 0.05; t <= 1.62 + 1e-6; t += 0.04) samples.push(+t.toFixed(2))
    const ballAt = samples.map((t) => {
      tl.seek(t, true)
      return { t, x: Bcx + gsap.getProperty(balon, 'x'), y: Bcy + gsap.getProperty(balon, 'y') }
    })
    tl.seek(0, true)
    for (const name of ['izq', 'der']) {
      const ec = eyeCenter(name)
      const lag = name === 'der' ? 0.02 : 0 // los dos ojos no se mueven exactamente a la vez
      const start = { x: 0, y: -LOOK.up * 0.8 } // al aparecer ya mira hacia arriba
      tl.set(iris[name], start, 0)
      // seguimiento suave: cada muestra se acerca a la mirada ideal (sin saltos ni frenadas)
      let cur = { ...start }, prev = 0.05
      for (const s of ballAt) {
        const o = look(ec, s.x, s.y)
        cur = { x: cur.x + (o.x - cur.x) * 0.6, y: cur.y + (o.y - cur.y) * 0.6 }
        if (s.t > prev) tl.to(iris[name], { x: cur.x, y: cur.y, duration: s.t - prev, ease: 'none' }, prev + lag)
        prev = s.t
      }
      // con la pelota ya quieta, la mirada vuelve al frente
      tl.to(iris[name], { x: 0, y: 0, duration: 0.26, ease: 'power2.inOut' }, 1.7 + lag)
    }

    // ---- título: letras, cargo y año (cada elemento llega y queda quieto)
    tl.to(port, { opacity: 1, y: 0, duration: 0.3, ease: 'power3.out', stagger: 0.04 }, 1.4)
    tl.to(foli, { opacity: 1, y: 0, duration: 0.3, ease: 'power3.out', stagger: 0.04 }, 1.46)
    tl.to(svgLabels, { opacity: 1, y: 0, duration: 0.28, ease: 'power3.out', stagger: 0.05 }, 1.62)
    if (htmlLabels.length) tl.to(htmlLabels, { opacity: 1, yPercent: 0, duration: 0.28, ease: 'power3.out', stagger: 0.05 }, 1.62)

    // duración exacta
    tl.set({}, {}, DURATION)
    return tl
  }

  root.IntroRig = { measure, svgMarkup, buildTimeline, LABEL, YEAR, DURATION, P, ASSETS }
})(globalThis)
