import init, { Engine } from "./pkg/web";
import type { Action } from "./types";
let engine: Engine, db: IDBDatabase;
const req = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, fail) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
async function handle(a: Action) {
  const id = Number(a.slot ?? 0);
  switch (a.op) {
    case "init": {
      await init();
      engine = new Engine();
      const r = indexedDB.open("pitwall-web", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("games");
      db = await req(r);
      break;
    }
    case "tick":
      engine.tick(Number(a.n));
      break;
    case "track":
      return engine.track();
    case "list": {
      const store = db.transaction("games").objectStore("games");
      return JSON.stringify(
        await Promise.all(
          Array.from(
            { length: 8 },
            async (_, i) => (await req(store.get(i)))?.stamp ?? null,
          ),
        ),
      );
    }
    case "save": {
      const tx = db.transaction("games", "readwrite"),
        store = tx.objectStore("games");
      const done = new Promise<void>((ok, fail) => {
        tx.oncomplete = () => ok();
        tx.onabort = () => fail(tx.error);
      });
      const old = await req(store.get(id));
      if (old) store.put(old, id + 4);
      store.put(
        { stamp: new Date().toLocaleString(), data: engine.state() },
        id,
      );
      await done;
      break;
    }
    case "load": {
      const item = await req(
        db
          .transaction("games")
          .objectStore("games")
          .get(id + (a.backup ? 4 : 0)),
      );
      if (!item) throw Error("没有存档");
      engine.load(item.data);
      break;
    }
    case "import":
      engine.load(String(a.data));
      break;
    default:
      engine.command(JSON.stringify(a));
  }
  return engine.state();
}
let queue = Promise.resolve();
self.onmessage = (e) => {
  queue = queue.then(async () => {
    try {
      self.postMessage({ id: e.data.id, result: await handle(e.data.a) });
    } catch (err) {
      self.postMessage({ id: e.data.id, error: String(err) });
    }
  });
};
