import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { control } from './gente/control.js'
import { palcoDe } from '../data/clientes.js'
import { BASE } from '../data/palcosGeo.js'
import { ENTRADA } from '../data/entradaPalco.js'
import { FUNDIDO, poseFoto, planear, matriz3d, por } from './entradaCamara.js'
import { precargarInterior } from './interiorCarga.js'
import { fotoGL } from './fotoGL.js'
import { salaGeo, destino, zoomEscena } from './sala.js'
import PalcoTele, { Banderola } from './PalcoTele.jsx'
import './PalcoInterior.css'

/*
  Entrar a un palco: la cámara va hacia la puerta del palco elegido y entra a la sala (1,4 s;
  salir: 1,1 s). Hecho con un solo video para todos los palcos:

  · El video original entra por la puerta del palco 5. Su primer tramo (de lejos, cuando se
    distingue cuál palco es) no se usa: lo hace el último fotograma del estadio (una foto) con
    la MISMA cámara del video (acercamiento, corrimiento y giro en perspectiva, medidos cuadro a
    cuadro: entradaPalco.js), pero corrida para que el palco elegido vaya quedando donde el video
    tiene su palco. Así la cámara va hacia ESE palco.
  · Los palcos de la derecha usan el video en espejo (y la cámara en espejo): la cámara gira hacia
    su lado y alcanza a llegar hasta ellos sin que se vean los bordes de la foto.
  · La foto se funde con el video cuando ya está cerca (ahí los palcos y su fila coinciden) y el
    video sigue hasta adentro de la sala y frena suave.
  · Estabilidad (para que no maree): el video viene estabilizado (sin los tirones del original),
    con cuadros intermedios reales y desenfoque de movimiento, y con el ritmo parejo: el centro de
    la imagen avanza siempre a la misma velocidad, sin frenazos (scripts en el scratchpad:
    centro.mjs → estab.mjs → estabilizar.mjs → minterpolate → generar2.mjs).
  · La foto sigue el reloj del video (requestVideoFrameCallback), cuadro por cuadro: nunca se
    adelanta ni se atrasa.
  · Nitidez: la foto se pinta en WebGL (fotoGL.js: filtro bicúbico y enfoque al acercarse; CSS la
    estiraba blanda) y los videos vienen enfocados (generar2.mjs).
  · Al terminar queda adentro: la foto en alta de su último cuadro. Volver (botón o Esc): el video
    de salida y, al final, la foto del estadio vuelve a alejarse hasta la vista de la página.
  Mientras tanto el scroll queda quieto. Con "reducir movimiento": solo fundidos.
  Ya adentro: la tele muestra las piezas de la marca y al costado cuelga su banderola (PalcoTele.jsx);
  clic en la tele: se amplía y la sala se acerca y difumina detrás. Los palcos libres ("Disponible")
  también se visitan (izquierda o derecha, igual que los demás): sin banderola, y la tele invita a
  contactarme.
*/

const VISTA = { lg: [0, 1920], movil: [656, 608] }   // como PalcosGente: x y ancho del fotograma
const FUNDE = 90    // ms: aparece la capa (se van gente, líneas y escudos); al salir, al revés
const LENTO = 280   // ms: fundido sin video (reducir movimiento, o si el video no está)
const PUERTA_VIDEO = BASE[4].puerta[1]        // el video entra por la puerta de este palco
const ZOOM_EXTRA = 0.12   // acercamiento extra máximo para no ver los bordes de la foto (ver alcance)

// la puerta de un palco (el del borde derecho no muestra su parante del medio: el centro del marco)
const puertaDe = (i) => BASE[i].puerta[1] ?? (BASE[i].puerta[0] + BASE[i].puerta[2]) / 2

// Los palcos de las puntas (1, 9 y 10) están tan lejos de la puerta del video que, para llevarlos a
// su lugar, la foto necesitaría acercarse el doble o más (mareo, y salto al fundirse con el video).
// Ahí la cámara gira hacia ellos solo hasta donde alcanza con ZOOM_EXTRA: va hacia su lado y entra.
// (cada plan tarda ~7 ms y en las puntas se prueban 8: se guardan por palco y tamaño de pantalla)
const planes = new Map()
function alcance(dx, vis, espejo, origen = 0) {
  const clave = [dx, espejo, ...vis.map(Math.round)].join()
  if (!origen && planes.has(clave)) return planes.get(clave)
  // En móvil se acorta solo el tramo desde la posición actual hasta la puerta.
  const recorrido = (fraccion) => origen + (dx - origen) * fraccion
  const extra = (plan) => Math.max(...plan.e)
  let res = { dx, plan: planear(dx, vis, espejo, origen) }
  if (extra(res.plan) > ZOOM_EXTRA) {
    let lo = 0, hi = 1, mejor = planear(origen, vis, espejo, origen)
    for (let i = 0; i < 7; i++) {
      const m = (lo + hi) / 2, p = planear(recorrido(m), vis, espejo, origen)
      if (extra(p) <= ZOOM_EXTRA) { lo = m; mejor = p } else hi = m
    }
    res = { dx: recorrido(lo), plan: mejor }
  }
  if (!origen) planes.set(clave, res)
  return res
}

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const suave = (x) => x * x * (3 - 2 * x)
const esperar = (ms) => new Promise((r) => setTimeout(r, ms))
const dosCuadros = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))

// el video en su primer cuadro, ya decodificado
const alPrincipio = (v) => new Promise((r) => {
  v.addEventListener('seeked', r, { once: true })
  v.currentTime = 0
  setTimeout(r, 250)
})
// Algunos navegadores dejan play() pendiente o interrumpen el video sin enviar ended.
const reproducir = (video) => new Promise((resolve) => {
  const eventos = ['ended', 'pause', 'error', 'abort']
  const finalizar = () => {
    clearTimeout(limite)
    for (const evento of eventos) video.removeEventListener(evento, finalizar)
    video.pause()
    resolve()
  }
  const limite = setTimeout(finalizar, 3500)
  for (const evento of eventos) video.addEventListener(evento, finalizar)
  video.play().catch(finalizar)
})

export default function PalcoInterior({ palco, set, fondoRef, onCerrar, tribunaRef }) {
  const movil = !!tribunaRef
  const cliente = palcoDe(palco)   // o el palco libre
  const marcoRef = useRef(null), volverRef = useRef(null)
  const salirRef = useRef(() => {})
  const escRef = useRef(null)   // la tele ampliada: Esc la cierra a ella primero
  const [listo, setListo] = useState(false)
  const [visto, setVisto] = useState(false)       // ya llegó adentro (la tele y la banderola existen)
  const [caja, setCaja] = useState(null)          // el recorte de la foto en pantalla
  const [ampliado, setAmpliado] = useState(false)
  // dónde están la tele y la banderola (el palco libre no tiene: la tele usa todo su ancho)
  const lugar = useMemo(() => caja && salaGeo(caja, !cliente.libre), [caja, cliente])

  const [paneo, setPaneo] = useState(0)
  const gesto = useRef(null)
  const limite = caja && movil ? Math.max(0, -caja.ox) : 0
  const corrimiento = clamp(paneo, -limite, limite)

  // Arrastrar la habitación desplaza juntos la pared, el televisor y la bandera.
  const iniciar = (e) => {
    if (!listo || ampliado || !limite || !e.isPrimary || e.target.closest('.tribuna__lado, .interior__volver')) return
    gesto.current = { x: e.clientX, origen: corrimiento, movido: false }
  }
  const arrastrar = (e) => {
    const g = gesto.current
    if (!g || !e.isPrimary || !e.buttons) return
    const dx = e.clientX - g.x
    if (!g.movido && Math.abs(dx) < 7) return
    if (!g.movido) {
      g.movido = true
      e.currentTarget.classList.add('interior--arrastrando')
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    setPaneo(clamp(g.origen + dx, -limite, limite))
  }
  const terminar = (e) => {
    gesto.current = null
    e.currentTarget.classList.remove('interior--arrastrando')
  }
  const desplazar = (dir) => setPaneo(clamp(corrimiento + dir * caja.w * 0.8, -limite, limite))

  useEffect(() => {
    const fondo = fondoRef.current, marco = marcoRef.current
    const { entrar: ida, salir: vuelta, foto, estadio } = precargarInterior(cliente.interior)
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const puerta = puertaDe(palco)
    const espejo = puerta > PUERTA_VIDEO + 40             // palcos de la derecha: todo en espejo
    const dxPalco = (espejo ? 1920 - PUERTA_VIDEO : PUERTA_VIDEO) - puerta   // cuánto correr el estadio
    let dx = dxPalco                                      // (menos en las puntas: alcance)
    let estado = 'entrando', vivo = true, geo = null, turno = 0
    let gl = null, capa = estadio   // la foto: en WebGL si se puede (más nítida), si no la imagen con CSS

    for (const el of [ida, vuelta, foto]) {
      el.className = 'interior__medio'
      el.style.transform = espejo ? 'scaleX(-1)' : ''
    }
    estadio.className = 'interior__estadio'
    for (const el of [ida, vuelta, estadio, foto]) el.style.visibility = 'hidden'
    marco.append(ida, vuelta, estadio, foto)   // de abajo hacia arriba
    const ver = (el, si) => { el.style.visibility = si ? 'visible' : 'hidden' }

    // el mismo recorte que el fondo: el fotograma de 1920×1080 en "cover" del set (lg o movil)
    const medir = () => {
      const r = fondo.getBoundingClientRect()
      const [vx, vw] = VISTA[set] ?? VISTA.lg
      const k = Math.max(r.width / vw, r.height / 1080)
      const ox = (r.width - vw * k) / 2 - vx * k, oy = (r.height - 1080 * k) / 2
      Object.assign(marco.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` })
      const caja = { left: `${ox}px`, top: `${oy}px`, width: `${1920 * k}px`, height: `${1080 * k}px` }
      for (const el of [ida, vuelta, foto]) Object.assign(el.style, caja)
      const vis = [-ox / k, -oy / k, (r.width - ox) / k, (r.height - oy) / k]
      const tribuna = tribunaRef?.current
      const offset = tribuna ? ((tribuna.scrollWidth - tribuna.clientWidth) / 2 - tribuna.scrollLeft) / k : 0
      const origen = movil ? clamp(offset, vis[2] - 1920, vis[0]) : 0
      const a = alcance(dxPalco, vis, espejo, origen)
      dx = a.dx
      geo = { k, ox, oy, plan: a.plan }
      gl?.medir(r.width, r.height)
      setCaja({ left: r.left, top: r.top, w: r.width, h: r.height, k, ox, oy, espejo, movil })
    }
    const usarGL = () => {
      gl = fotoGL(estadio)
      if (!gl) return
      gl.canvas.className = 'interior__estadio interior__estadio--gl'
      gl.canvas.style.visibility = 'hidden'
      gl.canvas.style.opacity = ''
      marco.replaceChild(gl.canvas, estadio)
      capa = gl.canvas
      medir()
    }

    // la foto del estadio en el cuadro p del video original (se va mientras el video la reemplaza)
    let antes = null
    const pintar = (p) => {
      const op = 1 - suave(clamp((p - FUNDIDO[0]) / (FUNDIDO[1] - FUNDIDO[0])))
      ver(capa, op > 0.002)
      if (op > 0.002) {
        const { k, ox, oy } = geo
        const G = por([[k, 0, ox], [0, k, oy], [0, 0, 1]], poseFoto(p, dx, espejo, geo.plan))
        if (gl) gl.pintar(G, k)
        else estadio.style.transform = matriz3d(G)
        capa.style.opacity = op.toFixed(3)
      }
      antes = { p }
    }
    // la foto sigue al video cuadro a cuadro (tabla: cuadro del video → cuadro del original)
    const seguir = (v, tabla) => {
      const yo = ++turno
      const paso = (ahora, md) => {
        if (yo !== turno || !vivo) return
        const t = md ? md.mediaTime : v.currentTime
        pintar(tabla[Math.min(tabla.length - 1, Math.max(0, Math.round(t * ENTRADA.fps)))])
        if (!v.ended) pedir()
      }
      const pedir = () => ('requestVideoFrameCallback' in v ? v.requestVideoFrameCallback(paso) : requestAnimationFrame((a) => paso(a)))
      pedir()
    }

    const fundir = (op, ms) => { marco.style.transitionDuration = `${ms}ms`; marco.style.opacity = String(op) }
    const adentro = () => {   // queda en el último cuadro: la foto en alta encima (es la misma imagen)
      if (!vivo || estado !== 'entrando') return
      turno++
      ver(foto, true); ver(ida, false); ver(capa, false); ida.pause()
      estado = 'dentro'
      setListo(true)
      setVisto(true)
      if (vuelta.currentTime > 0) vuelta.currentTime = 0   // la salida ya rebobinada: arranca al toque
    }
    const limpiar = () => {
      turno++
      fondo.classList.remove('zoom__fondo--entrando')
      control.palco = -1; control.o = 0; control.oculto = false
      for (const v of [ida, vuelta]) { v.pause(); if (v.currentTime > 0) v.currentTime = 0 }   // listos para la próxima
      for (const el of [ida, vuelta, capa, foto]) { el.remove(); el.style.opacity = '' }
    }
    const cerrar = () => { if (!vivo) return; vivo = false; limpiar(); onCerrar() }

    const entrarConFoto = async () => {
      ver(foto, true)
      await Promise.race([foto.listo.catch(() => {}), esperar(1200)])
      if (!vivo || estado !== 'entrando') return
      if (!reducido && estadio.naturalWidth && foto.naturalWidth) {
        // Si falla el MP4, recorrer la misma trayectoria hasta fundirse con la sala.
        pintar(0)
        fundir(1, FUNDE)
        const inicio = performance.now()
        while (vivo && estado === 'entrando') {
          const ahora = await new Promise(requestAnimationFrame)
          if (!vivo || estado !== 'entrando') return
          const avance = clamp((ahora - inicio) / 1250)
          pintar(FUNDIDO[1] * suave(avance))
          if (avance === 1) break
        }
      } else {
        fundir(1, LENTO)
        await esperar(LENTO)
      }
      if (!vivo || estado !== 'entrando') return
      control.oculto = true
      adentro()
    }

    const entrar = async () => {
      fondo.classList.add('zoom__fondo--entrando')   // fuera líneas, escudos y título
      control.palco = palco; control.o = 0            // la gente queda quieta (y debajo, tapada)
      medir()
      const todo = Promise.all([ida.listo, estadio.listo]).then(() => true, () => false)
      const hayVideo = !reducido && await Promise.race([todo, esperar(4000).then(() => false)])
      if (!vivo || estado !== 'entrando') return
      if (!hayVideo) return entrarConFoto()
      if (ida.currentTime > 0) await alPrincipio(ida)   // ya se usó: vuelve al principio
      if (!vivo || estado !== 'entrando') return
      usarGL()
      pintar(0)
      ver(ida, true)
      await dosCuadros()
      if (!vivo || estado !== 'entrando') return
      fundir(1, FUNDE)   // la foto es igual a la página: solo se van la gente y las líneas
      setTimeout(() => { if (vivo && estado === 'entrando') control.oculto = true }, FUNDE)
      seguir(ida, ENTRADA.entrar)
      await reproducir(ida)
      if (!vivo || estado !== 'entrando') return
      if (ida.currentTime < 0.05) {
        turno++
        ver(ida, false)
        return entrarConFoto()
      }
      adentro()
    }

    const salir = async () => {
      if (estado === 'saliendo' || !vivo) return
      const previo = estado
      estado = 'saliendo'
      turno++
      if (movil && previo === 'dentro' && marco.parentElement.getBoundingClientRect().left !== 0) {
        setPaneo(0)
        if (!reducido) await esperar(300)
        if (!vivo) return
      }
      setListo(false)
      setAmpliado(false)
      control.oculto = false
      const conVideo = previo === 'dentro' && !reducido && vuelta.readyState >= 3
      if (!conVideo) {   // aún entrando, sin movimiento o sin video de salida: fundido al estadio
        ida.pause()
        fondo.classList.remove('zoom__fondo--entrando')
        fundir(0, LENTO)
        await esperar(LENTO)
        cerrar()
        return
      }
      if (vuelta.currentTime > 0) await alPrincipio(vuelta)
      ver(vuelta, true)
      await dosCuadros()
      if (!vivo) return
      ver(foto, false)   // el primer cuadro de la salida es la misma imagen de adentro
      seguir(vuelta, ENTRADA.salir)
      await reproducir(vuelta)
      if (!vivo) return
      pintar(0)
      fondo.classList.remove('zoom__fondo--entrando')   // vuelven líneas y escudos
      fundir(0, FUNDE)
      await esperar(FUNDE + 20)
      cerrar()
    }
    salirRef.current = salir

    // mientras se está adentro (o entrando/saliendo) el scroll no se mueve (salvo dentro de un post
    // largo que se ve solo en la tele: data-desliza)
    const frenar = (e) => {
      if (e.target.closest?.('[data-desliza]')) { e.stopImmediatePropagation(); return }
      if (e.cancelable) e.preventDefault()
      e.stopImmediatePropagation()
    }
    const TECLAS = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' ', 'Spacebar']
    const tecla = (e) => {
      if (e.key === 'Escape') { e.stopImmediatePropagation(); if (escRef.current) escRef.current(); else salir(); return }
      if (TECLAS.includes(e.key)) frenar(e)
    }
    const alCambiar = () => { medir(); if (antes) pintar(antes.p) }
    window.addEventListener('wheel', frenar, { capture: true, passive: false })
    window.addEventListener('touchmove', frenar, { capture: true, passive: false })
    window.addEventListener('keydown', tecla, true)
    window.addEventListener('resize', alCambiar)

    // solo en desarrollo: congelar un instante de la entrada (window.__interior.ver(ms))
    if (import.meta.env.DEV) {
      window.__interior = {
        ver(ms) {
          turno++; ida.pause()
          const j = Math.min(ENTRADA.entrar.length - 1, Math.round(ms / 1000 * ENTRADA.fps))
          ida.currentTime = (j + 0.25) / ENTRADA.fps
          ver(ida, true); ver(foto, false); fundir(1, 0); antes = null; pintar(ENTRADA.entrar[j])
          return ENTRADA.entrar[j]
        },
        get estado() { return estado },
        get plan() { return geo && { fin: geo.plan.fin, k: geo.plan.k, extra: +Math.max(...geo.plan.e).toFixed(3), dx: Math.round(dx), dxPalco: Math.round(dxPalco), espejo } },
        salir,
      }
    }

    entrar()
    return () => {
      vivo = false
      window.removeEventListener('wheel', frenar, { capture: true })
      window.removeEventListener('touchmove', frenar, { capture: true })
      window.removeEventListener('keydown', tecla, true)
      window.removeEventListener('resize', alCambiar)
      limpiar()
    }
  }, [palco, set, cliente, fondoRef, onCerrar, tribunaRef, movil])

  // ya adentro: el foco va a "Volver" (teclado y lectores de pantalla)
  useEffect(() => { if (listo) volverRef.current?.focus({ preventScroll: true }) }, [listo])

  const sala = visto && lugar
  const zoom = sala && ampliado ? { transform: zoomEscena(lugar.tele, destino(lugar.tele)) } : undefined

  return createPortal(
    <div
      className={`interior${movil ? ' interior--movil' : ''}${listo ? ' interior--listo' : ''}${zoom ? ' interior--ampliado' : ''}`}
      style={movil ? { '--paneo': `${ampliado ? 0 : corrimiento}px`, '--marca': cliente.color } : undefined}
      onPointerDown={movil ? iniciar : undefined}
      onPointerMove={movil ? arrastrar : undefined}
      onPointerUp={movil ? terminar : undefined}
      onPointerCancel={movil ? terminar : undefined}
      role="dialog"
      aria-modal="true"
      aria-label={cliente.libre ? cliente.nombre : `Palco de ${cliente.nombre}`}
    >
      <div className="interior__escena" style={zoom}>
        <div ref={marcoRef} className="interior__marco" />
        {sala && lugar.vidrio && (
          <div className="interior__vidrio" style={{
            left: lugar.vidrio.x, top: lugar.vidrio.y, width: lugar.vidrio.w, height: lugar.vidrio.h,
          }}>
            <div className="tele__fondo" />
            {!cliente.libre && <button type="button" tabIndex={-1} aria-label="Ampliar pantalla" onClick={() => setAmpliado(true)} />}
          </div>
        )}
        {sala && lugar.bandera && <Banderola cliente={cliente} geo={lugar} activa={listo} />}
      </div>
      {sala && (
        <PalcoTele cliente={cliente} geo={lugar} activa={listo} ampliado={ampliado} setAmpliado={setAmpliado} escRef={escRef} />
      )}
      {listo && !ampliado && limite > 1 && (
        <>
          {corrimiento < limite - 1 && <button type="button" className="tribuna__lado" aria-label="Ver la sala a la izquierda" onClick={() => desplazar(1)}>‹</button>}
          {corrimiento > -limite + 1 && <button type="button" className="tribuna__lado tribuna__lado--der" aria-label="Ver la sala a la derecha" onClick={() => desplazar(-1)}>›</button>}
        </>
      )}
      <button ref={volverRef} type="button" className="interior__volver t-label" onClick={() => salirRef.current()}>
        <span aria-hidden="true">←</span> Volver al estadio
      </button>
    </div>,
    document.body,
  )
}
