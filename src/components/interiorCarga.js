/*
  Precarga de la entrada a un palco (PalcoInterior.jsx): los dos videos (entrar y salir) se bajan
  enteros (blob) para que arranquen al instante y nunca se frenen a la mitad; la foto de adentro y
  el último fotograma del estadio quedan decodificados. Se piden al llegar a los palcos o al pasar
  el mouse por un palco, una sola vez: los mismos elementos se reusan cada vez que se entra.
*/
const cache = new Map()

// listo: promesa que se cumple cuando el video ya se puede reproducir entero
function video(url, prioridad) {
  const v = document.createElement('video')
  v.muted = true
  v.defaultMuted = true
  v.playsInline = true
  v.preload = 'auto'
  v.disablePictureInPicture = true
  v.setAttribute('playsinline', '')
  v.setAttribute('disableremoteplayback', '')
  v.setAttribute('aria-hidden', 'true')
  v.listo = fetch(url, { priority: prioridad })
    .then((r) => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.blob() })
    .then((b) => new Promise((res, rej) => {
      // El blob ya está completo. Basta con que se pueda iniciar la reproducción.
      v.addEventListener('canplay', () => res(v), { once: true })
      v.addEventListener('error', () => rej(v.error), { once: true })
      v.src = URL.createObjectURL(b)
      v.load()
    }))
  v.listo.catch(() => {})   // si falla, PalcoInterior usa un fundido con la foto
  return v
}

function imagen(url) {
  const img = new Image()
  img.decoding = 'async'
  img.alt = ''
  img.draggable = false
  img.src = url
  img.listo = img.decode ? img.decode().then(() => img) : Promise.resolve(img)
  img.listo.catch(() => {})
  return img
}

// interior: { entrar, salir, dentro, estadio } de clientes.js → los elementos, ya pidiéndose
export function precargarInterior(interior) {
  if (!interior) return null
  let c = cache.get(interior)
  if (!c) {
    c = {
      estadio: imagen(interior.estadio),
      foto: imagen(interior.dentro),
      entrar: video(interior.entrar, 'high'),
      salir: video(interior.salir, 'low'),
    }
    cache.set(interior, c)
  }
  return c
}
