const VOLUMEN = 0.3

export function prepararVideo(video) {
  if (video && !video.dataset.volumen) {
    video.volume = VOLUMEN
    video.dataset.volumen = '1'
  }
}

const plural = (n, palabra) => `${n} ${palabra}${n === 1 ? '' : 's'}`

export function resumen(piezas) {
  const videos = piezas.filter((pieza) => pieza.tipo === 'video').length
  const posts = piezas.length - videos
  return [videos && plural(videos, 'video'), posts && plural(posts, 'post')].filter(Boolean).join(' · ')
}
