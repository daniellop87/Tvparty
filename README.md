# TV Party

40 minijuegos para jugar en familia en la tele, de 1 a 10 jugadores. Cada móvil es un mando: se entra escaneando un QR, sin instalar nada ni crear cuentas.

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
2. Escanead el QR con el móvil, poned nombre y elegid personaje. Los móviles tienen que llegar al servidor: lo normal es estar en la misma wifi.
3. Quien entra primero manda: elige juego y duración en su móvil. También se puede con las flechas y el OK del mando de la tele.

Usa la IP del servidor y no `localhost`: el QR lleva a la misma dirección que has abierto en la tele.

## Juegos

### Palabras

### Palabras

| Juego | De qué va | Mando | Mín. |
|---|---|---|---|
| Letras en guerra | Une letras para formar palabras y fastidia a los demás con jugarretas | Letras táctiles y jugarretas | 1 |
| Crucigrama | Un crucigrama para todos: cada palabra es de quien la resuelva | Lista de definiciones | 1 |
| Sopa de letras | La misma sopa para todos. Quien ve la palabra, se la queda | Sopa táctil | 1 |
| Palabra oculta | Cinco letras, seis intentos y todos a la vez | Teclado propio | 1 |
| El panel | La frase se destapa letra a letra. Resuélvela antes que nadie | Teclado | 1 |
| Nueve letras | Nueve letras para formar la palabra más larga | Fichas | 1 |
| Bomba de palabras | Escribe una palabra con esa sílaba antes de que explote | Teclado | 2 |

### Saber

| Juego | De qué va | Mando | Mín. |
|---|---|---|---|
| Trivial relámpago | Cuatro respuestas, una buena. Cuanto antes, más puntos | Respuestas | 1 |
| A ojo | Nadie se sabe el número. Gana quien más se acerque | Teclado numérico | 1 |
| Cálculo veloz | Operaciones contrarreloj, cada vez más difíciles | Respuestas | 1 |

### Equipos

| Juego | De qué va | Mando | Mín. |
|---|---|---|---|
| Palabras en clave | Una pista para muchas palabras. Y una casilla que lo revienta todo | Mapa secreto o casillas | 4 |
| Lo más típico | Di lo que diría todo el mundo. Tres fallos y el rival te lo roba | Teclado | 2 |
| En la misma onda | ¿Pensáis igual? Acertad en qué punto del dial está tu compañero | Dial táctil | 4 |
| Duelo de pinceles | Dos dibujan lo mismo a la vez. Gana el equipo que antes lo adivine | Lienzo o teclado | 4 |
| Guerra de pintura | Dos equipos, dos pinturas. Que no quede suelo del color rival | Cruceta | 2 |
| Regata | Remad a la vez o daréis vueltas. Se permite gritar | Botón | 2 |
| Palabra prohibida | Haz que tu equipo adivine la palabra sin decir las vetadas | Carta secreta | 4 |
| Mímica | Sin hablar: solo gestos. Tu equipo tiene que adivinarlo | Carta secreta | 4 |
| Trivial por equipos | Dos equipos, una pregunta. Poneos de acuerdo, y rápido | Respuestas | 2 |
| Fútbol chapas | Dos equipos, un balón y muchos empujones | Joystick | 2 |
| Tira y afloja | Dos equipos, una cuerda. ¡Tirad todos a la vez! | Dos botones | 2 |

### Adivinar

| Juego | De qué va | Mando | Mín. |
|---|---|---|---|
| Manos largas | Roba, vigila o trabaja. Todos eligen a la vez y nadie es de fiar | Objetivos | 3 |
| Trola | Inventa una mentira creíble y descubre la verdad | Teclado | 2 |
| El impostor | Todos saben la palabra secreta… menos uno, que disimula | Carta secreta | 3 |
| Frase loca | Completa la frase con la mayor tontería. Se vota la mejor | Teclado | 3 |
| ¿A quién le pega? | ¿Quién de la familia haría eso? Señala sin piedad | Votación | 3 |
| Garabatos | Dibuja con el dedo en el móvil; sale en directo en la tele | Lienzo táctil | 2 |

### Acción

| Juego | De qué va | Mando | Mín. |
|---|---|---|---|
| Sumo | Echa a los demás de la isla a empujones. ¡Y se encoge! | Joystick | 2 |
| Patata caliente | Pilla-pilla con bomba: tócale a otro antes de que explote | Joystick | 2 |
| Motos de luz | Tu moto deja un muro de luz. Encierra a los demás | Cruceta | 2 |
| Pinta el suelo | Cubre de tu color todo lo que puedas. Se puede pisar al rival | Cruceta | 2 |
| Lluvia de estrellas | Atrapa lo que brilla y esquiva las bombas | Joystick | 1 |
| ¡Salta! | Un solo botón: saltar. Los obstáculos van cada vez más rápido | Un botón | 1 |
| Carrera loca | Alterna los pies a toda velocidad hasta la meta | Dos botones | 1 |

### Reflejos

| Juego | De qué va | Mando | Mín. |
|---|---|---|---|
| Semáforo | Toca cuando la tele se ponga en verde. Ni antes, ni después | Un botón | 1 |
| Crono ciego | Para el reloj en el segundo exacto… sin ver el reloj | Un botón | 1 |
| El globo | Infla para ganar más… pero si explota, te quedas a cero | Dos botones | 1 |
| Simón | Memoriza la secuencia de colores y repítela en el móvil | Cuatro colores | 1 |
| El intruso | Uno de los dibujos es distinto. Encuéntralo el primero | Cuadrícula | 1 |
| Cuenta ovejas | Cruzan la pantalla a toda pastilla. ¿Cuántas has visto? | Teclado numérico | 1 |

- **Maratón**: cinco juegos al azar seguidos, con campeón final.
- **Modo peques**: preguntas fáciles y ritmo más lento. El maratón evita entonces los juegos que obligan a escribir frases.
- **Estrellas**: cada juego reparte 5, 3, 2 y 1, y se acumulan mientras la sala siga abierta.

## Durante la partida

- Si un móvil se bloquea o pierde la wifi, al volver recupera su sitio y sus puntos. La tele también se puede recargar.
- Quien llega tarde entra en el siguiente juego.
- En el menú de quien manda se puede saltar una fase o terminar el juego. Si se desconecta, manda el siguiente.
- Mientras esperas puedes lanzar tomates, tartas, zapatillas, gallinas y besos a quien quieras. Vuelan en la tele y manchan su móvil, salvo que esté jugando en ese momento.
- Al acabar hay gala de premios: hasta cuatro medallas, cada una con una estrella extra. Quien gana lleva corona en el siguiente juego y quien queda en último lugar, nariz de payaso (nunca en modo peques).
- Quien manda elige desde el móvil si la tele suena con música, sin ella o en silencio. La tecla M de la tele hace lo mismo. Los navegadores piden pulsar OK o hacer clic una vez en la tele para activar el sonido.

## Sonido

De serie, la música (seis canciones originales) y los efectos se sintetizan en la propia tele, sin archivos. Con una clave de [ElevenLabs](https://elevenlabs.io) puedes grabar además un presentador que lee juegos y preguntas, efectos realistas y canciones producidas:

```bash
echo "ELEVENLABS_API_KEY=tu_clave" >> .env
npm run audio                                  # enseña qué falta y pregunta antes de gastar
npm run audio -- --solo=efectos,voces          # por partes: efectos, voces, preguntas, musica
npm run audio -- --rehacer=lobby               # vuelve a grabar una pieza que no guste
npm run audio -- --voces                       # voces de tu cuenta, para ELEVENLABS_VOICE_ID
```

Con Docker: `docker compose run --rm tvparty npm run audio`. Las grabaciones quedan en un volumen aparte.

La clave solo la usa ese comando; nunca llega a la tele ni a los móviles. Si se corta a medias, al repetirlo sigue por donde iba. Lo que no esté grabado suena sintetizado, y las voces que falten, simplemente no se oyen. Si cambias una pregunta o una frase, solo se graba esa. Las notas de Simón son siempre sintetizadas, porque tienen que estar afinadas. Los textos y las descripciones están en `server/audio.js`; las canciones de serie, en `public/js/sound.js`.

## Configuración

| Variable | Por defecto | Para qué |
|---|---|---|
| `PORT` | `3000` | Puerto del servidor |
| `PUBLIC_URL` | la que abre la tele | Dirección que se pone en el QR |
| `AUDIO_DIR` | `audio` | Carpeta de las grabaciones |

Detrás de un proxy inverso hay que permitir WebSocket en `/ws` y reenviar `X-Forwarded-Proto` y `Host`. No hay contraseñas: quien sepa el código de la sala puede entrar. Las salas viven en memoria y se pierden al reiniciar.

## Añadir cosas

- **Preguntas, palabras y frases**: listas editables en `server/content/`.
- **Un juego nuevo**: exporta un objeto con `async run(g)` en `server/games/` y añádelo a `server/games/index.js`. `g.ask()` pregunta a los móviles, `g.live()` es el bucle en tiempo real, `g.show()` enseña algo en la tele y `g.award()` da puntos.
- **Ilustraciones**: vectores dibujados a mano en `public/js/art.js`; el icono de un juego lleva su mismo `id`.
- **Ilustraciones**: vectores dibujados a mano en `public/js/art.js`; el icono de un juego lleva su mismo `id`.
- **Pantallas de tele** en `public/js/scenes.js` y **mandos** en `public/js/pads.js`. El código de la tele se mantiene en ES2017 por los navegadores de teles antiguas.

```bash
npm test   # juega los 40 juegos enteros con bots, con 10 jugadores y con el mínimo
```

Fuente Gabarito, con licencia OFL (texto en `public/fonts/`).
