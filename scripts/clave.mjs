#!/usr/bin/env node
// Por si se olvida la contraseña de /ajustes: la borra y da un código nuevo para elegir otra.
import { Settings } from '../server/settings.js';
const s = new Settings(); s.save({ pass: undefined, sessions: [], code: undefined });
console.log(`Contraseña borrada. Entra en /ajustes con el código ${s.code()} y elige otra.`);
