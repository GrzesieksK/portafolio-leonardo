import { useRef } from 'react'
import Hero from './components/Hero.jsx'
import Presentacion from './components/Presentacion.jsx'
import Clientes from './components/Clientes.jsx'
import CanchaZoom from './components/CanchaZoom.jsx'

export default function App() {
  const presentacionRef = useRef(null)
  const divisionRef = useRef(null)
  const zoomRef = useRef(null)
  const zoomRangeRef = useRef(null)
  const recorridoRef = useRef(null) // paradas y puntos del scroll, compartidos con el zoom

  return (
    <main>
      <Hero nextRef={presentacionRef} divisionRef={divisionRef} zoomRef={zoomRef} zoomRangeRef={zoomRangeRef} recorridoRef={recorridoRef}>
        {/* Parte 2: presentación sobre la cancha (último fotograma del video) */}
        <Presentacion sectionRef={presentacionRef} />
      </Hero>

      {/* Parte 3: división "Clientes" */}
      <Clientes divisionRef={divisionRef} />

      {/* Parte 4: zoom a la cancha por scroll (continúa desde el fondo de la presentación) */}
      <CanchaZoom sectionRef={zoomRef} rangeRef={zoomRangeRef} recorridoRef={recorridoRef} />
    </main>
  )
}
