# TV Party

24 minijuegos para jugar en familia en la tele, de 1 a 10 jugadores. Cada móvil es un mando: se entra escaneando un QR, sin instalar nada ni crear cuentas.

## Ponerlo en marcha

Con Docker:

```bash
docker compose up -d --build
```

O con Node 20 o superior:

```bash
npm install
npm start
```

1. En la tele, abre `http://IP-DEL-SERVIDOR:3000` con su navegador (o conecta un PC o portátil por HDMI). Pulsa OK para activar el sonido.
2. Escanead el QR con el móvil, poned nombre y elegid cara. Los móviles tienen que llegar al servidor: lo normal es estar en la misma wifi.
3. Quien entra primero manda: elige juego y duración en su móvil. También se puede con las flechas y el OK del mando de la tele.

Usa la IP del servidor y no `localhost`: el QR lleva a la misma dirección que has abierto en la tele.

## Juegos

| Juego | De qué va | Mando | Mín. |
|---|---|---|---|
| 🥊 Sumo | Empuja a los demás fuera de una isla que encoge | Joystick | 2 |
| ⚽ Fútbol chapas | Dos equipos y un balón | Joystick | 2 |
| 🥔 Patata caliente | Pilla-pilla con bomba | Joystick | 2 |
| 🏍️ Motos de luz | Encierra a los demás con tu estela | Cruceta | 2 |
| 🖌️ Pinta el suelo | Cubre más suelo que nadie | Cruceta | 2 |
| ⭐ Lluvia de estrellas | Atrapa estrellas, esquiva bombas | Joystick | 1 |
| 🦘 ¡Salta! | Carrera de obstáculos | Un botón | 1 |
| 🏃 Carrera loca | Alterna los pies hasta la meta | Dos botones | 1 |
| 🪢 Tira y afloja | Dos equipos y una cuerda | Dos botones | 2 |
| 🚦 Semáforo | Toca cuando salga verde | Un botón | 1 |
| ⏱️ Crono ciego | Para el reloj sin verlo | Un botón | 1 |
| 🎈 El globo | Infla o asegura los puntos | Dos botones | 1 |
| 🎵 Simón | Repite la secuencia de colores | Cuatro colores | 1 |
| 🔍 El intruso | Encuentra el dibujo distinto | Cuadrícula | 1 |
| 🐑 Cuenta ovejas | ¿Cuántas han pasado? | Teclado numérico | 1 |
| 🧮 Cálculo veloz | Operaciones contrarreloj | Respuestas | 1 |
| 🧠 Trivial relámpago | Preguntas de cultura general | Respuestas | 1 |
| 📏 A ojo | Acércate más al número | Teclado numérico | 1 |
| 🎨 Garabatos | Dibuja y que lo adivinen | Lienzo táctil | 2 |
| 💣 Bomba de palabras | Una palabra con esa sílaba, ya | Teclado | 2 |
| 🤥 Trola | Cuela tu mentira entre verdades | Teclado | 2 |
| 💬 Frase loca | La respuesta más graciosa gana | Teclado | 3 |
| 👉 ¿A quién le pega? | Vota quién lo haría | Votación | 3 |
| 🕵️ El impostor | Todos saben la palabra menos uno | Carta secreta | 3 |

- **Maratón**: cinco juegos al azar seguidos, con campeón final.
- **Modo peques**: preguntas fáciles y ritmo más lento. El maratón evita entonces los juegos que obligan a escribir frases.
- **Estrellas**: cada juego reparte 5, 3, 2 y 1, y se acumulan mientras la sala siga abierta.

## Durante la partida

- Si un móvil se bloquea o pierde la wifi, al volver recupera su sitio y sus puntos. La tele también se puede recargar.
- Quien llega tarde entra en el siguiente juego.
- En el menú ☰ de quien manda se puede saltar una fase o terminar el juego. Si se desconecta, manda el siguiente.
- La tecla M en la tele apaga el sonido.

## Configuración

| Variable | Por defecto | Para qué |
|---|---|---|
| `PORT` | `3000` | Puerto del servidor |
| `PUBLIC_URL` | la que abre la tele | Dirección que se pone en el QR |

Detrás de un proxy inverso hay que permitir WebSocket en `/ws` y reenviar `X-Forwarded-Proto` y `Host`. No hay contraseñas: quien sepa el código de la sala puede entrar. Las salas viven en memoria y se pierden al reiniciar.

## Añadir cosas

- **Preguntas, palabras y frases**: listas editables en `server/content/`.
- **Un juego nuevo**: exporta un objeto con `async run(g)` en `server/games/` y añádelo a `server/games/index.js`. `g.ask()` pregunta a los móviles, `g.live()` es el bucle en tiempo real, `g.show()` enseña algo en la tele y `g.award()` da puntos.
- **Pantallas de tele** en `public/js/scenes.js` y **mandos** en `public/js/pads.js`. El código de la tele se mantiene en ES2017 por los navegadores de teles antiguas.

```bash
npm test   # juega los 24 juegos enteros con bots, con 10 jugadores y con el mínimo
```

Fuentes Bowlby One y Rubik, con licencia OFL (textos en `public/fonts/`).
