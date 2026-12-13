/*
  Métricas de alcance e interacción de las piezas publicadas, por cliente (el id de data/clientes.js).
  Leídas de cada red el 2026-12-12. Todavía no se muestran: quedan guardadas para usarlas después.
    pieza:  archivo en /public/piezas (o null si es un proyecto entero)
    vistas: reproducciones / visualizaciones · meGusta: me gusta o reacciones
    comentarios, compartidos, guardados (lo que la red muestra; lo que no muestra va como null)
    valoraciones: los "aprecios" de Behance
  En Behance el proyecto lo publicó el diseñador (Alonso Medina): las métricas son de todo el proyecto.
  Goalerz y Choza Náutica: piezas sin enlace publicado, sin métricas.
*/
export const LEIDO = '2026-12-12'

export const METRICAS = {
  refuerza: [
    { pieza: 'piezas/refuerza/tiktok-1.mp4', red: 'TikTok', fecha: '2026-05-27', url: 'https://www.tiktok.com/@refuerza.ingenieria/video/7644661724829732104', vistas: 73300, meGusta: 1615, comentarios: 73, compartidos: 504, guardados: 700 },
    { pieza: 'piezas/refuerza/tiktok-2.mp4', red: 'TikTok', fecha: '2026-09-08', url: 'https://www.tiktok.com/@refuerza.ingenieria/video/7682952102682922258', vistas: 51500, meGusta: 298, comentarios: 15, compartidos: 29, guardados: 55 },
    { pieza: 'piezas/refuerza/tiktok-3.mp4', red: 'TikTok', fecha: '2026-02-20', url: 'https://www.tiktok.com/@refuerza.ingenieria/video/7608736240376040711', vistas: 26000, meGusta: 883, comentarios: 17, compartidos: 123, guardados: 281 },
    { pieza: 'piezas/refuerza/tiktok-4.mp4', red: 'TikTok', fecha: '2026-08-25', url: 'https://www.tiktok.com/@refuerza.ingenieria/video/7678086792121158919', vistas: 2304, meGusta: 56, comentarios: 2, compartidos: 10, guardados: 9 },
    { pieza: 'piezas/refuerza/tiktok-5.mp4', red: 'TikTok', fecha: '2026-08-06', url: 'https://www.tiktok.com/@refuerza.ingenieria/video/7670979090224123143', vistas: 1372, meGusta: 27, comentarios: 1, compartidos: 3, guardados: 3 },
    { pieza: 'piezas/refuerza/tiktok-6.mp4', red: 'TikTok', fecha: '2026-04-16', url: 'https://www.tiktok.com/@refuerza.ingenieria/video/7629463414070381842', vistas: 1070, meGusta: 19, comentarios: 1, compartidos: 4, guardados: 2 },
  ],
  techo: [
    { pieza: 'piezas/techo/colecta-mision.mp4', red: 'Facebook (reel)', fecha: '2021-09-07', url: 'https://www.facebook.com/reel/249823587008413', vistas: 1781, meGusta: 22, comentarios: null, compartidos: 16, guardados: null },
    { pieza: 'piezas/techo/colecta-tutorial.mp4', red: 'Facebook (reel)', fecha: '2021-09-09', url: 'https://www.facebook.com/reel/451402942944293', vistas: 202, meGusta: null, comentarios: null, compartidos: null, guardados: null },
    { pieza: 'piezas/techo/carrusel-1.webp', red: 'Facebook (carrusel, 4 imágenes)', fecha: '2021-09-10', url: 'https://www.facebook.com/photo/?fbid=10159259093392416&set=pcb.10159259094197416', vistas: null, meGusta: 1, comentarios: null, compartidos: null, guardados: null },
  ],
  prosegur: [
    { pieza: null, red: 'Behance (proyecto)', fecha: '2021-09-22', url: 'https://www.behance.net/gallery/127910497/Prosegur-Historias-que-inspiran-Contenido-digital', vistas: 172, valoraciones: 6, comentarios: 0 },
  ],
  manpan: [
    { pieza: null, red: 'Behance (proyecto)', fecha: '2022-10-27', url: 'https://www.behance.net/gallery/155701827/Empresarios-en-Accion-Evento', vistas: 29, valoraciones: 4, comentarios: 0 },
  ],
}

// interacciones de una pieza: todo lo que no es vista (para sacar la tasa de interacción después)
export const interacciones = (m) =>
  ['meGusta', 'comentarios', 'compartidos', 'guardados', 'valoraciones'].reduce((s, k) => s + (m[k] ?? 0), 0)
