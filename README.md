# Sofarra

131 minijuegos (121 todo el año y 10 de temporada) para jugar en familia en la tele, de 1 a 10 jugadores. Cada móvil es un mando: se entra escaneando un QR, sin instalar nada ni crear cuentas.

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

1. En la tele, abre `http://IP-DEL-SERVIDOR:3000` con su navegador (o conecta un PC o portátil por HDMI) y elige «Jugar en esta pantalla». Las LG y Samsung entran directas. Pulsa OK para activar el sonido.
2. Escanead el QR con el móvil, poned nombre y elegid personaje. Los móviles tienen que llegar al servidor: lo normal es estar en la misma wifi.
3. Quien entra primero manda: elige juego y duración en su móvil. También se puede con las flechas y el OK del mando de la tele.

Usa la IP del servidor y no `localhost`: el QR lleva a la misma dirección que has abierto en la tele.

### Explicación y puntos por rapidez

Al entrar en un juego, la tele lo explica en tres pantallas (de qué va, cómo se juega y cómo se puntúa) y el presentador las lee. Se pasa cuando todos pulsan «Entendido», cuando quien manda pulsa «Empezar ya» o con el OK del mando de la tele. Si toda la mesa ya lo ha visto esa noche, sale solo un resumen. Las reglas siguen a mano en el menú del móvil, en «Cómo se juega». Los textos están en `server/content/guide.js`.

En los juegos de contestar, acertar da una parte fija y el resto depende del tiempo. La tele enseña lo que ha tardado cada persona, y se descuenta el retardo de su conexión para que no pierda quien tiene peor wifi.

## Que se actualice solo

No hay que instalar nada más: lo hace la propia aplicación, con Docker o sin él.

- Cada cinco minutos mira en GitHub la última versión de la rama principal que haya pasado **todas las pruebas**. Una a medias o con fallos no llega.
- La baja, comprueba que arranca y se cambia cuando no hay nadie jugando. Las pantallas abiertas se recargan solas.
- Si la nueva no arranca, se queda la de antes. Si se cae nada más ponerse, vuelve la anterior.
- En `/admin`, sección Sistema, se ve la versión puesta. Desde ahí se busca al momento, se fuerza aunque haya gente jugando, se vuelve a la anterior o se reinicia.

Las versiones bajadas se guardan en `AUDIO_DIR/.versiones`, así que esa carpeta tiene que admitir escritura; lo instalado a mano no se toca. Si se instala otra versión a mano, manda esa. `ACTUALIZAR=no` lo apaga. Con systemd, `scripts/instalar.sh` instala una versión en `/opt/tvparty` y vuelve a la anterior si no arranca. En una carpeta con `.git` viene apagado, para no estorbar a quien programa; `ACTUALIZAR=si` lo enciende.

El servidor ejecuta lo que haya en la rama principal del repositorio: quien pueda escribir en ella puede cambiar lo que corre en el servidor.

### En una tele LG (webOS), Samsung o cualquier otra con navegador

1. Abre el navegador de la tele y escribe `IP-DEL-SERVIDOR:3000`. Reconoce que es una tele y muestra la pantalla del juego; si no, añade `/tv`.
2. Pulsa OK para que haya sonido y guárdala en favoritos.

Hace falta un navegador equivalente a Chrome 68 o posterior: en LG, los modelos de 2020 en adelante. En teles anteriores, usa un aparato con Google TV o un ordenador por HDMI.


## Modalidades

Quien manda elige en su móvil cómo se juega, y cada persona elige en el suyo su bando o su pareja.

- **Cada cual por su cuenta.** Todos contra todos. En los juegos por equipos, se reparten al azar.
- **Chicas contra chicos.** Dos bandos fijos toda la noche. Quien no quiera elegir puede poner «Donde haga falta» y cae en el más pequeño. Los juegos por equipos enfrentan a los dos bandos y en los demás cuenta la media, así que da igual que uno tenga más gente.
- **Parejas contra parejas.** Desde cuatro personas. Se toca el nombre de la pareja, o se empareja al azar. Si sois impares, alguien va en trío. En los juegos por equipos nadie se separa de su pareja.
- **En pareja.** Solo dos personas, con los juegos «solo para dos».

Tras cada juego la tele enseña quién gana y cómo va la noche. El maratón y «Sorpréndeme» eligen juegos que encajen con la modalidad.

## Juegos

### Risas

Las respuestas salen de una en una en la tele y cada móvil reacciona en directo: las risas llenan el risómetro y puntúan.

| Juego | De qué va | Mando | Mín. |
|---|---|---|---|
| Frase loca | Completa la frase con la mayor tontería. Se vota la mejor | Teclado | 3 |
| Carta ganadora | Una frase con un hueco y seis cartas absurdas. Suelta la más bestia | Cartas | 3 |
| Bocadillos | Dos de vosotros salís en una viñeta. ¿Qué contesta el segundo? | Teclado | 3 |
| Duelo de frases | Dos ingenios, una misma frase y el público decide quién gana | Teclado y votación | 3 |
| El culebrón | Cada cual escribe un trozo sin ver el resto y alguien lee la historia en voz alta | Teclado | 3 |
| Con sentimiento | Di una frase tonta como un pirata o en plan telenovela. ¿Lo pillarán? | Papel secreto y respuestas | 3 |
| ¿A quién le pega? | ¿Quién de la familia haría eso? Señala sin piedad | Votación | 3 |
| ¿Quién lo ha dicho? | Confesiones anónimas. Descubre de quién es cada una | Teclado y nombres | 3 |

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
| Tutti frutti | Una letra, cuatro categorías y alguien que grita ¡stop! | Cuatro casillas y ¡stop! | 2 |

### Saber

| Juego | De qué va | Mando | Mín. |
|---|---|---|---|
| Trivial relámpago | Cuatro respuestas, una buena. Cuanto antes, más puntos | Respuestas | 1 |
| A ojo | Nadie se sabe el número. Gana quien más se acerque | Teclado numérico | 1 |
| Cálculo veloz | Operaciones contrarreloj, cada vez más difíciles | Respuestas | 1 |
| Ponlo en orden | ¿Qué fue antes? ¿Qué pesa más? Coloca las cuatro cosas en su sitio | Tocar en orden | 1 |
| Muy de cerca | La lupa se aleja poco a poco. ¿Qué estás viendo? | Respuestas | 1 |
| ¿Más o menos? | ¿Lo siguiente tiene más o menos? La racha vale cada vez más | Dos botones | 1 |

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
| Penaltis | Tanda de penaltis: uno tira, otro se lanza y el resto sufre | Portería | 2 |
| Nave en apuros | Todos a una: tu móvil da órdenes que solo puede cumplir otra persona. ¡A gritos! | Botones | 2 |
| **¿Qué dirán?** | Un equipo opina y el otro adivina su respuesta más votada | Elegir | 4 |
| **Duelo de campeones** | Sale una prueba, cada equipo manda a alguien y se baten uno contra uno | Votar y tocar | 4 |
| **¿A que no?** | Apostad cuántas cosas decís en treinta segundos. Los rivales cuentan | Elegir y tocar | 4 |

### Parejas

| Juego | De qué va | Mando | Mín. |
| --- | --- | --- | --- |
| **Media naranja** | Uno contesta por sí mismo y su pareja adivina qué ha puesto | Elegir | 2 |
| **Tú o yo** | ¿Quién ronca más? Hay que señalar a la misma persona | Elegir | 2 |
| **La misma palabra** | Dos palabras y cuatro intentos para escribir a la vez la misma | Teclado | 2 |
| **El lazarillo** | Uno ve el laberinto y el otro lo recorre a ciegas | Mapa y flechas | 2 |
| **Al unísono** | Tocar los dos móviles en el mismo instante | Tocar | 2 |
| **Tres piernas** | Carrera por turnos: tú, yo, tú, yo | Machacar | 2 |
| **De sobremesa** | Cartas para hablar con calma. Solo para dos | Elegir | 2 |
| **Verdad, reto o beso** | Tu pareja decide si ha valido. Solo para dos | Elegir | 2 |
| **El que pierda, friega** | Cinco duelos relámpago con algo en juego. Solo para dos | Tocar | 2 |

### Movimiento

El móvil se inclina, se agita y se balancea. Hace falta entrar por HTTPS: en `http://192.168…` el navegador no da los sensores. En Android funcionan sin preguntar; en iPhone hay que tocar «Activa el movimiento» una vez. Quien no tenga sensores, o no dé permiso, juega con el dedo. El móvil no se suelta nunca.

| Juego | De qué va | Mando | Mín. |
| --- | --- | --- | --- |
| **La bomba de nitro** | Un móvil es la bomba y pasa de mano en mano. Cada meneo la calienta | Un móvil para todos | 2 |
| **La bandeja** | Una copa sobre el móvil y un barco que se mueve | Inclinar | 1 |
| **Duelo del oeste** | Móvil apuntando al suelo y a desenfundar cuando lo diga la tele | Subir el brazo | 2 |
| **Estatuas de verdad** | Bailar con música y congelarse cuando para. El sensor lo nota | Bailar | 2 |
| **Agita la botella** | Diez segundos agitando y a ver qué tapón llega más alto | Agitar | 1 |
| **La caja fuerte** | Girar el móvil como una rueda y seguir los clics | Girar | 1 |
| **Baile sincronizado** | Por parejas, moverse igual y a la vez | Bailar | 2 |
| **Pulso de piedra** | Aguantar sin temblar mientras la tele pide cosas raras y dibuja el pulso | Quietud | 1 |
| **El cable** | Llevar la anilla por el cable sin rozarlo | Inclinar | 1 |
| **Ángulo perfecto** | Clavar el ángulo que pide la tele, sin transportador | Inclinar | 1 |
| **Microgestos** | Una orden, dos segundos, y cada vez menos | Gestos | 1 |
| **La bolera del salón** | Balancear el brazo y tirar los bolos, con efecto si lo ladeas | Balancear | 1 |
| **La catana** | Uno ataca y el otro para el golpe justo a tiempo | Tajo | 2 |
| **Tenis de sofá** | Dos equipos y una pelota cada vez más rápida | Raquetazo | 2 |
| **De pesca** | Quieto hasta que pique de verdad, y entonces un tirón | Tirón | 1 |
| **¿Cuántas canicas?** | Ladear el móvil y contar a oído las canicas que lleva dentro | Inclinar | 1 |
| **Al volante** | Carrera de coches con el móvil de volante, curvas, turbos y choques | Girar | 1 |
| **Vuelta a la tortilla** | Golpe de muñeca, y a recogerla con la sartén recta | Lanzar | 1 |
| **Minigolf de salón** | Ladear para apuntar y balancear el brazo para golpear | Balancear | 1 |

### Habilidad

| Juego | De qué va | Mando | Mín. |
| --- | --- | --- | --- |
| **Corte perfecto** | Cortar una pizza, un pez o un calcetín justo por donde pide la tele | Trazo | 1 |
| **Círculo perfecto** | Un círculo de un trazo, con nota de cero a cien | Trazo | 1 |
| **La grúa** | La máquina de peluches de la feria, con sus resbalones | Tocar | 1 |
| **Alunizaje** | Posar la nave con toques de motor antes de quedarse sin combustible | Mantener | 1 |

### Adivinar

| Juego | De qué va | Mando | Mín. |
|---|---|---|---|
| Manos largas | Roba, vigila o trabaja. Todos eligen a la vez y nadie es de fiar | Objetivos | 3 |
| Trola | Inventa una mentira creíble y descubre la verdad | Teclado | 2 |
| El impostor | Todos saben la palabra secreta… menos uno, que disimula | Carta secreta | 3 |
| Garabatos | Dibuja con el dedo en el móvil; sale en directo en la tele | Lienzo táctil | 2 |
| ¿Me conoces? | Una pregunta sobre alguien de la sala. ¿Sabes qué contestará? | Respuestas | 3 |
| Telepatía | Escribe lo mismo que otra persona. Pero solo una | Texto | 3 |

### Suerte

| Juego | De qué va | Mando | Mín. |
|---|---|---|---|
| Una más | Pide otra carta o plántate: una repetida te deja a cero | Dos botones | 1 |
| Cara de póker | Pon una carta boca abajo y jura que es la buena. El resto decide si mientes | Cartas y voto | 3 |
| Carrera de patos | Apuesta en plena carrera: cuanto antes, más ganas. Y luego, a animar | Lista y un botón | 1 |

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
| Suelo frágil | El suelo se cae a trozos por donde pisas. No te pares | Joystick | 2 |
| Un, dos, tres | Corre cuando no mira. Si te pilla moviéndote, atrás | Mantener pulsado | 2 |
| Agujeros glotones | Eres un agujero: traga, crece y trágate a los demás | Joystick | 1 |
| Puente de cristal | Izquierda o derecha. Fíjate en quien se cae y recuerda el camino | Dos botones | 2 |

### Reflejos

| Juego | De qué va | Mando | Mín. |
|---|---|---|---|
| Semáforo | Toca cuando la tele se ponga en verde. Ni antes, ni después | Un botón | 1 |
| Crono ciego | Para el reloj en el segundo exacto… sin ver el reloj | Un botón | 1 |
| El globo | Infla para ganar más… pero si explota, te quedas a cero | Dos botones | 1 |
| Simón | Memoriza la secuencia de colores y repítela en el móvil | Cuatro colores | 1 |
| El intruso | Uno de los dibujos es distinto. Encuéntralo el primero | Cuadrícula | 1 |
| Cuenta ovejas | Cruzan la pantalla a toda pastilla. ¿Cuántas has visto? | Teclado numérico | 1 |
| La torre | Suelta cada bloque en el momento justo y sube más que nadie | Botón | 1 |
| Parejas | El memory de toda la vida, pero a la carrera y cada uno con su móvil | Cartas | 1 |
| Gallina al vuelo | Un toque, un aleteo. Pasa entre las vallas | Un botón | 1 |
| Teclas locas | Toca la tecla oscura de abajo, cuanto más deprisa mejor | Teclas | 1 |
| **Topos** | Topos en tu móvil, y algunos llevan la cara de otra persona | Tocar | 1 |
| **¡Manotazo!** | Cuando salgan dos cartas iguales, gana quien antes toque | Tocar | 2 |
| **Color traidor** | Pone rojo, pero está en azul: hay que tocar la tinta | Elegir | 1 |
| **Del 1 al 25** | Todos los números, desordenados, a tocarlos en orden | Tocar | 1 |

### De temporada

Los diez primeros **solo se abren en sus fechas**; fuera de ellas no salen en la tele ni en el móvil. Los de pareja, todo el año.

| Juego | De qué va | Mando | Mín. | Época |
|---|---|---|---|---|
| **El amigo invisible** | Haces un regalo en secreto y luego hay que pillar quién ha sido | Elegir | 3 | Navidad y Reyes |
| **Las doce uvas** | Una uva por campanada, ni antes ni después | Tocar | 1 | Nochevieja |
| **El roscón** | Elige trozo: hay premio, y también un haba | Cortar | 1 | Reyes |
| **A bolazo limpio** | Tirar, agacharse o cargar. En verano, con globos de agua | Elegir | 2 | Invierno, Navidad y verano |
| **Baile de máscaras** | La máscara cambia: que la tuya acabe igual | Copiar | 1 | Carnaval |
| **A la caza del huevo** | Se esconden, los ves un segundo y a recordar dónde | Tablero | 1 | Semana Santa y primavera |
| **La chuleta** | Copia cuando no mira. Si se gira, disimula | Mantener | 1 | Vuelta al cole |
| **Truco o trato** | Llama a una puerta: caramelos o susto | Elegir | 1 | Halloween |
| **Castañada** | Mueve la cesta y esquiva los erizos | Deslizar | 1 | Otoño |
| **Flechazo** | Una persona apunta y su pareja dispara | Dos mandos | 2 | San Valentín |
| **Dibujo al dictado** | Tu pareja ve el dibujo y te lo canta casilla a casilla | Cuadrícula | 2 | Todo el año |
| **Tu top cuatro** | Ordena los tuyos, y que tu pareja acierte cuáles | Ordenar | 2 | Todo el año |

### Música

| Juego | De qué va | Mando | Mín. |
|---|---|---|---|
| ¿Qué canción es? | Suena una canción. Reconócela antes que nadie | Respuestas | 1 |
| La intro | Dos segundos del principio. ¿Ya sabes cuál es? | Respuestas | 1 |
| Canción estropeada | Al revés, a cámara lenta, solo con palmas… ¿Aún la reconoces? | Respuestas | 1 |
| Tararea | Tararea, silba o haz la trompeta. La letra está prohibida | Carta secreta | 4 |
| Karaoke | Uno canta, los demás aplauden y luego ponen nota sin piedad | Carta y aplausos | 2 |
| ¿De qué año es? | Un éxito, un año. Gana quien más se acerque | Teclado | 1 |
| Metrónomo humano | La música se calla. Tú sigues el ritmo sin perderlo | Botón | 1 |
| **Bingo** | El de toda la vida: bolas con mote, línea y bingo a gritos, y un presentador que cambia cartones | Cartón | 1 |
| **Bingo musical** | Un cartón con nueve canciones. Suena una y, si la tienes, la tachas | Cartón | 1 |
| **Sillas musicales** | La música para de golpe y falta una silla | Botón | 2 |
| **¿Quién la ha pinchado?** | Cada cual elige una canción en secreto. ¿De quién es la que suena? | Elegir | 3 |
| **¿Antes o después?** | Coloca cada canción en la línea del tiempo | Elegir | 1 |
| **Se fue la música** | Cantas sobre el vídeo y se corta el sonido. Tú no pares | Elegir y aplausos | 2 |
| **Playback total** | Dos personas, una canción y ni una nota de verdad | Aplausos y voto | 3 |
| **El trono** | Una canción manda y otra viene a quitarle el sitio | Votar | 3 |

- **Épocas del año**: doce, según la fecha de España (`server/season.js`; Carnaval y Semana Santa se calculan solos cada año). Cambian la decoración, el gorro y las frases del presentador, los juegos que se recomiendan y parte de las preguntas de los de siempre. La decoración se puede quitar en la rueda dentada. Los juegos de temporada entran en todos los pases, no en lo gratis, y la web enseña el calendario del año como razón para el plan anual.
- **Maratón**: cinco juegos al azar seguidos, con campeón final.
- **Elegir juego**: el móvil de quien manda enseña primero las clases de juego («Para empezar», «Recién llegados», Risas, Acción…) y dentro, cada juego con lo que hay que hacer. También se puede buscar por nombre o pulsar «Sorpréndeme». Lo demás (duración, sonido, jugarretas, jugadores) está en la rueda dentada. Al acabar, tres ideas para seguir sin volver al principio.
- **Récords de la casa**: «Gallina al vuelo», «Agujeros glotones», «¿Más o menos?» y «Teclas locas» guardan la mejor marca, con nombre, de una noche para otra.
- **Modo peques**: preguntas fáciles y ritmo más lento. El maratón evita entonces los juegos que obligan a escribir frases.
- **Estrellas**: cada juego reparte 5, 3, 2 y 1, y se acumulan mientras la sala siga abierta.

## Durante la partida

- Si un móvil se bloquea o pierde la wifi, al volver recupera su sitio y sus puntos. La tele también se puede recargar.
- Quien llega tarde entra en el siguiente juego.
- En el menú de quien manda se puede saltar una fase o terminar el juego. Si se desconecta, manda el siguiente.
- Mientras esperas puedes lanzar tomates, tartas, zapatillas, gallinas, sardinas, cubos de agua, besos y rosas a quien quieras. Vuelan en la tele, dejan cada vez una mancha distinta y ensucian su móvil, salvo que esté jugando en ese momento.
- **El botín.** Tras cada marcador se reparten jugarretas: a quien va en último lugar siempre le cae una (dos si va muy por detrás), y otra a quien hace un rondón de 500 puntos o más. Caben tres, se gastan desde el móvil en cualquier espera y se guardan de un juego a otro. Se apagan con el interruptor «Jugarretas».

| Jugarreta | Qué hace |
| --- | --- |
| Mano larga | Roba parte de los puntos a quien elijas |
| Robin Hood | Quita puntos a quien va ganando y los reparte |
| Doble | Lo próximo que ganes vale el doble |
| Escudo | Para el próximo ataque y lo devuelve |
| Congelador | Su próxima pregunta llega dentro de un bloque de hielo |
| Calamar | Su próxima pregunta llega llena de tinta |
| Tomatina | Llueven tomates sobre el resto, que pierde 50 puntos por cabeza |

- Al acabar hay gala de premios: hasta cuatro medallas, cada una con una estrella extra. Quien gana lleva corona en el siguiente juego.
- **Rondas sorpresa.** Desde el segundo juego, antes de cada uno cae una ronda corta en la que se juega con las estrellas de la noche: buzón de regalos, manos largas, cara o cruz, cuatro cofres, la ruleta, el impuesto a quien va en cabeza, el comodín de quien va en último lugar y ¡píllala! Si el juego es por equipos, son de equipos: tirón de estrellas, moneda de equipo, el pacto y el golpe. No se repiten hasta que han salido todas, y se apagan en el menú del móvil. En modo peques solo salen las amables.
- **La foto del podio.** Al acabar, cada móvil puede crear una imagen con el podio, los premios y lo que le cayó encima a cada cual, con nombres o sin ellos. Se dibuja en el propio móvil y no se sube a ningún sitio.
- Después del podio sale la tabla de la sesión: estrellas y victorias de toda la noche, quién sube y quién baja, con el presentador comentándola. Se pone a cero desde el móvil de quien manda.
- **Vestuario**: 48 personajes, 18 complementos, 9 acabados y 15 bailes para celebrar. De entrada hay 18 personajes; el resto se gana con los puntos de todas las partidas, y unos pocos piden un reto (ganar tres seguidos, quedar último cinco veces…). Se abre tocando tu personaje en el móvil. Lo ganado se guarda en el servidor (`.vestuario.json`, en `AUDIO_DIR`) con una copia por día en `.copias` (las siete últimas); si el archivo falta o se estropea, se recupera solo de la última. Para empezar de cero hay que borrar los dos.
- **Perfil**: nombre, aspecto, puntos y premios van con un código personal, como `GATO-7K4M-P2`. Está en el vestuario, en «Guardar mi perfil», con un QR para pasarse a otro móvil; en el otro también se puede escribir en «Ya tengo perfil». Si ese móvil ya tenía puntos, se suman. Quien cambia de móvil a media partida recupera su sitio. El código no sale nunca en la tele, se puede cambiar, y tras diez fallos hay que esperar diez minutos.
- Los personajes están vivos: parpadean, miran, se aburren y reaccionan a lo que les pasa. Tienen unas 40 caras, mueven las manos y cada uno tiene su carácter. Un beso sonroja, una sardina marea y un robo hace llorar. Lo que les lanzan se les queda puesto un rato: tomate chorreando, chichón con tirita, un bloque de hielo… Y si tocas el tuyo mientras esperas, baila en la tele. Todo lo que te hacen se ve también en tu móvil, que vibra (en iPhone no: Safari no lo permite).
- Quien manda elige desde el móvil si la tele suena con música, sin ella o en silencio. La tecla M de la tele hace lo mismo. Los navegadores piden pulsar OK o hacer clic una vez en la tele para activar el sonido.

## La música

Cada juego tiene su propia canción (130, en 18 estilos: del oeste en los duelos, de espías donde hay que mentir, samba en el fútbol…) y cada momento la suya: tres para la sala, y una para las rondas de estrellas, la clasificación, la gala y el final. Baja al dar la respuesta y corre cuando se acaba el tiempo. Todo son partituras en `public/js/tunes.js` que toca la propia tele, sin archivos ni derechos de autor.

## La web y la tienda

La portada, los planes, una página por juego, el blog y los textos legales salen de `server/site.js`. En los móviles, la dirección a secas abre el mando mientras la venta está cerrada, y la portada cuando está abierta.

**De entrada la venta está cerrada y todos los juegos son gratis.** Los de pago se cierran en Administración → Juegos, con un interruptor, aunque todavía no se venda: salen con candado en la tele, el móvil y la web. La venta se abre en Administración → Planes y precios, con los datos de quien vende, la dirección pública con https y la clave secreta de Stripe. El aviso de pagos se configura solo.

| Plan | Precio de serie | Qué abre |
| --- | --- | --- |
| Gratis | 0 € | 30 juegos, con todos los de videoclips, y uno más cada día |
| Pase Fiesta | 4,99 € | Todos, 48 horas, en una tele |
| Sofarra Casa | 29,99 € | Todos, un año, en dos teles a la vez |
| Sofarra Local | 39 € (30 días) o 290 € (un año) | Todos menos los de videoclips, en tres pantallas |

- Son pagos únicos, sin renovación: así también vale Bizum, si se activa en Stripe.
- Paga una persona y se abre para toda la sala. El tiempo cuenta desde que se estrena el pase, y este viaja con el perfil.
- **Los juegos con videoclips no se cobran nunca** ni se anuncian como ventaja de pago: YouTube no deja cobrar por lo que da gratis. En `server/shop.js`, `CLIPS` los mantiene fuera.
- **Del Pase Fiesta al año.** Lo pagado por la fiesta se descuenta de Sofarra Casa, una vez y hasta catorce días después de que se acabe. Sale en el móvil de quien puso el pase y en `/planes`.
- **Haz Piña.** La aplicación hermana, para grupos de más de diez, tiene su página en `/grupos` y sale en el menú, la portada, Planes, Locales, Ayuda y a quien se queda fuera de una sala llena. El enlace aparece al escribir su dirección en Administración → Haz Piña; mientras, la web dice que aún no está abierta. Pasa por `/ir/hazpina`, que cuenta las visitas sin cookies. Al revés, Haz Piña anuncia Sofarra si su servidor tiene `SOFARRA_URL`.
- `/desistir` devuelve el dinero en los catorce días siguientes, sin que nadie tenga que intervenir. El Pase Fiesta ya estrenado, en proporción.
- Las ventas se guardan en `.tienda.json`, en `AUDIO_DIR`, con copia diaria en `.copias` (treinta días). Los artículos propios, en `.blog.json`.
- El tope de salas a la vez se cambia con `MAX_SALAS` (300).

## El presentador

Un micrófono con pajarita comenta la partida y se mete con vosotros por vuestro nombre: quién entra, quién acierta en solitario, quién tarda, quién falla el penalti, quién gana. Se quita desde el móvil con el interruptor «Presentador», y en modo peques es más amable.

**Voz gratuita, de serie**: habla con [Supertonic 3](https://github.com/supertone-inc/supertonic), una voz neuronal con acento de España que funciona dentro del servidor, sin claves y sin enviar los nombres a nadie. La primera vez se baja sola (130 MB, en la carpeta de audio; hacen falta `tar` y `bzip2`). Todo lo que no lleva nombres (casi mil frases, con las dos voces) viene ya grabado en `public/voces`; el servidor solo graba los nombres nuevos y las frases que los mencionan, y cada una se guarda y se reutiliza. Una broma no se repite en 20 horas. Si cambias los textos, `npm run voces` graba lo que falte. `VOZ=mujer` cambia de voz y `VOZ=no` la quita. Pide un sistema de 64 bits con glibc: con la imagen de Docker de este repositorio, que es Alpine, no funciona y habla la tele.

Con una clave de [ElevenLabs](https://elevenlabs.io) suena aún más natural, y sustituye a la gratuita:

```bash
echo "ELEVENLABS_API_KEY=tu_clave" >> .env        # y reinicia el servidor
npm run audio -- --voces                          # voces de tu cuenta, para ELEVENLABS_VOICE_ID
```

Nada se graba dos veces. Las frases van por trozos: lo fijo («suma y sigue») y los nombres se guardan cada uno en su archivo, y se juntan al hablar. Con alguien nuevo solo se graba su nombre (`nombre-lucia-….mp3`), que sirve ya para todas las frases y todas las partidas, también tras reiniciar. Para dejar grabado de antemano todo lo fijo: `npm run audio -- --solo=voces` (con Docker, `docker compose exec tvparty npm run audio -- --solo=voces`). Si prefieres la entonación de la frase entera, aunque gaste más, pon `ELEVENLABS_WHOLE=1`. Si cambias de voz o de modelo, se graba de nuevo. Si no hay ninguna de las dos, habla la voz española del navegador de la tele si tiene alguna; si no, se lee en un bocadillo. El navegador exige un toque para dejar sonar: pulsad OK en el mando de la tele al empezar.

Desde `/admin` → Presentador se pone la clave, se eligen voz, modelo y tono, se escucha con el texto que quieras y se graban las frases por bloques (presentaciones, comentarios, explicaciones, preguntas…), enteros o de 25 en 25. Se ve cuántas faltan, cuántos caracteres cuestan y el consumo por días.

**Privacidad y gasto**: con clave, las frases, con los nombres que os pongáis, se envían a ElevenLabs. Hay un tope diario de caracteres nuevos (`ELEVENLABS_DAILY_CHARS`). La clave se queda en el servidor.

## Música y sonido

La música (seis canciones originales) y los efectos se sintetizan en la propia tele. Si quieres, ElevenLabs también los graba, y deja listas de antemano las preguntas:

```bash
npm run audio                                  # enseña qué falta y pregunta antes de gastar
npm run audio -- --solo=efectos,preguntas      # por partes: efectos, voces, preguntas, musica
npm run audio -- --rehacer=lobby               # vuelve a grabar una pieza que no guste
```

Con Docker: `docker compose run --rm tvparty npm run audio`. Si se corta, al repetirlo sigue por donde iba.

## Vuestras canciones

Los juegos de Música ponen videoclips de YouTube al azar. Vienen puestos 1.438, de los sesenta a hoy (`server/content/videos.txt`, solo enlaces). En Ajustes se quita la lista entera, se quitan canciones sueltas o se añaden las vuestras. En el móvil de quien manda, «Qué música suena» elige época, país y estilo (España, años 80, rock, Disney…), que salen de `server/content/themes.js`; con menos de 12 canciones suena de todo. Al empezar se prueba si YouTube suena en esa tele, por sus dos direcciones, y quien juega puede decir desde el móvil si ya se oye. No se ven el título, el logo ni los subtítulos de YouTube, para no dar la respuesta: el marco es más alto que el hueco y esas bandas quedan fuera. Donde hay que adivinar la canción, el vídeo sale difuminado, por si se ve a quien canta o un rótulo, y se aclara con la respuesta. Si no contesta, la música sale de SoundCloud (si se ha configurado) o de las melodías de serie, y se vuelve a probar a los diez minutos. No hace falta ninguna clave de YouTube. En `/admin` → Música, «Probar YouTube en la tele» pone un vídeo y dice qué ha fallado y en qué aparato. «Metrónomo humano» es el único sin vídeo, porque necesita un compás exacto. Lo vuestro va en la carpeta `canciones/` (o la que diga `SONGS_DIR`, que tiene que admitir escritura):

- **Archivos** `.mp3`, `.m4a`, `.ogg` o `.wav` llamados como la respuesta (`Queen - Bohemian Rhapsody.mp3`). Con cuatro o más, «¿Qué canción es?», «La intro» y «Canción estropeada» los usan. Suena solo un fragmento.
- **SoundCloud como repuesto**: en `/admin` → Música se ponen las claves de una aplicación de SoundCloud (soundcloud.com/you/apps) y el servidor busca allí, con su API oficial, las canciones de la lista. Los enlaces se guardan en `canciones/soundcloud.txt`.
- **Música de fondo**: en `/admin` → Canciones de fondo se elige qué suena en la sala de espera, las explicaciones, el marcador, los regalos, la clasificación, los premios, el podio y en cada juego. Se puede escuchar lo que suena ahora en cada uno, al mismo volumen que en la tele. Vale subir archivos en MP3, M4A, AAC, OGG, OPUS, FLAC, WAV o WEBM (van a `canciones/ambiente`), usar las melodías de la casa o dejarlo en silencio. Con varias, se turnan.
- **YouTube y SoundCloud** para «Karaoke», «¿De qué año es?» y los demás juegos con videoclip: pega el enlace en el móvil de quien manda, en «YouTube y SoundCloud», o en Ajustes. Suenan en su reproductor oficial y hace falta internet. Algunos no permiten ponerse fuera de su web; el juego avisa al añadirlos o en la tele.

- **Vuestros archivos**, si hay cuatro o más, se cuelan en una de cada tres rondas de «¿Qué canción es?», «La intro» y «Canción estropeada». «Tararea» enseña el videoclip al acabar cada turno.

Los dos piden que su reproductor se vea, con el título, así que con ellos no se puede adivinar a ciegas: se juega a la rapidez. Spotify, Deezer y Apple Music restringen o prohíben los juegos con su música, por eso no están. Nada de esa carpeta se sube a Git.

## Apps

Hacen lo mismo que el navegador, con más comodidad. El servidor tiene que seguir encendido. Si las descargas desde el propio juego ya llevan apuntada su dirección y entran solas, esté en casa o en internet; las de GitHub lo buscan en la wifi, en el puerto 3000, o te piden la dirección.

| App | Para | Qué añade |
|---|---|---|
| `tvparty-tele.apk` | Android TV y Google TV (Android 5 o más) | Pantalla completa, icono en el inicio y sonido sin pulsar OK antes |
| `tvparty-mando.apk` | Móviles Android 7 o más | Icono, lector de QR, vibración y recuerda el servidor |

**Descargar**: en la portada del propio juego (`/descargar`), o directamente en `/app/tele` y `/app/mando`. También en la página [Apps de Android](https://github.com/daniellop87/Tvparty/releases/tag/apps), con tu sesión de GitHub iniciada. Se compilan solas al cambiar la carpeta `android/`; después hay que copiar los dos APK nuevos a `public/apps/` para que la portada los ofrezca.

**Instalar en el móvil**: abre el archivo y acepta instalar apps de ese origen. **En la tele**: pásalo con un USB y un explorador de archivos, o con `adb install tvparty-tele.apk`. No sirven para teles Samsung ni LG; ahí, el navegador.

**Escanear con la cámara abre la app** en `sofarra.com`: lo dice la app y lo confirma el servidor en `/.well-known/assetlinks.json`, que nginx tiene que dejar pasar. En otros dominios se abre la web, con un botón «Ya la tengo: abrir la app»; para que también vaya directo, cambia el dominio en `android/app/src/mando/AndroidManifest.xml`.

**iPhone y iPad**: abre el mando en Safari y toca «Instalar»; te enseña dónde pulsar (Compartir → «Añadir a pantalla de inicio»), porque Apple no deja hacerlo con un solo botón. Queda con icono y a pantalla completa, y se entra con el código de cuatro letras de la tele.

La clave de firma no está en el repositorio: guárdala aparte, porque sin ella una versión nueva no se instala encima de la anterior. Para que GitHub firme al compilar, añade los secretos `FIRMA` (el `.p12` en base64) y `FIRMA_CLAVE` (su contraseña). La clave que hubo aquí hasta diciembre de 2026 ya no se usa: quien tenga una app de entonces debe desinstalarla antes de poner la nueva.

## Panel de administración

Todo se lleva desde `/admin` (o `/ajustes`, que es lo mismo), sin tocar archivos ni reiniciar:

- **Resumen**: quién juega ahora, visitas, partidas y ventas de 30 días, y lo que está pendiente.
- **Métricas**: 7, 30, 90 días o un año, comparado con el periodo anterior: visitas, procedencia, aparatos, embudo de compra, dinero por plan, horas y juegos que se dejan a medias. En CSV.
- **Salas**: las abiertas, cerrar una, mandar un mensaje a todas las teles, el PIN y la dirección del QR.
- **Ventas**: buscar un pase, alargarlo, devolverlo, anularlo o regalarlo. También los clientes y los pases que se acaban pronto. Se descarga todo en CSV.
- **Cuentas**: para uso propio o para regalar, con todos los juegos abiertos. Cada una tiene nombre, duración (o para siempre), teles a la vez y un enlace con QR que se guarda en el móvil. Se pueden pausar, borrar o cambiar de clave.
- **Planes y precios**: abrir y cerrar la venta, Stripe y los datos de quien vende.
- **Haz Piña**: su dirección, la oferta y cuánta gente va y viene.
- **Agentes y API**: claves para agentes de IA y programas.
- **Página web** y **Blog**: textos, aviso, preguntas frecuentes, título en Google, artículos y borradores.
- **Juegos** y **Contenido**: qué juegos hay y cuáles son gratis, y vuestras preguntas, frases y palabras.
- **Música** y **Presentador**: canciones, videoclips y voces.
- **Sistema**: actualizaciones, memoria y disco, últimos fallos, copia de seguridad (una sola cada día, y se guardan catorce), contraseña, sesiones y actividad, con quién hizo cada cambio.

La primera vez pide un código que sale en el registro del servidor al arrancar (`journalctl -u tvparty` o `docker logs tvparty`) y deja elegir contraseña. Si se olvida, `npm run clave` da un código nuevo. Se guarda todo en `.ajustes.json`, dentro de la carpeta de audio, y manda sobre las variables de abajo.

## Agentes de IA y API

En Administración → Agentes y API se crea una clave por agente, con permisos (`Consultar`, `Contenido`, `Negocio`, `Sistema`) y caducidad. Se guarda solo su huella, y se quita con un botón.

- **MCP**: `https://tu-dominio/mcp` (HTTP, sin sesión), con `Authorization: Bearer CLAVE`. En Claude: Conectores → Añadir conector personalizado → clave de API. En Claude Code: `claude mcp add --transport http sofarra https://tu-dominio/mcp --header "Authorization: Bearer CLAVE"`.
- **API**: `POST /api/v1/<acción>` con los datos en JSON; las que solo leen valen también con `GET`. La lista está en `/api/v1` y en `/api/v1/openapi.json`.

Lo que cuesta dinero o no tiene vuelta contesta primero qué pasaría y solo se hace al repetirlo con `"confirmar": true`. No se puede ver ni cambiar la contraseña ni las claves de otros servicios. Hasta 120 llamadas por minuto y clave. Las acciones están en `server/agents.js`.

## Configuración

| Variable | Por defecto | Para qué |
|---|---|---|
| `PORT` | `3000` | Puerto del servidor |
| `HOST` | todas | Dirección en la que escucha. Con un proxy en la misma máquina, `127.0.0.1` |
| `MOSTRAR_CODIGO` | | `no` para que el código de Ajustes no salga en el registro; lo da `npm run clave` |
| `TVPARTY_PUERTO` | `3000` | Con Docker, el puerto que se abre en el servidor |
| `PUBLIC_URL` | la que abre la tele | Dirección que se pone en el QR. Manda la del panel (Salas), que se rellena sola al abrirlo desde un dominio con HTTPS |
| `AUDIO_DIR` | `audio` | Carpeta de las grabaciones |
| `SONGS_DIR` | `canciones` | Vuestras canciones y la lista de YouTube y SoundCloud |
| `ACTUALIZAR` | | `no` para que no se actualice sola |
| `VOZ` | `hombre` | Voz gratuita: `hombre`, `mujer` o `no` |
| `ELEVENLABS_API_KEY` | | Voz de ElevenLabs en lugar de la gratuita |
| `ELEVENLABS_VOICE_ID` | la primera en español | Voz del presentador |
| `ELEVENLABS_VOICE_MODEL` | `eleven_flash_v2_5` | Modelo de voz |
| `ELEVENLABS_WHOLE` | | Con `1`, graba frases enteras en vez de trozos: más natural y más caro |
| `ELEVENLABS_DAILY_CHARS` | `20000` | Tope diario de caracteres nuevos |

Detrás de un proxy inverso hay que permitir WebSocket en `/ws` y reenviar `X-Forwarded-Proto` y `Host`. No hay contraseñas: quien sepa el código de la sala puede entrar. Las salas viven en memoria y se pierden al reiniciar.

## Añadir cosas

- **Preguntas, palabras y frases**: listas editables en `server/content/`.
- **Un juego nuevo**: exporta un objeto con `async run(g)` en `server/games/` y añádelo a `server/games/index.js`. `g.ask()` pregunta a los móviles, `g.live()` es el bucle en tiempo real, `g.show()` enseña algo en la tele y `g.award()` da puntos.
- **Ilustraciones**: vectores dibujados a mano en `public/js/art.js`; el icono de un juego lleva su mismo `id`.
- **Pantallas de tele** en `public/js/scenes.js` y **mandos** en `public/js/pads.js`. El código de la tele se mantiene en ES2017 por los navegadores de teles antiguas.

```bash
npm test   # juega los 131 juegos enteros con bots, con 10 jugadores y con el mínimo
```

Fuente Gabarito, con licencia OFL (texto en `public/fonts/`).
