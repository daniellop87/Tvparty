// Las noventa bolas, cada una con su mote. Unas son de toda la vida; otras, de la casa.
const U = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'], T = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
export const word = (n) => (n < 30 ? U[n] : T[Math.floor(n / 10)] + (n % 10 ? ` y ${U[n % 10]}` : ''));
export const NICK = `El primero de la clase|El patito|La Santísima Trinidad|Las patas de la mesa|Choca esos cinco|Medio huevero|Los días de la semana|El gordito con cintura|Las vidas que le quedan al gato|Un sobresaliente
Los palillos|Las uvas|El que nadie quería|El de San Valentín|La niña bonita|Dulces dieciséis|La desgracia, según mi tía|Ya puede votar|Casi veinte y sin recoger el cuarto|Un veinte para el fontanero
Póker no, pero casi|Los dos patitos|El de las camisetas|Las horas que duerme el gato|Navidad|Un maratón y se cansa|Los que decía tener mi prima|Febrero|El bisiesto|Los treinta, y ya duele la espalda
La última uva de diciembre|Todos los dientes|La edad de Cristo|El pie de alguien pequeñito|A mitad de los setenta|Las cartas de media baraja|La temperatura ideal|A la cama, que es fiebre|Los que cumple mi vecina cada año|La crisis
Uno más que la crisis|La respuesta a todo|El licor|Vaya capicúa|El disco pequeño|La talla de antes de Navidad|El que iba a ser cuarenta y seis|La talla de después de Navidad|Casi medio siglo|Medio siglo
El pastis|La baraja con todo|El de los rulos|El que siempre se olvida|Los dos guardias|El del bar de la esquina|Las variedades de salsa|El que se iba a apuntar al gimnasio|A un minuto de la hora|Un minuto entero
El que ya no se levanta del suelo|El que se levanta, pero se queja|El de las gafas en la cabeza|El tablero de ajedrez|La jubilación, si la hay|La carretera|El de los mensajes en mayúsculas|El año movidito|Del derecho y del revés|El que cruza sin mirar
El que guarda las bolsas|El que baja la basura en bata|El que baila en todas las bodas|El que se sabe el pueblo entero|El del caramelo en el bolsillo|El que manda en el mando|Las banderas de Italia|El vinilo|El que te da veinte euros sin que lo vean|La vuelta al mundo en días
El que llega una hora antes|El Mundial de España|El que gana siempre al dominó|El Gran Hermano de los libros|El que duerme con la tele puesta|El que se hace una foto del techo|El que no oye, pero se entera|Las dos calabazas|A una del abuelo|El abuelo`.split(/[|\n]/);
/** Lo que se canta: «¡El veintidós! Los dos patitos.» */
export const call = (n) => `¡El ${word(n)}! | ${NICK[n - 1]}.`;
export const CALLS = NICK.map((_, i) => call(i + 1));
