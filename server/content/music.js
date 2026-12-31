// Melodías de dominio público. Están escritas nota a nota para este programa; no salen de ninguna edición,
// arreglo, grabación ni archivo MIDI. De qué obra es cada una: ORIGENES.md, en esta misma carpeta.
// En notas: «c4» dura un tiempo, «g4:2» dos, «r» es silencio.
// [título, tiempos por minuto, notas]
const RAW = [
  ['Cumpleaños feliz', 110, 'g4:.75 g4:.25 a4 g4 c5 b4:2 g4:.75 g4:.25 a4 g4 d5 c5:2 g4:.75 g4:.25 g5 e5 c5 b4 a4 f5:.75 f5:.25 e5 c5 d5 c5:2'],
  ['Estrellita, ¿dónde estás?', 116, 'c4 c4 g4 g4 a4 a4 g4:2 f4 f4 e4 e4 d4 d4 c4:2 g4 g4 f4 f4 e4 e4 d4:2'],
  ['Martinillo (Frère Jacques)', 126, 'c4 d4 e4 c4 c4 d4 e4 c4 e4 f4 g4:2 e4 f4 g4:2 g4:.5 a4:.5 g4:.5 f4:.5 e4 c4 g4:.5 a4:.5 g4:.5 f4:.5 e4 c4 c4 g3 c4:2 c4 g3 c4:2'],
  ['Himno de la alegría', 128, 'e4 e4 f4 g4 g4 f4 e4 d4 c4 c4 d4 e4 e4:1.5 d4:.5 d4:2 e4 e4 f4 g4 g4 f4 e4 d4 c4 c4 d4 e4 d4:1.5 c4:.5 c4:2'],
  ['Jingle Bells', 176, 'e4 e4 e4:2 e4 e4 e4:2 e4 g4 c4:1.5 d4:.5 e4:4 f4 f4 f4:1.5 f4:.5 f4 e4 e4 e4:.5 e4:.5 e4 d4 d4 e4 d4:2 g4:2'],
  ['Noche de paz', 100, 'g4:1.5 a4:.5 g4 e4:3 g4:1.5 a4:.5 g4 e4:3 d5:2 d5 b4:3 c5:2 c5 g4:3'],
  ['Para Elisa (Beethoven)', 74, 'e5:.25 d#5:.25 e5:.25 d#5:.25 e5:.25 b4:.25 d5:.25 c5:.25 a4:.75 c4:.25 e4:.25 a4:.25 b4:.75 e4:.25 g#4:.25 b4:.25 c5:.75 e4:.25 e5:.25 d#5:.25 e5:.25 d#5:.25 e5:.25 b4:.25 d5:.25 c5:.25 a4:.75'],
  ['La cucaracha', 126, 'c4:.5 c4:.5 c4:.5 f4:1.5 a4 c4:.5 c4:.5 c4:.5 f4:1.5 a4:2 f4:1.5 f4:.5 e4:.5 e4:.5 d4:.5 d4:.5 c4:2'],
  ['La marcha nupcial (Wagner)', 84, 'c4 f4:.75 f4:.25 f4:2 c4 g4:.75 e4:.25 f4:2 c4 f4:.75 f4:.25 f4:2 c4 g4:.75 e4:.25 f4:2'],
  ['La marcha turca (Mozart)', 130, 'b4:.25 a4:.25 g#4:.25 a4:.25 c5 d5:.25 c5:.25 b4:.25 c5:.25 e5 f5:.25 e5:.25 d#5:.25 e5:.25 b5:.25 a5:.25 g#5:.25 a5:.25 b5:.25 a5:.25 g#5:.25 a5:.25 c6'],
  ['Pequeña serenata nocturna (Mozart)', 136, 'g4 r:.5 d4:.5 g4 r:.5 d4:.5 g4:.5 d4:.5 g4:.5 b4:.5 d5:2 c5 r:.5 a4:.5 c5 r:.5 a4:.5 c5:.5 a4:.5 f#4:.5 a4:.5 d4:2'],
  ['La Quinta de Beethoven', 108, 'r:.5 g4:.5 g4:.5 g4:.5 d#4:3 r:.5 f4:.5 f4:.5 f4:.5 d4:4'],
  ['El puente de Londres', 116, 'g4:.75 a4:.25 g4:.5 f4:.5 e4:.5 f4:.5 g4 d4:.5 e4:.5 f4 e4:.5 f4:.5 g4 g4:.75 a4:.25 g4:.5 f4:.5 e4:.5 f4:.5 g4 d4 g4 e4:.5 c4:1.5'],
  ['¡Oh! Susana', 112, 'c4:.25 d4:.25 e4:.5 g4:.5 g4:.75 a4:.25 g4:.5 e4:.5 c4:.75 d4:.25 e4:.5 e4:.5 d4:.5 c4:.5 d4:1.5 c4:.25 d4:.25 e4:.5 g4:.5 g4:.75 a4:.25 g4:.5 e4:.5 c4:.75 d4:.25 e4:.5 e4:.5 d4:.5 d4:.5 c4:1.5'],
  ['La primavera (Vivaldi)', 100, 'c4:.5 e4:.5 e4:.5 e4:.5 d4:.25 c4:.25 g4:1.5 g4:.25 f4:.25 e4:.5 e4:.5 e4:.5 d4:.25 c4:.25 g4:1.5'],
  ['El cancán (Offenbach)', 152, 'c4:2 d4:.5 f4:.5 e4:.5 d4:.5 g4 g4 g4:.5 a4:.5 e4:.5 f4:.5 d4 d4 d4:.5 f4:.5 e4:.5 d4:.5 c4:.5 c5:.5 b4:.5 a4:.5 g4:.5 f4:.5 e4:.5 d4:.5 c4:2'],
  ['Guillermo Tell (Rossini)', 150, 'g4:.25 g4:.25 g4:.5 g4:.25 g4:.25 g4:.5 g4:.25 g4:.25 g4:.5 c5:.5 d5:.5 e5:.5 g4:.25 g4:.25 g4:.5 g4:.25 g4:.25 g4:.5 c5:.25 e5:.25 e5:.5 d5:.5 b4:.5 g4:.5'],
  ['El Danubio azul (Strauss)', 168, 'c4 c4 e4 g4 g4:2 g5 g5:2 e5 e5:2 c4 b3 b3 d4 a4 a4:2 a5 a5:2 f5 f5:2'],
  ['La donna è mobile (Verdi)', 138, 'e5:.5 e5:.5 e5:.5 g5:.75 f5:.25 d5:.5 d5:.5 d5:.5 d5:.5 f5:.75 e5:.25 c5:.5 e5:.5 e5:.5 e5:.5 g5:.75 f5:.25 d5:.5 d5:.5 d5:.5 d5:.5 f5:.75 e5:.25 c5'],
  ['Adeste fideles', 112, 'g4 g4:2 d4 g4 a4:2 d4:2 b4 a4 b4 c5 b4:2 a4:2 g4 g4:2 f#4 e4 f#4 g4 a4 b4 f#4:2 e4:1.5 d4:.5 d4:3'],
  ['El árbol de Navidad', 108, 'c4 f4:.75 f4:.25 f4:1.5 g4:.5 a4:.75 a4:.25 a4:1.5 a4:.5 g4:.5 a4:.5 a#4 e4 g4 f4 c4 f4:.75 f4:.25 f4:1.5 g4:.5 a4:.75 a4:.25 a4:1.5 a4:.5 g4:.5 a4:.5 a#4 e4 g4 f4:2'],
  ['Los pollitos dicen', 112, 'c4:.5 d4:.5 e4:.5 f4:.5 g4 g4 a4:.5 a4:.5 a4:.5 a4:.5 g4:2 f4:.5 f4:.5 f4:.5 f4:.5 e4 e4 d4:.5 d4:.5 d4:.5 d4:.5 c4:2'],
  ['La marsellesa', 112, 'd4:.25 d4:.75 d4:.25 g4 g4 a4 a4 d5:1.5 b4:.5 g4:.75 g4:.25 b4:.75 g4:.25 e4 c5:2 a4:.75 f#4:.25 g4:2'],
  ['Toreador (Carmen, de Bizet)', 108, 'c5 d5:.75 c5:.25 a4 a4 a4:.75 g4:.25 a4:.75 a#4:.25 a4:2 a#4 g4:.75 c5:.25 a4:2 f4 d4:.75 g4:.25 c4:2'],
  ['El lago de los cisnes (Chaikovski)', 96, 'e5:2 a4:.5 b4:.5 c5:.5 d5:.5 e5:1.5 c5:.5 e5:1.5 c5:.5 e5:1.5 a4:.5 c5:.5 a4:.5 f4:.5 c5:.5 a4:2'],
  ['En la gruta del rey de la montaña (Grieg)', 138, 'a3:.5 b3:.5 c4:.5 d4:.5 e4:.5 c4:.5 e4 d#4:.5 b3:.5 d#4 d4:.5 a#3:.5 d4 a3:.5 b3:.5 c4:.5 d4:.5 e4:.5 c4:.5 e4:.5 a4:.5 g4:.5 e4:.5 c4:.5 e4:.5 g4:2'],
  ['Yankee Doodle', 176, 'c5 c5 d5 e5 c5 e5 d5 g4 c5 c5 d5 e5 c5:2 b4:2 c5 c5 d5 e5 f5 e5 d5 c5 b4 g4 a4 b4 c5:2 c5:2'],
  ['Canción de cuna (Brahms)', 92, 'e4:.5 e4:.5 g4:1.5 e4:.5 e4 g4:2 e4:.5 g4:.5 c5 b4:1.5 a4:.5 a4 g4 d4:.5 e4:.5 f4 d4 d4:.5 e4:.5 f4:2 d4:.5 f4:.5 b4:.5 a4:.5 g4 b4 c5:2'],
  ['Greensleeves', 138, 'a4 c5:2 d5 e5:1.5 f5:.5 e5 d5:2 b4 g4:1.5 a4:.5 b4 c5:2 a4 a4:1.5 g#4:.5 a4 b4:2 g#4 e4:2'],
  ['Amazing Grace', 104, 'g3 c4:2 e4:.5 c4:.5 e4:2 d4 c4:2 a3 g3:2 g3 c4:2 e4:.5 c4:.5 e4:2 d4 g4:4'],
  ['Auld Lang Syne (el vals de las velas)', 104, 'c4 f4:1.5 f4:.5 f4 a4 g4:1.5 f4:.5 g4 a4 f4:1.5 f4:.5 a4 c5 d5:3'],
];
const STEP = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
/** «g#4:.5» → [68, .5]; un silencio lleva null. */
export function parse(text) {
  return text.split(' ').map((x) => {
    const m = /^(?:r|([a-g])(#?)(\d))(?::([\d.]+))?$/.exec(x); if (!m) throw new Error(`Nota rara: ${x}`);
    return [m[1] ? STEP[m[1]] + (m[2] ? 1 : 0) + 12 * (+m[3] + 1) : null, m[4] ? +m[4] : 1];
  });
}
/** Año de estreno o publicación, de las que se sabe con seguridad. */
const YEARS = { 'Himno de la alegría': 1824, 'Jingle Bells': 1857, 'Noche de paz': 1818, 'La marcha nupcial (Wagner)': 1850, 'Pequeña serenata nocturna (Mozart)': 1787, 'La Quinta de Beethoven': 1808, '¡Oh! Susana': 1848, 'La primavera (Vivaldi)': 1725, 'El cancán (Offenbach)': 1858, 'Guillermo Tell (Rossini)': 1829, 'El Danubio azul (Strauss)': 1867, 'La donna è mobile (Verdi)': 1851, 'La marsellesa': 1792, 'Toreador (Carmen, de Bizet)': 1875, 'El lago de los cisnes (Chaikovski)': 1877, 'En la gruta del rey de la montaña (Grieg)': 1876, 'Canción de cuna (Brahms)': 1868 };
export const MELODIES = RAW.map(([title, bpm, n]) => ({ title, bpm, notes: parse(n), year: YEARS[title] }));

/** Canciones para tararear: solo títulos, la música la ponéis vosotros. */
export const HUM = ['Despacito', 'Macarena', 'Bohemian Rhapsody', 'We Will Rock You', 'Thriller', 'Billie Jean', 'Dancing Queen', 'Mamma Mia', 'Waka Waka', 'Gangnam Style', 'Bailando', 'La flaca', 'Libre (Nino Bravo)', 'Eva María', 'Mediterráneo', 'Hijo de la luna', 'La chica de ayer', 'Corazón partío', 'Aserejé', 'Rosas (La Oreja de Van Gogh)', 'La camisa negra', 'Vivir mi vida', 'Malamente', 'Livin’ la vida loca', 'La Bamba', 'Yesterday', 'Hey Jude', 'Imagine', 'Seven Nation Army', 'Eye of the Tiger', 'Smoke on the Water', 'Take On Me', 'The Final Countdown', 'Y.M.C.A.', 'I Will Survive', 'Shape of You', 'Rolling in the Deep', 'Poker Face', 'Titanic (My Heart Will Go On)', 'La guerra de las galaxias', 'Indiana Jones', 'Misión imposible', 'La pantera rosa', 'Juego de tronos', 'Los Simpson', 'Superman', 'Harry Potter', 'Piratas del Caribe', 'Paquito el chocolatero', 'Que viva España', 'La Tarara', 'Asturias, patria querida', 'Clavelitos', 'Cielito lindo', 'La cucaracha', 'Marcha nupcial', 'Cumpleaños feliz', 'Para Elisa', 'El himno de la Champions', 'Super Mario'];
export const HUM_KIDS = ['Cumpleaños feliz', 'Estrellita, ¿dónde estás?', 'Los pollitos dicen', 'Jingle Bells', 'Feliz Navidad', 'Suéltalo (Frozen)', 'Hakuna Matata', 'Baby Shark', 'Un elefante se balanceaba', 'La vaca lechera', 'El cocherito leré', 'Vamos a contar mentiras', 'Debajo de un botón', 'Cinco lobitos', 'La cucaracha', 'Pin Pon es un muñeco', 'Doraemon', 'Bob Esponja', 'Super Mario', 'Los Simpson', 'Heidi', 'Campana sobre campana', 'Hacia Belén va una burra', 'En el Auto de Papá', 'Susanita tiene un ratón', 'Bajo el mar', 'Hay un amigo en mí', 'La pantera rosa'];

/** [título, artista, año] */
export const HITS = [
  ['La Bamba', 'Ritchie Valens', 1958], ['La, la, la', 'Massiel', 1968], ['Hey Jude', 'The Beatles', 1968], ['Mediterráneo', 'Joan Manuel Serrat', 1971], ['Imagine', 'John Lennon', 1971], ['Libre', 'Nino Bravo', 1972], ['Eva María', 'Fórmula V', 1973], ['Eres tú', 'Mocedades', 1973], ['Bohemian Rhapsody', 'Queen', 1975], ['Dancing Queen', 'ABBA', 1976],
  ['La chica de ayer', 'Nacha Pop', 1980], ['Me colé en una fiesta', 'Mecano', 1982], ['Billie Jean', 'Michael Jackson', 1983], ['Hijo de la luna', 'Mecano', 1986], ['Entre dos tierras', 'Héroes del Silencio', 1990], ['Smells Like Teen Spirit', 'Nirvana', 1991], ['Wonderwall', 'Oasis', 1995], ['La flaca', 'Jarabe de Palo', 1996], ['Wannabe', 'Spice Girls', 1996], ['Corazón partío', 'Alejandro Sanz', 1997],
  ['...Baby One More Time', 'Britney Spears', 1998], ['Livin’ la vida loca', 'Ricky Martin', 1999], ['Color esperanza', 'Diego Torres', 2001], ['Aserejé', 'Las Ketchup', 2002], ['Crazy in Love', 'Beyoncé', 2003], ['Rosas', 'La Oreja de Van Gogh', 2003], ['La camisa negra', 'Juanes', 2004], ['Antes muerta que sencilla', 'María Isabel', 2004], ['Poker Face', 'Lady Gaga', 2008], ['Waka Waka', 'Shakira', 2010],
  ['Rolling in the Deep', 'Adele', 2010], ['Gangnam Style', 'PSY', 2012], ['Vivir mi vida', 'Marc Anthony', 2013], ['Suéltalo, de Frozen', 'Disney', 2013], ['Bailando', 'Enrique Iglesias', 2014], ['Despacito', 'Luis Fonsi', 2017], ['Shape of You', 'Ed Sheeran', 2017], ['Malamente', 'Rosalía', 2018], ['Blinding Lights', 'The Weeknd', 2019], ['SloMo', 'Chanel', 2022], ['Flowers', 'Miley Cyrus', 2023],
].map(([title, artist, year]) => ({ title, artist, year }));
