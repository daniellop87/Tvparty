// Proceso aparte que sintetiza la voz: si se atasca o se cae, la partida ni se entera.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const need = createRequire(import.meta.url), S = need('sherpa-onnx-node'), { createMp3Encoder } = need('wasm-media-encoders');
const [, , dir, threads] = process.argv, at = (f) => path.join(dir, f);
try { os.setPriority(10); } catch { /* sin permiso: va a la prioridad normal */ }
process.on('disconnect', () => process.exit());

const tts = new S.OfflineTts({
  model: {
    supertonic: { durationPredictor: at('duration_predictor.int8.onnx'), textEncoder: at('text_encoder.int8.onnx'), vectorEstimator: at('vector_estimator.int8.onnx'), vocoder: at('vocoder.int8.onnx'), ttsJson: at('tts.json'), unicodeIndexer: at('unicode_indexer.bin'), voiceStyle: at('voice.bin') },
    numThreads: +threads || Math.max(1, Math.min(4, os.availableParallelism() - 1)), provider: 'cpu',
  },
  maxNumSentences: 1,
});
const mp3 = await createMp3Encoder();

/** Volumen parejo entre frases, sin que ningún pico sature. */
function level(x) {
  let peak = 0, sum = 0, n = 0; for (const v of x) peak = Math.max(peak, Math.abs(v)); if (!peak) return x;
  for (const v of x) if (Math.abs(v) > peak * 0.05) { sum += v * v; n++; }
  const k = Math.min(0.95 / peak, 0.16 / Math.sqrt(sum / n)); return x.map((v) => v * k);
}
/** Cuánto sube y baja el tono, en semitonos: una voz plana suena a máquina. */
function tone({ samples, sampleRate }) {
  const k = Math.round(sampleRate / 8000), sr = sampleRate / k, x = new Float32Array(Math.floor(samples.length / k)), N = Math.round(sr * 0.04), f = [];
  let peak = 0; for (let i = 0; i < x.length; i++) { let s = 0; for (let j = 0; j < k; j++) s += samples[i * k + j]; x[i] = s / k; peak = Math.max(peak, Math.abs(x[i])); }
  for (let i = 0; i + 2 * N < x.length; i += Math.round(sr * 0.015)) {
    let e = 0, best = 0, at = 0; for (let j = 0; j < N; j++) e += x[i + j] ** 2; if (Math.sqrt(e / N) < peak * 0.06) continue;
    for (let l = Math.floor(sr / 400); l <= sr / 70 && l < N; l++) { let c = 0, q = 0; for (let j = 0; j < N; j++) { c += x[i + j] * x[i + j + l]; q += x[i + j + l] ** 2; } const r = c / Math.sqrt(e * q + 1e-9); if (r > best) { best = r; at = l; } }
    if (best > 0.6) f.push(12 * Math.log2(sr / at));
  }
  if (f.length < 8) return { sd: 0, st: 0 }; f.sort((a, b) => a - b);
  const c = f.slice(Math.floor(f.length * 0.05), Math.ceil(f.length * 0.95)), m = c.reduce((a, b) => a + b, 0) / c.length; return { sd: Math.sqrt(c.reduce((a, b) => a + (b - m) ** 2, 0) / c.length), st: m };
}
/** Con exclamación la voz sube y gana energía. El remate, tras la pausa, se queda serio: ahí está la gracia. */
const lift = (t, i) => (i || /[…?!»]|<sigh>/.test(t) ? t : t.replace(/^((?:<\w+>\s*)?)(.*?)\.(\s*(?:<\w+>)?)$/s, '$1¡¡$2!!$3'));
/** Varias tomas del mismo trozo y se queda la más viva: la que más sube y baja y la más alta. Pasado de 6 semitonos ya sería teatro. */
function best(text, sid, takes, numSteps, speed) {
  let out = null, top = -Infinity;
  for (let i = 0; i < takes; i++) {
    const a = tts.generate({ text, enableExternalBuffer: false, generationConfig: new S.GenerationConfig({ sid, speed, numSteps, extra: { lang: 'es' } }) });
    const t = takes > 1 ? tone(a) : { sd: 0, st: 0 }, score = (t.sd > 6 ? 12 - t.sd : t.sd) + t.st * 0.35; if (score > top) { top = score; out = a; }
  }
  if (out.samples.length < out.sampleRate * 0.15) throw new Error('ha salido vacío'); return out;
}
process.on('message', ({ id, sid, text, file, rate = 80, takes = 1, steps = 8, calm, speed = 1.12 }) => {
  try {
    const bits = []; let hz = 44100;
    for (const [n, t] of text.split('|').map((x) => x.trim()).filter((x) => /[\p{L}\d]/u.test(x)).entries()) { // cada barra es un silencio con intención
      const a = best(calm ? t : lift(t, n), sid, takes, steps, speed); hz = a.sampleRate; if (bits.length) bits.push(new Float32Array(Math.round(hz * (0.22 + Math.random() * 0.2)))); bits.push(level(a.samples));
    }
    const all = new Float32Array(bits.reduce((n, b) => n + b.length, 0)); let i = 0; for (const b of bits) { all.set(b, i); i += b.length; }
    mp3.configure({ sampleRate: hz, channels: 1, bitrate: rate });
    const out = [Buffer.from(mp3.encode([all])), Buffer.from(mp3.finalize())];
    fs.writeFileSync(`${file}.tmp`, Buffer.concat(out)); fs.renameSync(`${file}.tmp`, file); process.send({ id });
  } catch (e) { process.send({ id, error: e.message }); }
});
process.send({ ready: true });
