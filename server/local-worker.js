// Proceso aparte que sintetiza la voz: si se atasca o se cae, la partida ni se entera.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const need = createRequire(import.meta.url), S = need('sherpa-onnx-node'), { createMp3Encoder } = need('wasm-media-encoders');
const [, , dir, sid] = process.argv, at = (f) => path.join(dir, f);
try { os.setPriority(10); } catch { /* sin permiso: va a la prioridad normal */ }
process.on('disconnect', () => process.exit());

const tts = new S.OfflineTts({
  model: {
    supertonic: { durationPredictor: at('duration_predictor.int8.onnx'), textEncoder: at('text_encoder.int8.onnx'), vectorEstimator: at('vector_estimator.int8.onnx'), vocoder: at('vocoder.int8.onnx'), ttsJson: at('tts.json'), unicodeIndexer: at('unicode_indexer.bin'), voiceStyle: at('voice.bin') },
    numThreads: Math.max(1, Math.min(4, os.availableParallelism() - 1)), provider: 'cpu',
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
process.on('message', ({ id, text, file }) => {
  try {
    const a = tts.generate({ text, enableExternalBuffer: false, generationConfig: new S.GenerationConfig({ sid: Number(sid), speed: 1.18, numSteps: 8, extra: { lang: 'es' } }) });
    if (a.samples.length < a.sampleRate * 0.2) throw new Error('ha salido vacío');
    mp3.configure({ sampleRate: a.sampleRate, channels: 1, bitrate: 80 });
    const out = [Buffer.from(mp3.encode([level(a.samples)])), Buffer.from(mp3.finalize())];
    fs.writeFileSync(`${file}.tmp`, Buffer.concat(out)); fs.renameSync(`${file}.tmp`, file); process.send({ id });
  } catch (e) { process.send({ id, error: e.message }); }
});
process.send({ ready: true });
