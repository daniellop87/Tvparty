/* La app descargada de este servidor ya sabe volver a él: su dirección viaja en el bloque de firma del APK,
   que Android no cuenta como contenido firmado y admite apuntes propios. La firma sigue siendo válida. */
export const ID = 0x54565059; const PAD = 0x42726577, MAGIC = 'APK Sig Block 42';

export function stamp(apk, origin) {
  const end = apk.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])); if (end < 0) return apk;
  const dir = apk.readUInt32LE(end + 16); if (dir < 32 || dir > end || apk.toString('latin1', dir - 16, dir) !== MAGIC) return apk;
  const start = dir - Number(apk.readBigUInt64LE(dir - 24)) - 8; if (start < 0) return apk;
  const pair = (id, data) => { const h = Buffer.alloc(12); h.writeBigUInt64LE(BigInt(data.length + 4)); h.writeUInt32LE(id, 8); return Buffer.concat([h, data]); }, pairs = [];
  for (let i = start + 8; i < dir - 24;) { const n = Number(apk.readBigUInt64LE(i)) + 8, id = apk.readUInt32LE(i + 8); if (n < 12 || i + n > dir - 24) return apk; if (id !== PAD && id !== ID) pairs.push(apk.subarray(i, i + n)); i += n; }
  pairs.push(pair(ID, Buffer.from(origin)));
  const used = pairs.reduce((n, p) => n + p.length, 32); let gap = (4096 - used % 4096) % 4096; if (gap && gap < 12) gap += 4096; if (gap) pairs.push(pair(PAD, Buffer.alloc(gap - 12)));
  const size = Buffer.alloc(8), body = Buffer.concat(pairs); size.writeBigUInt64LE(BigInt(body.length + 24));
  const block = Buffer.concat([size, body, size, Buffer.from(MAGIC)]), tail = Buffer.from(apk.subarray(dir)); tail.writeUInt32LE(start + block.length, end - dir + 16);
  return Buffer.concat([apk.subarray(0, start), block, tail]);
}
