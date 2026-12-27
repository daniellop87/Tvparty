// Contenidos de los juegos de parejas y de bandos. Sin adjetivos con género: valen para cualquier pareja, amistad o familia.
/** Media naranja: [tema, cuatro respuestas]. Una persona contesta por sí misma y la otra adivina qué ha puesto. */
export const HALVES = [
  ['La cena perfecta', 'Pizza', 'Tortilla de patatas', 'Sushi', 'Lo que haya'], ['Un domingo ideal', 'Sofá y serie', 'Campo', 'Comida en familia', 'Dormir'],
  ['Lo primero al despertar', 'Mirar el móvil', 'Café', 'Ducha', 'Cinco minutos más'], ['Vacaciones de ensueño', 'Playa', 'Montaña', 'Gran ciudad', 'Casa, sin nadie'],
  ['En una boda', 'La pista de baile', 'El jamón', 'Llorar en la ceremonia', 'Irse pronto'], ['Para quitar un enfado', 'Un abrazo', 'Comida', 'Dejar pasar un rato', 'Un buen chiste'],
  ['El superpoder', 'Volar', 'Ser invisible', 'Parar el tiempo', 'Leer la mente'], ['La manía más gorda', 'El ruido al comer', 'La impuntualidad', 'Las luces encendidas', 'Los audios largos'],
  ['En el karaoke', 'Una balada', 'Rock a gritos', 'Reguetón', 'Ni por dinero'], ['El mejor regalo', 'Un viaje', 'Algo hecho a mano', 'Tecnología', 'Dinero, y sin rodeos'],
  ['En el supermercado', 'Lista y al grano', 'Paseo por todos los pasillos', 'Capricho seguro', 'Que vaya otra persona'], ['La estación del año', 'Primavera', 'Verano', 'Otoño', 'Invierno'],
  ['La comida que no puede ni ver', 'Coliflor', 'Marisco', 'Aceitunas', 'Le gusta todo'], ['Un sábado por la noche', 'Fiesta', 'Cine', 'Cena con amigos', 'Pijama'],
  ['Ante una araña', 'Rescate con un vaso', 'Grito', 'Zapatillazo', 'Mudanza'], ['Al volante', 'Calma total', 'Discurso contra el resto', 'Música a tope', 'Mejor de copiloto'],
  ['El tiempo para arreglarse', 'Cinco minutos', 'Media hora', 'Una hora', 'Mejor no preguntar'], ['Con cien euros inesperados', 'Ropa', 'Una buena cena', 'Ahorro', 'Un capricho absurdo'],
  ['La mascota soñada', 'Perro', 'Gato', 'Algo exótico', 'Una planta, y gracias'], ['En una peli de miedo', 'Ojos tapados', 'Risas', 'Comentarios sin parar', 'Siesta'],
  ['El postre', 'Chocolate', 'Fruta', 'Helado', 'El del plato de al lado'], ['En una fiesta sin conocer a nadie', 'Hablar con todos', 'Buscar al perro', 'Quedarse junto a la comida', 'Salir por la puerta de atrás'],
  ['Lo que nunca presta', 'El cargador', 'El coche', 'Un libro', 'La almohada'], ['Lo que haría con la lotería', 'Dejar el trabajo', 'Dar la vuelta al mundo', 'Repartir', 'No decírselo a nadie'],
];
/** Tú o yo: «¿Quién…?». Hay que señalar a la misma persona. */
export const MEYOU = ['ronca más fuerte', 'tarda más en arreglarse', 'pide perdón primero', 'se come lo último de la nevera', 'pierde siempre las llaves', 'canta peor en la ducha', 'se duerme antes viendo una peli', 'cocina mejor', 'gasta más', 'conduce peor',
  'llora con los anuncios', 'manda más audios', 'se acuerda de las fechas', 'tiene más paciencia', 'hace trampas en los juegos', 'come más rápido', 'deja las luces encendidas', 'elige siempre la serie', 'tiene los pies más fríos', 'roba la manta', 'cuenta mejor los chistes', 'aguanta menos el picante',
  'se ríe en el peor momento', 'llega tarde', 'tiene razón más veces', 'sobreviviría en una isla desierta', 'habla más por teléfono', 'baila mejor', 'se enfada antes con hambre', 'guarda más trastos'];
/** La misma palabra: dos palabras de partida que hay que unir. */
export const MELD = [['playa', 'noche'], ['queso', 'luna'], ['fuego', 'agua'], ['abuela', 'domingo'], ['coche', 'música'], ['nieve', 'chocolate'], ['perro', 'zapato'], ['boda', 'lluvia'], ['pirata', 'nevera'], ['escuela', 'verano'], ['fútbol', 'bocadillo'], ['espacio', 'pan'], ['bosque', 'miedo'], ['café', 'libro'], ['tren', 'beso'], ['circo', 'dentista'], ['rey', 'cama'], ['reloj', 'huevo'], ['fiesta', 'silencio'], ['mar', 'avión']];
/** «¿Qué dirán?»: preguntas de opinión con cuatro salidas. */
export const MIRROR = [
  ['¿Qué salvarías de un incendio?', 'El móvil', 'Las fotos', 'La mascota', 'El jamón'], ['¿Qué es peor en un viaje largo?', 'El tráfico', 'La música ajena', 'No parar a comer', 'Las preguntas'],
  ['¿Qué quita antes las penas?', 'Chocolate', 'Una siesta', 'Bailar', 'Quejarse'], ['¿Cuál es la peor excusa para llegar tarde?', 'El tráfico', 'El despertador', 'No aparcaba', 'Ya estoy llegando'],
  ['¿Qué se roba más en casa?', 'El cargador', 'La manta', 'El mando', 'Las patatas'], ['¿Qué da más vergüenza?', 'Caerse en la calle', 'Saludar a quien no era', 'Un audio enviado por error', 'Cantar en público'],
  ['¿Quién manda en la barbacoa?', 'Quien enciende el fuego', 'Quien trae la carne', 'Quien da consejos', 'Quien friega'], ['¿Qué no puede faltar en una maleta?', 'Ropa de más', 'Un botiquín', 'Comida', 'El bañador'],
  ['Si solo quedara un canal en la tele…', 'Deportes', 'Cocina', 'Películas', 'Cotilleos'], ['¿Qué mata el romanticismo?', 'El móvil', 'Los calcetines', 'Hablar de facturas', 'El ajo'],
  ['¿Qué haríais en un ascensor parado?', 'Pulsar todos los botones', 'Contar chistes', 'Rezar', 'Comer lo que haya'], ['¿Cuál es la mentira más repetida?', 'Ya voy', 'Estoy bien', 'No pasa nada', 'He leído las condiciones'],
  ['¿Qué invento nos cambió la vida?', 'La lavadora', 'Internet', 'La nevera', 'El mando a distancia'], ['¿Qué plan nunca falla?', 'Cena', 'Cine', 'Cañas', 'Quedarse en casa'],
  ['¿Qué es más difícil?', 'Madrugar', 'Decir que no', 'Guardar un secreto', 'Doblar una sábana bajera'], ['¿Qué le pedirías a un genio?', 'Dinero', 'Salud', 'Tiempo', 'Más deseos'],
];
/** ¿A que no?: cosas que nombrar en voz alta contra el reloj. */
export const DARES30 = ['cosas que hay en una nevera', 'países de Europa', 'marcas de coche', 'animales con cuernos', 'frutas', 'palabras que empiezan por «ch»', 'películas de dibujos', 'cosas que se hacen en la playa', 'partes del cuerpo', 'oficios', 'instrumentos', 'cosas redondas', 'excusas para no ir al gimnasio', 'comidas con patata', 'ciudades de España', 'cosas que caben en un bolsillo', 'deportes con pelota', 'cosas que dice una madre', 'ropa de invierno', 'personajes de cuento', 'cosas que hacen ruido', 'sabores de helado', 'nombres de mascota', 'cosas de color verde'];

/** De sobremesa: cartas para hablar con calma. */
export const TALK = [
  '¿Qué pensaste la primera vez que nos vimos?', '¿Qué pequeño detalle mío te alegra el día?', '¿Cuál ha sido nuestro mejor viaje, y por qué?', '¿Qué canción te recuerda a nosotros?', '¿En qué momento te diste cuenta de que esto iba en serio?',
  '¿Qué te gustaría que hiciéramos más a menudo?', '¿Qué has aprendido de mí sin que yo lo sepa?', 'Cuenta la vez que más nos hemos reído.', '¿Qué plan llevamos años aplazando?', '¿Cómo nos imaginas dentro de veinte años?',
  '¿Qué manía mía ya te hace gracia?', '¿Qué día repetirías entero?', '¿De qué te sientes con más orgullo este año?', '¿Qué te preocupa últimamente y no me has contado?', '¿Qué aventura nos falta por vivir?',
  'Di tres cosas que admiras de mí.', '¿Qué comida mía pedirías como última cena?', '¿Qué hacemos mejor que nadie?', 'Si mañana no hubiera que trabajar, ¿qué haríamos?', '¿Qué te hizo reír esta semana?',
  '¿Cuándo te has sentido más en casa?', '¿Qué costumbre nuestra no cambiarías por nada?', '¿Qué consejo le darías a quienes éramos al conocernos?', '¿Qué discusión tonta recuerdas con cariño?',
];
/** Verdad, reto o beso. Pícaro, pero para cualquier salón. */
export const TRUTHS = ['¿Qué fue lo primero que te gustó de quien tienes delante?', '¿Qué mentirijilla le has contado este mes?', '¿Qué has hecho para impresionarle y salió fatal?', '¿Qué prenda suya tirarías a la basura?', '¿Qué es lo más romántico que han hecho por ti?', '¿Has fingido alguna vez que te gustaba su comida?', '¿Qué mensaje te dio más vergüenza enviar?', '¿Qué plan suyo aceptaste sin ninguna gana?', '¿Qué fue lo peor de vuestra primera cita?', '¿Cuándo has sentido celos por una tontería?', '¿Qué le gustaría oír más a menudo de tu boca?', '¿Qué secreto de cocina, de baño o de sofá te guardas?'];
export const TASKS = ['Imita a tu pareja recién levantada.', 'Baila treinta segundos sin música y sin reírte.', 'Declara tu amor como en una telenovela.', 'Haz un masaje de hombros hasta que suene la campana.', 'Mantén la mirada sin reírte hasta que se acabe el tiempo.', 'Canta su canción favorita como si fuera ópera.', 'Di cinco piropos seguidos sin repetir palabra.', 'Haz un brindis solemne por algo ridículo.', 'Peina a tu pareja como creas que le queda mejor.', 'Cuenta vuestra historia de amor en quince segundos.', 'Pide matrimonio con lo primero que tengas a mano.', 'Adivina con los ojos cerrados qué objeto te pone en la mano.'];
export const KISSES = ['Un beso de película, con música imaginaria.', 'Un beso en la frente, muy despacio.', 'Un beso en la mano, como en palacio.', 'Diez besos en diez segundos.', 'Un beso esquimal: nariz con nariz.', 'Un beso donde tu pareja señale.', 'Un beso volador, y que lo atrape.', 'Un beso sin manos y sin reírse.', 'Un beso de despedida en la estación.', 'Un beso en cada mejilla y otro de propina.'];
/** El que pierda, friega: lo que se juega cada noche. */
export const STAKES = [['Friega los platos', 'fregar los platos'], ['Hace el desayuno mañana', 'hacer el desayuno'], ['Da un masaje de diez minutos', 'dar un masaje'], ['Elige peli la otra persona', 'tragarse la peli que toque'], ['Baja la basura toda la semana', 'bajar la basura'], ['Prepara la próxima cena', 'preparar la cena'], ['Hace la cama tres días', 'hacer la cama'], ['Invita al próximo café', 'invitar al café'], ['Se queda sin mando a distancia', 'soltar el mando'], ['Cede su lado del sofá', 'ceder su lado del sofá']];
