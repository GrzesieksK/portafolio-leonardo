/*
  Control de la gente de los palcos desde afuera (lo usa PalcoInterior al entrar a un palco):
    palco: la puerta de qué palco se abre a la fuerza (-1 = ninguna)
    o:     cuánto (0 cerrada … 1 abierta); se suma a lo que haga la escena
    oculto: el interior tapa todo el estadio: no hace falta dibujar (el tiempo queda quieto)
  Y desde Palcos.jsx (la gente va ENCIMA de las líneas, así que el oscurecido se lo pone ella):
    sel:   palco encendido (-1 = ninguno) → todo lo demás se oscurece
    hueco: silueta del palco que queda sin oscurecer (sigue mientras se aclara)
*/
export const control = { palco: -1, o: 0, oculto: false, sel: -1, hueco: null }
