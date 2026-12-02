import net from "node:net";

/**
 * Minimal Redis client (RESP2 over TCP) for the few commands FanPulse needs:
 * rate limits and caches. Used only when REDIS_URL is set; returns null
 * otherwise so callers fall back to in-process logic. Kept dependency-free.
 */
export interface MiniRedis {
  command(...args: (string | number)[]): Promise<unknown>;
  incr(key: string): Promise<number>;
  pexpire(key: string, ms: number): Promise<number>;
  get(key: string): Promise<string | null>;
  set(key: string, value: string, opts?: { pxMs?: number; nx?: boolean }): Promise<boolean>;
  del(key: string): Promise<number>;
  quit(): Promise<void>;
}

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void };

function encode(args: (string | number)[]): string {
  let out = `*${args.length}\r\n`;
  for (const a of args) {
    const s = String(a);
    out += `$${Buffer.byteLength(s)}\r\n${s}\r\n`;
  }
  return out;
}

/** Parse one RESP value from buf at offset; returns [value, nextOffset] or null if incomplete. */
export function parseResp(buf: Buffer, at = 0): [unknown, number] | null {
  if (at >= buf.length) return null;
  const end = buf.indexOf("\r\n", at);
  if (end < 0) return null;
  const type = String.fromCharCode(buf[at]);
  const line = buf.toString("utf8", at + 1, end);
  const next = end + 2;
  switch (type) {
    case "+": return [line, next];
    case "-": return [new Error(line), next];
    case ":": return [Number(line), next];
    case "$": {
      const len = Number(line);
      if (len < 0) return [null, next];
      if (buf.length < next + len + 2) return null;
      return [buf.toString("utf8", next, next + len), next + len + 2];
    }
    case "*": {
      const n = Number(line);
      if (n < 0) return [null, next];
      const items: unknown[] = [];
      let off = next;
      for (let i = 0; i < n; i++) {
        const r = parseResp(buf, off);
        if (!r) return null;
        items.push(r[0]);
        off = r[1];
      }
      return [items, off];
    }
    default:
      throw new Error(`Unexpected RESP type ${type}`);
  }
}

export function connectRedis(url: string): Promise<MiniRedis> {
  const u = new URL(url);
  const queue: Pending[] = [];
  let buf = Buffer.alloc(0);
  return new Promise((resolveConn, rejectConn) => {
    const sock = net.createConnection({ host: u.hostname || "127.0.0.1", port: Number(u.port || 6379) });
    sock.setNoDelay(true);
    sock.on("data", (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      for (;;) {
        const r = parseResp(buf);
        if (!r) break;
        buf = buf.subarray(r[1]);
        const p = queue.shift();
        if (!p) continue;
        if (r[0] instanceof Error) p.reject(r[0]); else p.resolve(r[0]);
      }
    });
    sock.on("error", (e) => {
      while (queue.length) queue.shift()!.reject(e);
      rejectConn(e);
    });
    const command = (...args: (string | number)[]) =>
      new Promise<unknown>((resolve, reject) => {
        queue.push({ resolve, reject });
        sock.write(encode(args));
      });
    const client: MiniRedis = {
      command,
      incr: async (k) => Number(await command("INCR", k)),
      pexpire: async (k, ms) => Number(await command("PEXPIRE", k, ms)),
      get: async (k) => (await command("GET", k)) as string | null,
      set: async (k, v, o) => {
        const args: (string | number)[] = ["SET", k, v];
        if (o?.pxMs) args.push("PX", o.pxMs);
        if (o?.nx) args.push("NX");
        return (await command(...args)) === "OK";
      },
      del: async (k) => Number(await command("DEL", k)),
      quit: async () => { await command("QUIT").catch(() => {}); sock.end(); },
    };
    sock.on("connect", async () => {
      try {
        if (u.password) await command("AUTH", ...(u.username ? [decodeURIComponent(u.username)] : []), decodeURIComponent(u.password));
        const db = u.pathname.replace("/", "");
        if (db) await command("SELECT", db);
        resolveConn(client);
      } catch (e) {
        rejectConn(e as Error);
      }
    });
  });
}

const g = globalThis as unknown as { __fpRedis?: Promise<MiniRedis | null> };

/** Shared client, or null when REDIS_URL is unset or unreachable (logged once). */
export function redis(): Promise<MiniRedis | null> {
  if (!process.env.REDIS_URL) return Promise.resolve(null);
  if (!g.__fpRedis) {
    g.__fpRedis = connectRedis(process.env.REDIS_URL).catch((e) => {
      console.error("[redis] unavailable, falling back to in-process limits:", (e as Error).message);
      return null;
    });
  }
  return g.__fpRedis;
}
