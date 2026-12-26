// Lo que arranca con «node server/index.js»: pone en marcha la versión más nueva que haya bajado
// la propia aplicación y, si esa no se tiene en pie, vuelve a la anterior. Cambia lo menos posible:
// es lo único que no se actualiza solo.
import fs from 'node:fs';
import path from 'node:path';
import { fork } from 'node:child_process';
import { createHash } from 'node:crypto';

export const CHANGE = 75; // código de salida con el que la aplicación pide que se arranque la versión nueva
const STEADY = 20000, BOOT = 90000;

export const read = (dir) => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'estado.json'), 'utf8')) || {}; } catch { return {}; } };
export function write(dir, s) { const f = path.join(dir, 'estado.json'); fs.writeFileSync(`${f}.tmp`, JSON.stringify(s)); fs.renameSync(`${f}.tmp`, f); }
/** Huella de lo instalado a mano: si cambia, manda eso y no lo que se bajó antes. */
export const print = (base) => ['server', 'public/js', 'public/css'].flatMap((d) => fs.readdirSync(path.join(base, d), { recursive: true }).map((f) => path.join(base, d, f))).filter((f) => fs.statSync(f).isFile()).sort().concat(path.join(base, 'package.json'))
  .reduce((h, f) => h.update(path.relative(base, f)).update(fs.readFileSync(f)), createHash('sha256')).digest('hex').slice(0, 16);

/** `base`: la carpeta instalada. `dir`: donde se guardan las versiones bajadas. */
export function run({ base, dir, env, steady = STEADY, boot = BOOT, log = console.log, exit = (c) => process.exit(c) }) {
  const mine = print(base); let child, stopping = false;
  const there = (sha) => /^[0-9a-f]{40}$/.test(sha || '') && fs.existsSync(path.join(dir, sha, 'server', 'index.js'));
  function start() {
    let s = read(dir); if (s.base !== mine) write(dir, s = { base: mine, bad: s.bad || [] });
    const sha = there(s.sha) ? s.sha : '', root = sha ? path.join(dir, sha) : base; let well = false, timer;
    if (sha && !fs.existsSync(path.join(root, 'node_modules', 'ws'))) { const l = path.join(root, 'node_modules'); fs.rmSync(l, { recursive: true, force: true }); fs.symlinkSync(path.join(base, 'node_modules'), l); }
    log(sha ? `Versión ${sha.slice(0, 7)}, bajada de GitHub.` : 'Versión instalada.');
    child = fork(path.join(root, 'server', 'index.js'), [], { env: { ...process.env, ...env, TVPARTY_HIJO: '1', TVPARTY_BASE: base, TVPARTY_VERSIONES: dir, TVPARTY_SHA: sha } });
    timer = setTimeout(() => child.kill('SIGKILL'), boot);
    child.on('message', (m) => { if (m?.lista) { clearTimeout(timer); timer = setTimeout(() => { well = true; }, steady); } });
    child.on('exit', (code) => {
      clearTimeout(timer); if (stopping) return exit(0);
      if (code === CHANGE) return start();
      if (sha && !well) {
        const now = read(dir); log(`La versión ${sha.slice(0, 7)} no arranca. Vuelve la anterior.`);
        write(dir, { ...now, bad: [...(now.bad || []), sha].slice(-20), sha: there(now.prev) && now.prev !== sha ? now.prev : undefined, prev: undefined }); return start();
      }
      exit(code || 1); // de levantarlo se encarga systemd o Docker, como siempre
    });
  }
  const stop = () => { stopping = true; if (child.exitCode !== null) return exit(0); child.kill('SIGTERM'); setTimeout(() => { child.kill('SIGKILL'); }, 8000).unref(); };
  start(); return { stop, get child() { return child; } };
}
