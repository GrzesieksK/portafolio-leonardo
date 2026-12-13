import logoRefuerza from '../../public/clientes/refuerza.png?inline'

/*
  Clientes por palco (de izquierda a derecha, 10 palcos). null = palco libre (se ilumina, sin logo).
  Los 6 clientes van centrados: palcos 3 a 8, con 2 palcos libres a cada lado.
  Orden: Prosegur, Techo Perú, Refuerza, Goalerz, Grupo Man Pan, Choza Náutica.
  Sacados del portafolio en Canva (Goalerz, Techo Perú, Grupo Man Pan, Choza Náutica)
  y de los logos enviados (Prosegur, Refuerza).
    logo:   archivo en /public/clientes
    color:  color de la marca para la luz del trazo del palco (un poco más vivo para que brille en lo oscuro)
    nucleo: (opcional) color del centro del trazo encendido; si no, el color de la marca aclarado
    fondo:  color del escudo detrás del logo (si el logo no lo trae)
    ajuste: 'contain' cuando el logo no llena el cuadrado · margen: aire alrededor del logo
    texto:  si todavía no hay logo, el escudo muestra este texto
    interior: (opcional) entrada al palco con clic (PalcoInterior.jsx). Hoy todos usan SALA: la
              cámara va hacia la puerta de SU palco y entra a la misma sala.
*/
// la sala de un palco por dentro: videos para entrar y salir (public/palcos/sala, hechos del video
// "Zooming_into_left_balcony"), la foto en alta de adentro y el último fotograma del estadio (el
// mismo que su primer cuadro: la primera parte del recorrido se hace con él, hacia cada palco)
export const SALA = {
  entrar: 'palcos/sala/entrar.mp4?v=2',   // ?v: cambia cuando se rehacen (que no quede el viejo en caché)
  salir: 'palcos/sala/salir.mp4?v=2',
  dentro: 'palcos/sala/dentro.webp?v=2',
  estadio: 'frames-zoom/lg/072.webp?v=3',
}

/*
  Adentro de cada palco (PalcoTele.jsx):
    id:        para cruzarlo con sus métricas (data/metricas.js)
    funciones: lo que hice para la marca (se ve en la tele, arriba a la derecha)
    porPantalla: (opcional) cuántas piezas como máximo por diapositiva
    piezas:    lo que pasa en la tele, en orden (en /public/piezas; sacadas del portafolio de Canva, de
               Behance, de TikTok y Facebook, o enviadas). w y h: tamaño real (para armar las
               diapositivas). serie: las piezas seguidas de una misma serie van juntas en su propia
               diapositiva, con ese nombre abajo (si son muchas para una sola, se reparten).
               [] = la tele muestra solo el logo.
    bandera:   colores de la banderola de la pared (tela: el fondo del logo · ribete: borde y franjas)
*/
const video = (src, w, h, alt, serie) => ({ tipo: 'video', src: `${src}.mp4`, poster: `${src}.webp`, w, h, alt, serie })
const post = (src, w, h, alt, serie) => ({ tipo: 'imagen', src, w, h, alt, serie })

export const CLIENTES = [
  null,
  null,
  {
    id: 'prosegur', nombre: 'Prosegur', logo: 'clientes/prosegur.webp', color: '#ffd200', interior: SALA, // amarillo
    bandera: { tela: '#ffd301', ribete: '#161616' },
    funciones: ['Redacción de copys', 'Creación de contenido creativo'],
    // carrusel "Historias que inspiran" (Behance): portada, intro y 4 testimonios del #TeamProsegur
    piezas: [
      post('piezas/prosegur/post-1.webp', 936, 936, 'Post de Prosegur: Historias que inspiran', 'Historias que inspiran'),
      post('piezas/prosegur/post-2.webp', 936, 936, 'Post de Prosegur: historias que nos conectan, parte del #TeamProsegur', 'Historias que inspiran'),
      post('piezas/prosegur/post-3.webp', 936, 936, 'Post de Prosegur: testimonio de María Gracia Huayanca, coordinadora de proyectos', 'Historias que inspiran'),
      post('piezas/prosegur/post-4.webp', 936, 936, 'Post de Prosegur: testimonio de Rosse Tafur, subgerente de operaciones', 'Historias que inspiran'),
      post('piezas/prosegur/post-5.webp', 936, 936, 'Post de Prosegur: testimonio de Violeta Meylin, coordinadora de selección', 'Historias que inspiran'),
      post('piezas/prosegur/post-6.webp', 936, 936, 'Post de Prosegur: testimonio de Peter Aguilar, product owner', 'Historias que inspiran'),
    ],
  },
  {
    id: 'techo', nombre: 'Techo Perú', logo: 'clientes/techo.webp', color: '#2b9bea', interior: SALA, // celeste #238bcf
    bandera: { tela: '#2390ce', ribete: '#ffffff' },
    funciones: ['Redacción creativa de contenido', 'Análisis de medios digitales', 'Creación de estrategias de marketing', 'Creación de grillas de contenido', 'Gestión de redes sociales'],
    piezas: [
      post('piezas/techo/carrusel-1.webp', 1600, 1066, 'Carrusel de Techo Perú: Techeros/as digitales, una nueva forma de apoyar', 'Carrusel · Techeros digitales'),
      post('piezas/techo/carrusel-2.webp', 1080, 1080, 'Carrusel de Techo Perú: ¿cuál es la misión de los/as techeros/as digitales?', 'Carrusel · Techeros digitales'),
      post('piezas/techo/carrusel-3.webp', 1080, 1080, 'Carrusel de Techo Perú: ¿con qué objetivo realizan esta labor?', 'Carrusel · Techeros digitales'),
      post('piezas/techo/carrusel-4.webp', 1080, 1080, 'Carrusel de Techo Perú: ¿qué les brinda TECHO?', 'Carrusel · Techeros digitales'),
      video('piezas/techo/colecta-tutorial', 1280, 720, 'Reel de Techo Perú: cómo formar parte de la #ColectaDigitalTECHO2021', 'Colecta Digital 2021'),
      video('piezas/techo/colecta-mision', 1280, 720, 'Reel de Techo Perú: ¿quieres ser parte de esta gran misión?', 'Colecta Digital 2021'),
      video('piezas/techo/video-1', 426, 426, 'Video de Techo Perú: cómo donar en la web, paso a paso'),
    ],
  },
  {
    id: 'refuerza', nombre: 'Refuerza', logo: logoRefuerza, color: '#ffcf3f', nucleo: '#fff6d8', fondo: '#0f1211', ajuste: 'contain', margen: '13%', interior: SALA, // dorado (el blanco es de los palcos libres)
    bandera: { tela: '#0f1211', ribete: '#ffcf3f' },
    funciones: ['Edición de videos', 'Redacción de guiones', 'Coordinación de producción audiovisual'],
    // TikTok @refuerza.ingenieria, de más a menos vistas
    piezas: [
      video('piezas/refuerza/tiktok-1', 720, 1280, 'TikTok de Refuerza: aplicación de fibra de carbono en obra, Santa Anita'),
      video('piezas/refuerza/tiktok-2', 720, 1280, 'TikTok de Refuerza: cómo evaluamos un edificio de 10 pisos antes de reforzarlo'),
      video('piezas/refuerza/tiktok-3', 720, 1280, 'TikTok de Refuerza: ¿qué grietas estructurales son peligrosas?'),
      video('piezas/refuerza/tiktok-4', 576, 1024, 'TikTok de Refuerza: el Ing. Iván Traverso explica el reforzamiento de una vivienda de adobe en Chupuro'),
      video('piezas/refuerza/tiktok-5', 576, 1024, 'TikTok de Refuerza: el equipo de emergencia estructural inspecciona una vivienda de adobe en Chupuro'),
      video('piezas/refuerza/tiktok-6', 576, 1048, 'TikTok de Refuerza: por qué reforzar con fibra de carbono'),
    ],
  },
  {
    id: 'goalerz', nombre: 'Goalerz', logo: 'clientes/goalerz.webp', color: '#3b4bff', interior: SALA, // azul #0811a0
    bandera: { tela: '#081194', ribete: '#ff6b1f' },
    funciones: ['Redacción creativa de contenido', 'Análisis de medios digitales', 'Creación de estrategias de marketing', 'Edición de videos', 'Gestión de redes sociales'],
    porPantalla: 2,   // pedido del usuario: 2 videos por diapositiva
    piezas: [
      video('piezas/goalerz/video-1', 720, 1280, 'Reel de Goalerz: pack fútbol'),
      video('piezas/goalerz/basket', 720, 1280, 'Reel de Goalerz: pelota de básquet'),
      video('piezas/goalerz/futsal', 720, 1280, 'Reel de Goalerz: pelotas de futsal'),
      video('piezas/goalerz/locos', 720, 1280, 'Reel de Goalerz: los locos Goalerz'),
    ],
  },
  {
    id: 'manpan', nombre: 'Grupo Man Pan', logo: 'clientes/manpan.webp', color: '#1f78e0', fondo: '#fff', ajuste: 'contain', margen: '5%', interior: SALA, // azul #0058a5
    bandera: { tela: '#ffffff', ribete: '#0058a5' },
    funciones: ['Redacción creativa de contenido', 'Análisis de medios digitales', 'Creación de grillas de contenido', 'Gestión de redes sociales'],
    // evento "Empresarios en Acción", Huánuco 2021 (Behance y Canva), en el orden de la campaña
    piezas: [
      post('piezas/manpan/post-1.webp?v=2', 1080, 1080, 'Post de Grupo Man Pan: Empresarios en Acción, Huánuco 2021', 'Pre-evento'),
      post('piezas/manpan/mailing-1.webp', 599, 1750, 'Mailing de Grupo Man Pan: invitación a las marcas participantes', 'Pre-evento'),
      post('piezas/manpan/mailing-2.webp', 599, 2021, 'Mailing de Grupo Man Pan: cronograma de charlas, rueda de negocios y talleres', 'Pre-evento'),
      video('piezas/manpan/ponentes', 720, 720, 'Video de Grupo Man Pan: los ponentes del evento', 'Pre-evento'),
      video('piezas/manpan/productos', 720, 720, 'Video de Grupo Man Pan: Ponte en Acción, sus productos', 'Productos'),
      video('piezas/manpan/video-1', 426, 240, 'Video de Grupo Man Pan: sus equipos de panadería', 'Productos'),
      post('piezas/manpan/whatsapp.webp', 598, 598, 'Comunicación por WhatsApp de Grupo Man Pan: bienvenidos a Empresarios en Acción', 'Evento'),
      post('piezas/manpan/itinerario.webp', 599, 1068, 'Itinerario diario de Grupo Man Pan: bienvenidos al día 1', 'Evento'),
      post('piezas/manpan/notificacion-1.webp', 598, 598, 'Notificación de Grupo Man Pan: apertura, presentación del evento', 'Evento'),
      post('piezas/manpan/notificacion-2.webp', 598, 598, 'Notificación de Grupo Man Pan: charlas magistrales', 'Evento'),
      video('piezas/manpan/post-evento', 1280, 720, 'Video post evento de Grupo Man Pan: una experiencia única', 'Post-evento'),
    ],
  },
  {
    id: 'choza', nombre: 'Choza Náutica Pueblo Libre', logo: 'clientes/choza.webp', color: '#0fcf93', interior: SALA, // verde #03b481
    bandera: { tela: '#07b380', ribete: '#ffffff' },
    funciones: ['Redacción creativa de contenido', 'Creación de estrategias de marketing'],
    piezas: [
      post('piezas/choza/post-1.webp?v=2', 1181, 1181, 'Post de La Choza Náutica: situación sentimental'),
      video('piezas/choza/video-1', 360, 468, 'Video de La Choza Náutica Pueblo Libre: el local'),
    ],
  },
  null,
  null,
]

// los palcos libres ("Disponible") también se pueden visitar: misma sala y la tele invita a
// contactarme para que una marca aparezca ahí (PalcoTele.jsx, pantalla de contacto)
// color: el rojo de las butacas del estadio (#823a41 en la foto), un poco más vivo para la pantalla
export const LIBRE = { libre: true, nombre: 'Palco disponible', color: '#c23a46', interior: SALA, piezas: [] }

// el cliente de un palco, o el palco libre
export const palcoDe = (i) => CLIENTES[i] ?? LIBRE
