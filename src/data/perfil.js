// Contenido de la presentación (tomado del CV 2026). Edita aquí los textos.

export const PERFIL = {
  saludo: 'Soy Leonardo Yactayo',
  ubicacion: 'Lima, Perú',
  // la carta de la presentación y su ficha (Carta.jsx / Ficha.jsx)
  edad: 25,
  experiencia: 5,                    // "más de 5 años" (la bio) → se muestra +5
  empresas: 10,                      // se muestra +10 (lo pidió el usuario)
  foto: 'persona/leonardo.webp?v=2',  // su foto sin fondo (recortada en la PC; v2 = la foto en alta, 1100 px)
  etiquetas: ['Content Creator', 'Digital Marketer'],
  // Basado en el perfil profesional del CV.
  // **así** = palabra clave resaltada con el color de acento (usar pocas).
  bio: [
    '**Publicista y marketero digital** con **más de 5 años** de experiencia gestionando medios para marcas. He liderado equipos creativos de producción audiovisual, además de analizar campañas de pauta en Meta, TikTok y Google Ads.',
    'Me especializo en **creación de contenido**, eventos, activaciones de marca y gestión de clientes en CRM. Optimizo cada campaña a partir de **datos, KPIs y ROI**, con apoyo de herramientas de **inteligencia artificial**.',
    'Destaco por mi pensamiento crítico, inteligencia emocional y comunicación efectiva.',
  ],
}

// Datos de contacto: la pantalla gigante del final (Marcador.jsx) y las teles de los palcos
// disponibles muestran lo mismo (PantallaContacto.jsx), solo estos datos, como pidió el usuario.
// telefono: los grupos de cifras (van juntos en una casilla, separados por un espacio)
// Enlaces: el número abre WhatsApp con un mensaje ya escrito (el general o el del palco);
// "Contáctame" abre Gmail con un correo nuevo dirigido a mí, SIN asunto ni mensaje (pedido del
// usuario: que lo escriba quien contacta). El correo escrito en la pantalla es solo texto.
// "Ver CV" abre el PDF del CV 2026 (public/cv).
const WHATSAPP = '51931389583'   // el del CV 2026
const CORREO = 'leonardoyactayo@gmail.com'
const whatsapp = (texto) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`
const correoCodificado = encodeURIComponent(CORREO)
const gmailWeb = `https://mail.google.com/mail/?view=cm&fs=1&to=${correoCodificado}`
const navegador = globalThis.navigator
const agente = navegador?.userAgent ?? ''
const esIOS = /iPhone|iPad|iPod/i.test(agente)
  || (navegador?.platform === 'MacIntel' && navegador.maxTouchPoints > 1)

function enlaceGmail() {
  if (esIOS) return { href: `googlegmail:///co?to=${correoCodificado}` }
  if (/Android/i.test(agente)) {
    return {
      href: `intent:${CORREO}#Intent;scheme=mailto;action=android.intent.action.SENDTO;package=com.google.android.gm;S.browser_fallback_url=${encodeURIComponent(gmailWeb)};end`,
    }
  }
  return { href: gmailWeb, target: '_blank', rel: 'noopener noreferrer' }
}

export const ENLACE_GMAIL = enlaceGmail()
const MENSAJES = {
  general: 'Hola Leonardo, vi tu portafolio y me gustaría conversar contigo.',
  palco: 'Hola Leonardo, vi tu portafolio y quiero que mi marca aparezca en uno de tus palcos.',
}
export const DATOS = {
  nombre: ['Leonardo', 'Yactayo'],
  cargo: 'Content Creator / Digital Marketer',   // el mismo del título de la portada
  correo: CORREO,
  telefono: ['+51', '931', '389', '583'],
  cv: 'cv/CV-Leonardo-Yactayo-2026.pdf',   // copia de CV/CV Leonardo Yactayo 2026.pdf
  enlaces: Object.fromEntries(Object.entries(MENSAJES).map(([k, texto]) => [k, { whatsapp: whatsapp(texto) }])),
}

export const EDUCACION = [
  {
    titulo: 'Publicidad y Marketing Digital',
    lugar: 'Escuela de Educación Superior Toulouse Lautrec',
    detalle: 'Egresado · 2023',
  },
]

// icono: clave de src/intro/iconos.js (Simple Icons) · img: logo en public/herramientas (blanco)
// grupo: cómo se agrupan en la ficha (Ficha.jsx)
export const HERRAMIENTAS = [
  { nombre: 'Meta Ads', icono: 'meta', grupo: 'Ads' },
  { nombre: 'TikTok Ads', icono: 'tiktok', grupo: 'Ads' },
  { nombre: 'Google Ads', icono: 'googleads', grupo: 'Ads' },
  { nombre: 'Canva', img: 'herramientas/canva.png', grupo: 'Diseño y video' },
  { nombre: 'CapCut', img: 'herramientas/capcut.png', grupo: 'Diseño y video' },
  { nombre: 'Claude', icono: 'claude', grupo: 'IA' },
  { nombre: 'ChatGPT', img: 'herramientas/chatgpt.png', grupo: 'IA' },
  { nombre: 'Gemini', icono: 'gemini', grupo: 'IA' },
]

export const EXPERIENCIA = [
  { anios: '2025 — 2026', cargo: 'Coordinador de Marketing', empresa: 'Refuerza Ingeniería y Construcción' },
  { anios: '2025', cargo: 'Content Creator · Analista de Medios Digitales', empresa: 'Pele Sport' },
  { anios: '2023 — 2024', cargo: 'Content Creator · Community Manager', empresa: 'Haos Brand' },
  { anios: '2021', cargo: 'Content Creator · Analista de Medios Digitales', empresa: 'Flip Comunicaciones' },
]
