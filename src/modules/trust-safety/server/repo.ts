import { createHash, randomUUID } from "node:crypto";
import { directusRequest, DirectusError } from "@/lib/server/directus";
import { HttpError } from "@/lib/server/route";
import { toPHWallClock } from "@/lib/utils";
import { collections, type Table, type Tables } from "../schema";
import { rateLimitRetryAfterMs } from "@/lib/rate-limit";
export type Row = Record<string, unknown>;
export type Filter = Record<string, unknown>;
export const now = (offset = 0) => toPHWallClock(Date.now() + offset * 1000)!;
export const time = (s: string) => Date.parse(s.slice(0, 19).replace(" ", "T") + "+08:00");
export const digest = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex");
export function problem(status: number, code: string, message: string, extra: Row = {}): never {
  throw new HttpError(status, message, { code, ...extra });
}
export const conflict = (message = "This record has changed. Refresh and try again."): never =>
  problem(409, "CONFLICT", message);
export const invalid = (message = "Please check your submission."): never => problem(400, "INVALID", message);
export const missing = (): never => problem(404, "NOT_FOUND", "This item is unavailable.");
export const deny = (): never => problem(403, "FORBIDDEN", "This action is unavailable for your account.");
export function authHeaders(): Record<string, string> {
  const token = process.env.TRUST_SAFETY_DIRECTUS_TOKEN?.trim();
  return token ? { Authorization: "Bearer " + token } : {};
}
export const duplicate = (e: unknown) =>
  e instanceof DirectusError &&
  [400, 409, 422].includes(e.status) &&
  /unique|duplicate|already exists/i.test(e.message);
export async function rest<R>(
  name: string,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  query: Record<string, string> = {},
  body?: unknown,
) {
  const res = await directusRequest<{ data: R }>("/items/" + name, {
    method,
    query: new URLSearchParams(query).toString(),
    body,
    headers: authHeaders(),
    signal: AbortSignal.timeout(18000),
  });
  if (method !== "DELETE" && res?.data == null) throw Error("Directus did not confirm write or read");
  return res?.data;
}
export function where(filter: Filter) {
  return Object.fromEntries(
    Object.entries(filter).map(([k, v]) => [
      k,
      k.startsWith("_")
        ? v
        : v === null
          ? { _null: true }
          : Array.isArray(v)
            ? { _in: v }
            : typeof v === "object"
              ? v
              : { _eq: v },
    ]),
  );
}
export async function rows<T = Row>(
  name: string,
  f: Filter = {},
  fields = "*",
  limit = 100,
  sort = "",
  offset = 0,
) {
  const data = await rest<T[]>(name, "GET", {
    filter: JSON.stringify(where(f)),
    fields,
    limit: String(limit),
    offset: String(offset),
    ...(sort ? { sort } : {}),
  });
  if (!Array.isArray(data)) throw Error("Unreadable Directus collection");
  return data;
}
export async function scan<T = Row>(name: string, f: Filter, fields: string, sort: string) {
  const result: T[] = [];
  for (;;) {
    const batch = await rows<T>(name, f, fields, 100, sort, result.length);
    result.push(...batch);
    if (batch.length < 100) return result;
  }
}
export async function lookup(name: string, f: Filter, fields = "*"): Promise<Row | undefined> {
  return (await rows(name, f, fields, 1))[0];
}
export const list = <K extends Table>(k: K, f: Filter = {}, sort = "id", limit = 100, offset = 0, fields = "*") =>
  rows<Tables[K]>(collections[k], f, fields, limit, sort, offset);
export const all = <K extends Table>(k: K, f: Filter = {}, fields = "*") =>
  scan<Tables[K]>(collections[k], f, fields, "id");
export async function one<K extends Table>(k: K, f: Filter, sort = "id"): Promise<Tables[K] | undefined> {
  return (await list(k, f, sort, 1))[0];
}
export async function get<K extends Table>(k: K, id: number): Promise<Tables[K]> {
  return (await one(k, { id })) ?? missing();
}
export const insert = <K extends Table>(k: K, body: Partial<Tables[K]>) =>
  rest<Tables[K]>(collections[k], "POST", {}, { created_at: now(), ...body });
export const patch = <K extends Table>(k: K, id: number, body: Partial<Tables[K]>) =>
  rest<Tables[K]>(collections[k] + "/" + id, "PATCH", {}, body);
export const remove = (k: Table, id: number) => rest(collections[k] + "/" + id, "DELETE");
export async function ensure<K extends Table>(k: K, key: Filter, fields: Partial<Tables[K]>) {
  const prev = await one(k, key);
  if (prev) return prev;
  try {
    return await insert(k, { ...fields, ...key });
  } catch (e) {
    const found = await one(k, key);
    if (!found) throw e;
    return found;
  }
}
export async function budget(key: string, max: number, seconds: number) {
  const ms = Date.now(),
    bucket = Math.floor(ms / (seconds * 1000)),
    until = (bucket + 1) * seconds * 1000;
  if (!rateLimitRetryAfterMs("trust", key, max * 3, seconds * 1000)) {
    for (let i = 0; i < max; i++) {
      try {
        await insert("rate_slot", { slot_key: key + ":" + bucket + ":" + i, expires_at: toPHWallClock(until)! });
        return;
      } catch (e) {
        if (!duplicate(e)) throw e;
      }
    }
  }
  problem(429, "RATE_LIMIT", "Please wait before trying again.", {
    retry_after_seconds: Math.ceil((until - ms) / 1000),
  });
}
export async function reserve(key: string, owner = randomUUID() as string) {
  try {
    return await insert("reservation", {
      target_key: key,
      owner_key: owner,
      heartbeat_at: now(),
      expires_at: now(180),
    });
  } catch (e) {
    const prev = await one("reservation", { target_key: key });
    if (prev?.owner_key === owner) return prev;
    if (prev) conflict("Another change is in progress. Retry shortly.");
    throw e;
  }
}
export async function guarded<T>(key: string, fn: () => Promise<T>) {
  const lease = await reserve(key);
  try {
    return await fn();
  } finally {
    await remove("reservation", lease.id).catch(() => console.warn("Safety reservation needs cleanup", lease.id));
  }
}
export async function count(k: Table, f: Filter = {}) {
  const data = await rest<{ count: { id: string } }[]>(collections[k], "GET", {
    filter: JSON.stringify(where(f)),
    "aggregate[count]": "id",
  });
  return Number(data[0]?.count.id || 0);
}
