import { useEffect, useRef } from 'react'

/**
 * Navegación por paradas: título → paso 1 del video → presentación (final del
 * video) → división "Clientes" → zoom a la cancha a pantalla completa (ya avanzado)
 * → final del zoom. En celular la presentación y la división se recorren con
 * scroll libre (son más altas que la pantalla).
 *
 * La posición de la página ES el progreso del video (0 arriba → 1 al final del
 * recorrido), así que la barra lateral queda ligada al efecto y se puede
 * arrastrar libremente.
 *
 * Cada gesto (clic de rueda, deslizamiento, AvPág/flechas) lleva suavemente a la
 * siguiente parada. Para que NUNCA se trabe:
 *  - Un gesto que empieza fuera de las paradas lo hace el navegador solo, sin
 *    interrumpirlo a la mitad (táctil con inercia, ráfagas de rueda no cancelables).
 *  - Cuando ese scroll libre se detiene a medio camino, se acomoda a la parada
 *    más cercana en vez de pelear con él.
 *  - Chrome + rueda: si una ráfaga empezó dentro de las paradas, Chrome no hace
 *    scroll propio en el resto de la ráfaga; ahí lo movemos nosotros (handoff).
 *  - Detector de trabas: si la rueda insiste sin que nada avance, se aparta.
 */
const GAP = 200          // ms sin eventos de rueda para considerar un gesto nuevo
const SWIPE = 24         // px mínimos para contar un deslizamiento táctil
const STEP_MS = 850      // duración de la animación de cada paso
const SETTLE_MS = 160    // espera sin movimiento antes de acomodar a la parada más cercana
const CONTINUE_PX = 60   // rueda que sigue girando: px acumulados para el siguiente paso
const CONTINUE_MIN = 40  // un evento de al menos esto es giro real (un "clic" de rueda ≈ 100)
const SNAP_PX = 4        // a esta distancia (px) de una parada se considera que ya estás en ella
const LATCH_MS = 600     // pausa tras la cual Chrome empieza una nueva transacción de rueda
const STUCK_MS = 2500    // si la rueda insiste este tiempo sin que la página avance…
const BYPASS_MS = 1500   // …el control se aparta y deja el scroll normal este tiempo

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3)

export function useHeroScroll({ rangeRef, nextRef, divisionRef, zoomRef, zoomRangeRef, recorridoRef, steps = 2, zoomSteps = 1, locked = false, pauseRef }) {
  // Mientras está bloqueado (intro del título) se ignora todo gesto de scroll
  const lockedRef = useRef(locked)
  useEffect(() => { lockedRef.current = locked }, [locked])

  useEffect(() => {
    // Recorrido del efecto en px (alto del tramo que avanza el video)
    // bloqueo: intro del título, o la pausa de la primera aparición de la presentación (Hero)
    const isLocked = () => lockedRef.current || !!pauseRef?.current
    const range = () => Math.max(1, rangeRef.current ? rangeRef.current.offsetHeight : 1)
    const maxY = () => document.documentElement.scrollHeight - window.innerHeight
    // Parada de la división, centrada en la pantalla. Solo si la presentación entra
    // completa en la pantalla (escritorio); si es más alta (celular), se lee con
    // scroll libre y no hay parada.
    const divisionY = () => {
      const dc = divisionRef?.current, pres = nextRef.current
      if (!dc || !pres) return null
      const D = range()
      if (pres.getBoundingClientRect().bottom + window.scrollY - window.innerHeight > D + 24) return null
      const r = dc.getBoundingClientRect()
      const y = r.top + window.scrollY + r.height / 2 - window.innerHeight / 2
      return Math.round(clamp(y, D, maxY()))
    }
    // Todas las paradas en orden: { y, libre } — `libre`: el tramo hasta la
    // SIGUIENTE parada se recorre con scroll normal (no a pasos).
    const stops = () => {
      const D = range()
      const list = []
      for (let k = 0; k <= steps; k++) list.push({ y: (D * k) / steps, libre: false })
      const div = divisionY()
      if (div !== null && div > D + SNAP_PX) list.push({ y: div, libre: false })
      const zs = zoomRef?.current, zr = zoomRangeRef?.current
      if (zs && zr) {
        const top = Math.round(zs.getBoundingClientRect().top + window.scrollY)
        const R = zr.offsetHeight
        const prev = list[list.length - 1]
        if (top > prev.y + SNAP_PX) {
          if (div === null) prev.libre = true        // celular: presentación y división, scroll libre
          list.push({ y: top, libre: false })        // el zoom llena la pantalla (primer fotograma)
        }
        for (let k = 1; k <= zoomSteps; k++) list.push({ y: Math.min(maxY(), top + (R * k) / zoomSteps), libre: false })
      }
      return list
    }
    // Puntos del recorrido del zoom (posiciones de scroll), para que el video avance
    // sincronizado: sale de la presentación → "Clientes" centrado → la división ya
    // salió y solo queda el video → final.
    const puntos = () => {
      const pres = nextRef.current, dc = divisionRef?.current, zs = zoomRef?.current, zr = zoomRangeRef?.current
      if (!pres || !dc || !zs || !zr) return null
      const sy = window.scrollY, vh = window.innerHeight
      const presFin = pres.getBoundingClientRect().bottom + sy - vh   // el final de la presentación toca el borde de abajo
      const inicio = Math.max(range(), presFin)
      const r = dc.getBoundingClientRect()
      const clientes = divisionY() ?? r.top + sy + r.height / 2 - vh / 2
      const pantalla = zs.getBoundingClientRect().top + sy
      return { presFin, inicio, clientes, pantalla, fin: Math.min(maxY(), pantalla + zr.offsetHeight) }
    }
    // Tramo [i, i+1] que recorrería un gesto desde y en esa dirección (null: ninguno)
    const tramo = (S, y, dir) => {
      if (dir > 0) {
        const b = S.findIndex((s) => s.y > y + SNAP_PX)
        return b > 0 ? b - 1 : null
      }
      let a = -1
      for (let i = S.length - 1; i >= 0; i--) if (S[i].y < y - SNAP_PX) { a = i; break }
      return a >= 0 && a < S.length - 1 ? a : null
    }

    // ---------- animación propia del scroll (velocidad constante en todos los navegadores)
    let tween = null
    let raf = 0
    const run = (now) => {
      if (!tween) return
      const t = clamp((now - tween.start) / tween.dur, 0, 1)
      window.scrollTo(0, tween.from + (tween.to - tween.from) * easeOutCubic(t))
      if (t < 1) raf = requestAnimationFrame(run)
      else tween = null
    }
    const esperaPalcos = (zoom) => zoom && !zoom.hasAttribute('data-palcos-movil')
      && !zoom.querySelector('.zoom__fondo[data-palcos-escritorio]')
    const animateTo = (y) => {
      const zoom = zoomRef?.current
      if (esperaPalcos(zoom) && y > Math.round(zoom.getBoundingClientRect().top + window.scrollY)) return
      cancelAnimationFrame(raf)
      native = false
      tween = { from: window.scrollY, to: Math.round(y), start: performance.now(), dur: STEP_MS }
      raf = requestAnimationFrame(run)
    }
    // destino actual (si hay una animación en curso, se encadena desde su destino)
    const base = () => (tween ? tween.to : window.scrollY)

    // ¿El gesto le corresponde a las paradas?
    let bypassUntil = 0
    const wants = (dir) => {
      if (performance.now() < bypassUntil) return false // a prueba de trabas: scroll normal
      if (tween) return true
      const S = stops(), i = tramo(S, window.scrollY, dir)
      return i !== null && !S[i].libre               // fuera de las paradas o tramo libre: scroll normal
    }
    // Detector de trabas: eventos interceptados seguidos sin que haya animación ni avance
    let stuckSince = 0, stuckY = -1
    const watchStuck = () => {
      const now = performance.now()
      if (tween || Math.abs(window.scrollY - stuckY) > 1) { stuckSince = now; stuckY = window.scrollY; return }
      if (now - stuckSince > STUCK_MS) { bypassUntil = now + BYPASS_MS; stuckSince = now }
    }

    // Un gesto = una parada. La parada actual se reconoce con tolerancia en px
    // (con alturas de ventana impares un paso cae en medio píxel).
    let pasoAlMarcador = false
    const act = (dir, tactil = false) => {
      const S = stops(), i = tramo(S, base(), dir)
      if (i === null || S[i].libre) return            // (encadenando un paso) no saltar un tramo libre
      const destino = dir > 0 ? S[i + 1].y : S[i].y
      const zoom = zoomRef?.current
      if (zoom?.hasAttribute('data-palcos-movil')) {
        const { pantalla, fin } = puntos()
        if (destino > pantalla + 1) {
          if (dir > 0 && !pasoAlMarcador) {
            if (!zoom.querySelector('[data-palcos-listos]')) return
            pasoAlMarcador = true
          }
          // En móvil un gesto táctil recorre el paneo completo en ambos sentidos.
          if (tactil) { animateTo(dir > 0 ? fin : pantalla); return }
        }
      }
      animateTo(destino)
    }

    // ---------- acomodar: si un scroll libre se detiene entre paradas, va a la más cercana
    let settleTimer = 0
    let native = false        // hay un scroll libre (táctil con inercia, rueda no cancelable) en curso
    let touching = false
    const settleNow = () => {
      if (tween || touching) return
      native = false
      const S = stops(), y = window.scrollY
      let i = -1
      for (let k = 0; k < S.length; k++) if (S[k].y <= y + 1) i = k
      if (i < 0 || i >= S.length - 1) return         // antes de la primera o después de la última
      // En el tramo libre también se debe poder aterrizar en el último fotograma.
      if (S[i].libre && S[i + 1].y - y <= 48 && S[i + 1].y - y > 1 && window.innerWidth <= 767) {
        animateTo(S[i + 1].y)
        return
      }
      if (Math.abs(S[i].y - y) <= 1 || S[i].libre) return // ya en una parada, o tramo libre
      const a = S[i].y, b = S[i + 1].y
      animateTo(y - a < (b - a) / 2 ? a : b)
    }
    const settle = () => {
      clearTimeout(settleTimer)
      settleTimer = setTimeout(settleNow, SETTLE_MS)
    }
    // mientras el scroll libre siga moviéndose (inercia), se espera a que pare
    const onScroll = () => {
      const zoom = zoomRef?.current
      if (esperaPalcos(zoom)) {
        const distancia = zoom.getBoundingClientRect().top
        if (distancia < -1) {
          window.scrollTo(0, Math.round(window.scrollY + distancia))
          return
        }
      }
      if (zoom?.hasAttribute('data-palcos-movil')) {
        const distancia = zoom.getBoundingClientRect().top
        const llegada = Math.round(window.scrollY + distancia)
        if (distancia >= -1 && (!tween || tween.to <= llegada)) pasoAlMarcador = false
        // La inercia del tramo libre puede sobrepasar los palcos en un solo gesto.
        if (!pasoAlMarcador && distancia < -1) {
          window.scrollTo(0, llegada)
          return
        }
      }
      if (native && !tween) settle()
    }

    // ---------- rueda / trackpad
    // Un gesto nuevo (pausa > GAP o cambio de dirección) da un paso al instante.
    // Si la rueda sigue girando sin pausa, al terminar cada paso se da el
    // siguiente. La inercia del trackpad (eventos cada vez más chicos) no cuenta.
    let lastWheel = 0, gestureDir = 0, lastPx = 0, acc = 0, rafagaInterceptada = false
    const onWheel = (e) => {
      if (e.ctrlKey) return
      const now = performance.now()
      const gap = now - lastWheel
      lastWheel = now
      if (gap > LATCH_MS) rafagaInterceptada = false // pausa: nueva transacción del navegador
      if (isLocked()) { if (e.cancelable) e.preventDefault(); rafagaInterceptada = true; return }
      const dir = Math.sign(e.deltaY)
      const px = Math.abs(e.deltaY) * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? window.innerHeight : 1)
      if (!dir) return
      if (!wants(dir)) {
        stuckSince = now
        // misma ráfaga que empezó interceptada: el navegador no movería nada → lo movemos
        if (rafagaInterceptada && e.cancelable) {
          e.preventDefault()
          window.scrollBy(0, dir * px)
        }
        // scroll libre: si al detenerse queda entre dos paradas (p. ej. subiendo
        // rápido desde abajo), se acomoda a la más cercana
        native = true
        settle()
        return
      }
      // ráfaga que el navegador ya está desplazando por su cuenta (empezó fuera de
      // las paradas): no pelear con ella; cuando pare, se acomoda
      if (!e.cancelable) { native = true; settle(); return }
      e.preventDefault()
      rafagaInterceptada = true
      if (gap > GAP) { stuckSince = now; stuckY = window.scrollY } else watchStuck()
      const active = px >= CONTINUE_MIN || px >= lastPx * 0.97 // giro real; la inercia se apaga evento a evento
      lastPx = px
      if (gap > GAP || dir !== gestureDir) {          // gesto nuevo
        gestureDir = dir
        acc = 0
        if (px >= 2) act(dir)
        return
      }
      if (tween) { acc = 0; return }                  // mientras anima un paso, no acumula
      if (active) acc += px
      if (acc >= CONTINUE_PX) { acc = 0; act(dir) }    // sigue girando: siguiente paso
      else settle()
    }

    // ---------- táctil
    // Cada deslizamiento se decide UNA vez, al empezar: si le toca a las paradas,
    // se controla entero; si no, lo hace el navegador entero (con su inercia) y
    // al terminar se acomoda. Así nunca se corta un deslizamiento a la mitad.
    let touchY = null, touchX = 0, horizontal = false, handled = false, touchMode = null
    const onTouchStart = (e) => {
      if (e.target.closest?.('.interior--movil')) return
      touchY = e.touches[0].clientY
      touchX = e.touches[0].clientX
      horizontal = !!e.target.closest?.('[data-palcos-horizontal]')
      handled = false
      touchMode = null
      touching = true
      clearTimeout(settleTimer)
    }
    const onTouchMove = (e) => {
      if (touchY === null) return
      if (isLocked()) { if (e.cancelable) e.preventDefault(); return }
      const dy = touchY - e.touches[0].clientY      // >0: el dedo sube = bajar la página
      if (horizontal && touchMode === null) {
        const dx = touchX - e.touches[0].clientX
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return
        if (Math.abs(dx) > Math.abs(dy)) touchMode = 'horizontal'
      }
      if (touchMode === 'horizontal') return
      const dir = Math.sign(dy)
      if (!dir) return
      if (touchMode === null) touchMode = e.cancelable && wants(dir) ? 'paradas' : 'libre'
      if (touchMode === 'libre') { native = true; return }
      if (e.cancelable) e.preventDefault()
      if (handled || Math.abs(dy) <= SWIPE) return
      handled = true
      act(dir, true)
    }
    const onTouchEnd = () => {
      if (touchY === null) return
      touchY = null
      touching = false
      if (touchMode !== 'horizontal') settle()        // si fue libre, espera a que pare la inercia
    }

    // ---------- teclado
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select, [contenteditable], .interior--movil')) return
      const keys = ['ArrowDown', 'PageDown', 'ArrowUp', 'PageUp', ' ', 'Home', 'End']
      if (isLocked()) { if (keys.includes(e.key)) e.preventDefault(); return }
      const down = ['ArrowDown', 'PageDown'].includes(e.key) || (e.key === ' ' && !e.shiftKey)
      const up = ['ArrowUp', 'PageUp'].includes(e.key) || (e.key === ' ' && e.shiftKey)
      const dir = down ? 1 : up ? -1 : 0
      if (!dir || !wants(dir)) return
      e.preventDefault()
      if (!e.repeat) act(dir)
    }

    // La barra lateral es libre: si el usuario la toma, manda él (sin acomodar)
    const onPointerDown = (e) => {
      if (e.clientX >= document.documentElement.clientWidth) {
        cancelAnimationFrame(raf); tween = null; native = false; clearTimeout(settleTimer)
      }
    }

    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('touchcancel', onTouchEnd, { passive: true })
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('scroll', onScroll, { passive: true })

    // Solo en desarrollo: para probar desde la consola
    // paradas y puntos del recorrido se comparten (el zoom sincroniza su video con ellos)
    if (recorridoRef) recorridoRef.current = { stops, puntos }
    if (import.meta.env.DEV) window.__hero = { range, stops, divisionY, act, settle }

    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(settleTimer)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchEnd)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('scroll', onScroll)
    }
  }, [rangeRef, nextRef, divisionRef, zoomRef, zoomRangeRef, recorridoRef, pauseRef, steps, zoomSteps])
}
