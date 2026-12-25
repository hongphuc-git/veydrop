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
export async function saveBatch(token, blob, id) {
  return navigator.locks.request('veydrop-write',async () => {
    const entry = await job(token);
    if (!entry || entry.id !== id || !blob.size) throw Error('Invalid folder job');
    const {dir,name} = entry;
    const perm = await dir.queryPermission({mode:'readwrite'}).catch(()=>'denied');
    if (perm !== 'granted') {
      await job(token,null);
      return {fallback:true, filename:`Veydrop/${name}`};
    }
    try {
      if ((await existing(dir)).has(keyOf(name))) { await job(token,null); return {fallback:false}; }
      const handle = await dir.getFileHandle(name,{create:true});
      if ((await handle.getFile()).size) throw Error('File already exists');
      const stream = await handle.createWritable();
      try {
        await stream.write(blob);
        if ((await handle.getFile()).size) throw Error('File changed during save');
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
