import type { Action, Game, Point } from "./types";
const token = new URLSearchParams(location.hash.slice(1)).get("native");
export const native = !!token;
const worker = token
  ? null
  : new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
const callbacks = new Map<number, (result: string, error: string) => void>();
let serial = 0;
if (worker)
  worker.onmessage = (e) => {
    let { id, result, error } = e.data;
    callbacks.get(id)?.(result, error);
    callbacks.delete(id);
  };
async function json(a: Action): Promise<string> {
  if (token) {
    const r = await fetch("/engine", {
      method: "POST",
      headers: { "X-Pitwall": token },
      body: JSON.stringify(a),
    });
    let text = await r.text();
    if (!r.ok) throw Error(text);
    return text;
  }
  return new Promise((ok, no) => {
    let id = ++serial;
    callbacks.set(id, (r, e) => (e ? no(Error(e)) : ok(r)));
    worker!.postMessage({ a, id });
  });
}
export const live = {
  g: null as Game | null,
  points: [] as Point[],
  camera: 0,
  focus: 4,
  speed: 0,
  quality: 1,
  replay: false,
  playing: false,
  frames: [] as Game[],
  frame: 0,
  night: false,
};
let queue = Promise.resolve(),
  pending = false,
  stamp = 0;
export function send(a: Action) {
  const job = queue.then(async () => {
    const s = await json(a);
    if (a.op === "list") return JSON.parse(s);
    const g: Game = JSON.parse(s);
    if (!live.g || ["new", "next", "load", "import", "skip"].includes(a.op)) {
      live.points = JSON.parse(await json({ op: "track" }));
      live.focus = g.player * 2;
      live.frames = [];
      live.replay = false;
      live.speed = 0;
      stamp = 0;
    }
    if (g.finished) live.speed = 0;
    live.g = g;
    if (
      a.op === "tick" &&
      Number(a.n) < 1000 &&
      (!live.frames.length || g.time - live.frames.at(-1)!.time >= 0.12)
    ) {
      live.frames.push(g);
      if (live.frames.length > 220) live.frames.shift();
    }
    return g;
  });
  queue = job.then(
    () => {},
    () => {},
  );
  return job;
}
export function loop(refresh: () => void, err: (e: unknown) => void) {
  let last = performance.now(),
    carry = 0,
    paint = 0,
    replayTime = 0;
  const id = setInterval(() => {
    let now = performance.now();
    const dt = Math.min(250, now - last);
    last = now;
    if (live.replay && live.playing) {
      replayTime += dt * 0.001;
      while (live.frame + 1 < live.frames.length) {
        const span =
          live.frames[live.frame + 1].time - live.frames[live.frame].time;
        if (replayTime < span) break;
        replayTime -= span;
        live.frame++;
      }
      if (live.frame + 1 >= live.frames.length) live.playing = false;
    } else replayTime = 0;
    if (live.speed && !live.replay && !live.g?.finished)
      carry += dt * live.speed * 0.25;
    else carry = 0;
    if (!pending && carry >= 1) {
      const n = Math.floor(carry);
      carry -= n;
      pending = true;
      send({ op: "tick", n })
        .then((g) => {
          if (g.finished || g.time - stamp > 30) {
            stamp = g.time;
            send({ op: "save", slot: 0 }).catch(err);
          }
        })
        .catch((e) => {
          live.speed = 0;
          err(e);
        })
        .finally(() => (pending = false));
    }
    if (now - paint > 100) {
      refresh();
      paint = now;
    }
  }, 16);
  return () => clearInterval(id);
}
export const current = () =>
  live.replay ? (live.frames[live.frame] ?? live.g!) : live.g!;
