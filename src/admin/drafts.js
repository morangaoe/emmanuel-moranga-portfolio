// Drafts live in this browser only. The repository is public, so unfinished work never goes there.
const open = () => new Promise((resolve, reject) => {
  const req = indexedDB.open('blog-admin', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('drafts', { keyPath: 'id' });
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
let db;

async function run(mode, fn) {
  const store = (await (db ??= open())).transaction('drafts', mode).objectStore('drafts');
  return new Promise((resolve, reject) => {
    const req = fn(store);
    req.transaction.oncomplete = () => resolve(req.result);
    req.transaction.onabort = () => reject(req.transaction.error);
  });
}

export const allDrafts = async () => (await run('readonly', (s) => s.getAll())).sort((a, b) => b.touched - a.touched);
export const saveDraft = (draft) => run('readwrite', (s) => s.put(draft));
export const deleteDraft = (id) => run('readwrite', (s) => s.delete(id));
