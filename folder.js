// SPDX-License-Identifier: MIT
// Only extension pages hold directory handles. Never accept a path from the page.
export function job(key, value) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('veydrop-folders', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('jobs');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('jobs', value === undefined ? 'readonly' : 'readwrite');
      const store = tx.objectStore('jobs');
      const req = value === undefined ? store.get(key) : value === null ? store.delete(key) : store.put(value,key);
      tx.oncomplete = () => { db.close(); resolve(req.result); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}
export function filename(title,id) {
  const ep = title.normalize('NFC').match(/^(?:\[Full\]\s*)?(.+?)\s+Phần\s*#?\s*(\d+)\b/iu);
  if (ep) {
    const series = ep[1].replace(/[\\/:*?"<>|\x00-\x1f]/g,' ').trim().slice(0,140);
    if (series) return `${ep[2].padStart(2,'0')} - ${series}.mp3`;
  }
  const clean = title.normalize('NFC').replace(/[\\/:*?"<>|\x00-\x1f]/g,' ').trim().slice(0,145);
  return `${clean || 'Audio'} [${id}].mp3`;
}
export function keyOf(name) {
  const text = name.normalize('NFC').toLowerCase().trim();
  const ep = text.match(/^(\d+)\s*-\s*(.+)\.mp3$/u);
  return ep ? `episode:${ep[2]}:${Number(ep[1])}` : text;
}
export async function existing(dir) {
  const names = new Set();
  for await (const name of dir.keys()) names.add(keyOf(name));
  return names;
}
export async function mp3Duration(file) {
  if (!file?.size) return 0;
  const head = new Uint8Array(await file.slice(0, 10).arrayBuffer());
  let pos = 0;
  if (head.length === 10 && head[0] === 73 && head[1] === 68 && head[2] === 51) {
    let n = 0;
    for (let k = 6; k < 10; k++) {
      if (head[k] > 127) return 0;
      n = n * 128 + head[k];
    }
    pos = 10 + n + (head[3] === 4 && (head[5] & 16) ? 10 : 0);
  }
  if (pos >= file.size) return 0;
  const buf = new Uint8Array(await file.slice(pos, pos + 16384).arrayBuffer());
  for (let p = 0; p <= buf.length - 4; p++) {
    const a = buf[p], b = buf[p + 1], c = buf[p + 2], d = buf[p + 3];
    const v = (b >> 3) & 3;
    if (a !== 255 || (b & 230) !== 226 || v === 1) continue;
    const rate = [44100, 48000, 32000][(c >> 2) & 3] / (v === 3 ? 1 : v === 2 ? 2 : 4);
    const kb = (v === 3
      ? [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
      : [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160])[c >> 4];
    if (!rate || !kb) continue;
    const spf = v === 3 ? 1152 : 576;
    const side = v === 3 ? ((d >> 6) === 3 ? 17 : 32) : ((d >> 6) === 3 ? 9 : 17);
    const xPos = p + 4 + side;
    if (xPos + 12 <= buf.length) {
      const tag = String.fromCharCode(buf[xPos], buf[xPos + 1], buf[xPos + 2], buf[xPos + 3]);
      if ((tag === 'Xing' || tag === 'Info') && (buf[xPos + 7] & 1)) {
        const frames = ((buf[xPos + 8] << 24) >>> 0) + (buf[xPos + 9] << 16) + (buf[xPos + 10] << 8) + buf[xPos + 11];
        if (frames > 0) return frames * spf / rate;
      }
    }
    return Math.max(0, file.size - (pos + p)) * 8 / (kb * 1000);
  }
  return 0;
}
export async function inspectExisting(dir) {
  const map = new Map();
  for await (const [name, handle] of dir.entries()) {
    const key = keyOf(name);
    if (handle.kind !== 'file') continue;
    if (!/\.mp3$/i.test(name)) {
      if (!map.has(key)) map.set(key, { name, size: 0, seconds: 0 });
      continue;
    }
    try {
      const file = await handle.getFile();
      const seconds = await mp3Duration(file);
      const prev = map.get(key);
      if (!prev || seconds > prev.seconds) map.set(key, { name, size: file.size, seconds });
    } catch {
      if (!map.has(key)) map.set(key, { name, size: 0, seconds: 0 });
    }
  }
  return map;
}
export async function saveBatch(token, blob, id) {
  return navigator.locks.request('veydrop-write',async () => {
    const entry = await job(token);
    if (!entry || entry.id !== id || !blob.size) throw Error('Invalid folder job');
    const {dir,name,replace=false} = entry;
    const perm = await dir.queryPermission({mode:'readwrite'}).catch(()=>'denied');
    if (perm !== 'granted') {
      await job(token,null);
      return {fallback:true, filename:`Veydrop/${name}`};
    }
    try {
      const hasSame = (await existing(dir)).has(keyOf(name));
      if (hasSame && !replace) { await job(token,null); return {fallback:false}; }
      const handle = await dir.getFileHandle(name,{create:true});
      if (!replace && (await handle.getFile()).size) throw Error('File already exists');
      const stream = await handle.createWritable();
      try {
        await stream.write(blob);
        if (!replace && (await handle.getFile()).size) throw Error('File changed during save');
        await stream.close();
      } catch (error) { await stream.abort().catch(()=>{}); throw error; }
      if ((await handle.getFile()).size !== blob.size) throw Error('Incomplete write');
      await job(token,null);
      return {fallback:false};
    } catch (error) {
      if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') {
        await job(token,null);
        return {fallback:true, filename:`Veydrop/${name}`};
      }
      throw error;
    }
  });
}
