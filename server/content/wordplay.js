const s = (t) => t.trim().split(/\s*,\s*/);
// Crucigrama: palabra|definición
export const CROSS = `sol|Estrella que nos da luz y calor
luna|Satélite de la Tierra
mar|Agua salada, más pequeño que un océano
pan|Se hace con harina, agua y levadura
oso|Animal que hiberna y adora la miel
rey|Lleva corona y manda en el ajedrez
gato|Felino doméstico que ronronea
perro|El mejor amigo del ser humano
leche|La dan las vacas
queso|Se hace con leche y le gusta al ratón
raton|Roedor, o lo que mueves con el ordenador
arbol|Tiene tronco, ramas y hojas
hoja|Cae del árbol en otoño
rosa|Flor con espinas, y también un color
playa|Arena, olas y sombrillas
arena|Con ella se hacen castillos en la orilla
barco|Navega por el mar
ancla|Sujeta el barco al fondo
faro|Torre con luz que guía a los barcos
isla|Tierra rodeada de agua por todas partes
nube|Trae la lluvia
lluvia|Cae del cielo y pide paraguas
nieve|Blanca y fría, buena para esquiar
trueno|Ruido que sigue al relámpago
viento|Mueve las cometas y los molinos
fuego|Arde y lo apagan los bomberos
tigre|Felino con rayas
leon|El rey de la selva
jirafa|El animal con el cuello más largo
mono|Trepa por los árboles y come plátanos
elefante|Animal con trompa y colmillos
aguila|Ave rapaz de vista finísima
pato|Ave que hace cua, cua
abeja|Insecto que fabrica miel
araña|Teje una tela con sus ocho patas
rana|Salta y croa en la charca
pez|Vive en el agua y respira por branquias
pulpo|Tiene ocho brazos y tres corazones
ballena|El mamífero más grande del mar
tomate|Fruto rojo del gazpacho
limon|Fruta amarilla y muy ácida
naranja|Fruta y color a la vez
manzana|La fruta de Blancanieves
platano|Fruta amarilla típica de Canarias
sandia|Fruta grande, verde por fuera y roja por dentro
uva|Se comen doce en Nochevieja
paella|Plato de arroz típico de Valencia
tortilla|Se hace con huevos y patatas
helado|Postre frío en cucurucho
huevo|Lo pone la gallina
sal|Se echa a la comida y está en el mar
azucar|Endulza el café
cafe|Bebida oscura que quita el sueño
mesa|Mueble con patas donde se come
silla|Mueble para sentarse
cama|Mueble para dormir
puerta|Se abre con una llave
llave|Abre la cerradura
espejo|Refleja tu imagen
reloj|Marca las horas
libro|Tiene páginas y se lee
lapiz|Escribe y se borra con goma
papel|Se fabrica con madera y se escribe en él
tijera|Corta papel y pierde con la piedra
piano|Instrumento con teclas blancas y negras
guitarra|Instrumento de seis cuerdas
tambor|Se toca con baquetas
violin|Instrumento de cuerda que se toca con arco
baile|Se hace al ritmo de la música
cine|Sala oscura con palomitas
teatro|Donde actúan los actores en directo
circo|Tiene carpa, payasos y acrobacias
payaso|Nariz roja y zapatos enormes
mago|Saca conejos de la chistera
pirata|Parche, loro y barco con calavera
tesoro|Lo marca una equis en el mapa
castillo|Fortaleza con torres y foso
dragon|Criatura que escupe fuego
bruja|Vuela en escoba
corona|La lleva la reina en la cabeza
tren|Circula sobre raíles
avion|Vuela y despega del aeropuerto
coche|Tiene cuatro ruedas y volante
rueda|Redonda, gira y está en la bici
bici|Dos ruedas y pedales
cohete|Viaja al espacio
planeta|La Tierra es uno
marte|El planeta rojo
roma|Capital de Italia
paris|Ciudad de la torre Eiffel
egipto|País de las pirámides
españa|País de Cervantes y Velázquez
rio|Corriente de agua que llega al mar
monte|Elevación del terreno
volcan|Montaña que echa lava
desierto|Lugar seco lleno de dunas
bosque|Lugar lleno de árboles
gol|Se grita cuando el balón entra en la red
tenis|Deporte de raqueta de Nadal
balon|Esfera con la que se juega al fútbol
dado|Cubo con puntos del uno al seis
torre|Pieza de ajedrez que se mueve en línea recta
nariz|Está en medio de la cara y huele
mano|Tiene cinco dedos
codo|Articulación en mitad del brazo
diente|El Ratoncito Pérez se lo lleva
oreja|Sirve para oír y llevar pendientes
abuela|La madre de tu madre
primo|Hijo de tu tío
medico|Cura a los enfermos
bombero|Apaga incendios
maestra|Enseña en el colegio
enero|El primer mes del año
lunes|El día que empieza la semana
verano|La estación más calurosa
navidad|Fiesta del 25 de diciembre
iglu|Casa de hielo
robot|Máquina que imita a una persona
imagen|Dicen que vale más que mil palabras
eco|Repite tu voz en la montaña
oro|Metal de la medalla del campeón
iman|Atrae el hierro
ajo|Espanta a los vampiros
ola|La cabalga el surfista
as|La carta más alta en muchos juegos
te|Infusión de las cinco en Inglaterra
ala|La tienen los pájaros y los aviones
uña|Crece en la punta del dedo`.split('\n').map((l) => l.split('|')).filter(([w]) => w.length > 2);

// Panel: pista|frase
export const PANEL = `Refrán|A quien madruga Dios le ayuda
Refrán|Más vale pájaro en mano que ciento volando
Refrán|En casa de herrero cuchillo de palo
Refrán|Perro ladrador poco mordedor
Refrán|No por mucho madrugar amanece más temprano
Refrán|Ojos que no ven corazón que no siente
Refrán|A caballo regalado no le mires el diente
Refrán|Dime con quién andas y te diré quién eres
Refrán|El que ríe el último ríe mejor
Refrán|Al mal tiempo buena cara
Refrán|Quien tiene un amigo tiene un tesoro
Refrán|Cuando el río suena agua lleva
Refrán|Más vale tarde que nunca
Refrán|Zapatero a tus zapatos
Cine|El rey león
Cine|La guerra de las galaxias
Cine|Parque Jurásico
Cine|Buscando a Nemo
Cine|Regreso al futuro
Cine|El señor de los anillos
Cine|La bella y la bestia
Cine|Piratas del Caribe
Cine|El libro de la selva
Cuento|Caperucita Roja
Cuento|Los tres cerditos
Cuento|El gato con botas
Cuento|La bella durmiente
Cuento|El patito feo
Cuento|Blancanieves y los siete enanitos
Lugar|La torre Eiffel
Lugar|La muralla china
Lugar|La estatua de la Libertad
Lugar|La plaza Mayor de Madrid
Lugar|Las islas Canarias
Lugar|El camino de Santiago
Comida|Tortilla de patatas
Comida|Churros con chocolate
Comida|Arroz con leche
Comida|Croquetas de jamón
Comida|Bocadillo de calamares
En casa|El mando a distancia
En casa|La lista de la compra
En casa|El cepillo de dientes
Expresión|Estar en las nubes
Expresión|Tomar el pelo
Expresión|Dormir como un tronco
Expresión|Ser pan comido
Expresión|Tirar la casa por la ventana
Expresión|Buscar una aguja en un pajar
Expresión|Costar un ojo de la cara`.split('\n').map((l) => l.split('|'));

// Palabra prohibida: palabra|cuatro vetadas
export const TABOO = `playa|arena, mar, sol, verano
pizza|Italia, queso, horno, redonda
fútbol|balón, gol, portero, deporte
Navidad|diciembre, regalos, Papá Noel, árbol
colegio|profesor, clase, niños, estudiar
paraguas|lluvia, mojar, abrir, agua
elefante|trompa, grande, gris, colmillos
helado|frío, cucurucho, verano, postre
avión|volar, piloto, aeropuerto, alas
médico|hospital, enfermo, bata, curar
cumpleaños|tarta, velas, regalo, años
nevera|frío, cocina, comida, congelador
piscina|agua, nadar, verano, bañador
bombero|fuego, camión, apagar, manguera
dormir|cama, noche, sueño, almohada
teléfono|llamar, móvil, hablar, pantalla
pirata|barco, parche, loro, tesoro
vampiro|sangre, colmillos, noche, ajo
cine|película, palomitas, pantalla, butaca
dentista|dientes, boca, caries, muela
gafas|ver, ojos, cristales, leer
reloj|hora, tiempo, muñeca, agujas
bicicleta|ruedas, pedales, casco, montar
luna|noche, cielo, astronauta, satélite
chocolate|cacao, dulce, negro, tableta
perro|ladrar, mascota, gato, animal
boda|novia, casarse, anillo, iglesia
supermercado|comprar, comida, carro, caja
ascensor|subir, piso, botón, edificio
tortuga|lenta, caparazón, animal, liebre
espejo|reflejo, mirar, cristal, baño
guitarra|cuerdas, música, tocar, instrumento
café|taza, negro, desayuno, despertar
castillo|rey, torre, princesa, medieval
fantasma|sábana, miedo, muerto, casa
lluvia|agua, nube, paraguas, mojar
tren|vía, estación, vagón, raíl
biblioteca|libros, silencio, leer, estantería
peluquero|pelo, cortar, tijeras, peinar
dinosaurio|extinguido, grande, fósil, Rex
paella|arroz, Valencia, marisco, amarillo
circo|payaso, carpa, león, trapecista
volcán|lava, montaña, erupción, fuego
jardín|plantas, flores, césped, casa
maleta|viaje, ropa, ruedas, avión
abuelo|padre, viejo, nieto, familia
semáforo|rojo, verde, coche, calle
karaoke|cantar, micrófono, canción, letra
robot|máquina, metal, humano, tecnología
siesta|dormir, tarde, sofá, comer`.split('\n').map((l) => { const [w, b] = l.split('|'); return [w, s(b)]; });

export const MIME_KIDS = s('un gato, un perro, un pez, un mono, una gallina, un canguro, un elefante, una serpiente, un pingüino, una rana, dormir, nadar, lavarse los dientes, conducir, comer espaguetis, llorar, reírse, saltar a la comba, tocar la guitarra, tocar el tambor, jugar al fútbol, montar en bici, pescar, un robot, un fantasma, un pirata, un bebé, un superhéroe, abrir un regalo, soplar las velas, hacer una foto, peinarse, tener frío, tener calor, bailar');
export const MIME = [...MIME_KIDS, ...s('planchar, montar un mueble, perder las llaves, hacer una croqueta, ordeñar una vaca, torear, un árbitro, un director de orquesta, un camarero, un astronauta, una momia, un mimo, hacer yoga, levantar pesas, boxear, esquiar, hacer surf, aparcar mal, una llamada pesada, matar un mosquito, cambiar un pañal, ponerse unos vaqueros estrechos, quedarse sin batería, hacer un selfi, cortar cebolla, probar una sopa muy caliente, andar por el hielo, pasar por el control del aeropuerto, buscar cobertura, una boda, una rueda pinchada, Harry Potter, King Kong, Titanic, Spiderman, Tarzán, Charlot')];

// Cinco letras, de uso corriente y sin tildes
export const FIVE = s(`playa, arena, barco, faros, nieve, fuego, tigre, perro, gatos, mosca, abeja, cabra, oveja, cerdo, pulpo, melon, fresa, leche, queso, huevo, carne, arroz, pasta, salsa, plato, vasos, mesas, silla, cama, puerta, llave, reloj, libro, papel, lapiz, goma, piano, baile, circo, magia, brujo, bruja, reina, torre, plaza, calle, coche, rueda, motor, avion, trenes, playa, monte, valle, campo, selva, verde, negro, claro, dulce, feliz, joven, lento, noche, tarde, enero, abril, junio, julio, lunes, padre, madre, primo, nieto, mujer, dedos, mano, nariz, boca, labio, pelos, brazo, codos, pecho, tenis, balon, dados, carta, juego, risas, beso, sueño, siglo, hotel, museo, banco, tarta, crema, horno, sarten, jarra, cable, radio, disco, video, nubes, viento, rayos, globo, bolsa, falda, botas, traje, gorra, anillo, joyas, pared, techo, suelo, jabon, ducha, silbo, hielo, lunar, zorro, burro, ratas, canto, poeta, actor, cines, letra, verbo, signo, punto`).filter((w, i, l) => w.length === 5 && l.indexOf(w) === i);
