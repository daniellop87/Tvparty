// Los últimos fallos, para verlos en Administración sin entrar por consola. Solo en memoria.
import { format } from 'node:util';
export const faults = [];
export function listen() { const say = console.error; console.error = (...a) => { say(...a); faults.unshift({ at: Date.now(), text: format(...a).slice(0, 600) }); faults.length = Math.min(faults.length, 40); }; }
