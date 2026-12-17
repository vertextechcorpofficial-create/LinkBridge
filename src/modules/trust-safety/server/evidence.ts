import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { directusBase, directusToken } from "@/lib/server/env";
import { getUploadedFile, validateUploadedFile, CLIENT_IMAGE_UPLOAD_POLICY } from "@/lib/file-upload";
import { budget, one, insert, patch, get, invalid, missing, deny, problem, guarded, authHeaders } from "./repo";
import { folder } from "./config";

export async function fileRequest(path: string, init: RequestInit = {}) {
  const r = await fetch(directusBase() + path, {
    ...init,
    headers: { Authorization: "Bearer " + directusToken(), ...authHeaders() },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok && !(r.status === 404 && init.method === "DELETE")) throw Error("Private file storage unavailable");
  return r;
}
export async function upload(req: Request, user: number) {
  if (!folder()) return problem(503, "STORAGE", "Private uploads are unavailable.");
  if (Number(req.headers.get("content-length")) > 5 * 1024 * 1024 + 65536)
    return problem(413, "SIZE", "Choose a file up to 5 MB.");
  await budget("evidence:" + user, 15, 3600);
  const file = getUploadedFile(await req.formData().catch(() => new FormData()));
  if (file.size > 5242880) return problem(413, "SIZE", "Choose a file up to 5 MB.");
  const bytes = await (async () => {
    await validateUploadedFile(file, CLIENT_IMAGE_UPLOAD_POLICY);
    const img = sharp(await file.arrayBuffer(), { limitInputPixels: 30000000 });
    const info = await img.metadata();
    if (!["webp", "png", "jpeg"].includes(info.format)) return invalid();
    return img
      .rotate()
      .resize({ width: 3000, height: 3000, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 88 })
      .toBuffer();
  })().catch(() => invalid("Invalid screenshot. Use PNG, JPEG or WebP."));
  const form = new FormData();
  form.append("folder", folder()!);
  form.append(
    "file",
    new Blob([new Uint8Array(bytes)], { type: "image/webp" }),
    "vos-evidence-" + randomUUID() + ".webp",
  );
  const res = await fileRequest("/files", { method: "POST", body: form });
  const { data } = await res.json();
  if (!data?.id || data.folder !== folder()) throw Error("Private upload was not verified");
  try {
    return { id: (await insert("evidence", { owner_id: user, file_id: data.id })).id };
  } catch (error) {
    const existing = await one("evidence", { owner_id: user, file_id: data.id });
    if (existing) return { id: existing.id };
    throw error;
  }
}
export async function validateEvidence(ids: number[], user: number) {
  if (new Set(ids).size !== ids.length || ids.length > 3)
    return invalid("Choose up to three different screenshots.");
  for (const id of ids) {
    const item = await get("evidence", id);
    if (item.owner_id !== user || item.expired_at || item.binding_key) return deny();
  }
}
export async function bind(
  ids: number[],
  user: number,
  case_id: number,
  link: { report_id?: number; followup_id?: number; appeal_id?: number },
) {
  const binding_key = JSON.stringify(link);
  for (const id of ids)
    await guarded("file:" + id, async () => {
      const item = await get("evidence", id);
      if (item.owner_id !== user || item.expired_at || (item.binding_key && item.binding_key !== binding_key))
        return deny();
      await patch("evidence", id, { binding_key, case_id, ...link });
    });
}
// An interrupted /files POST can succeed without its evidence row. Restrict
// cleanup to this service's generated names inside the designated folder.
export async function cleanupUnattachedFiles() {
  const folderId = folder();
  if (!folderId) return;
  const cutoff = new Date(Date.now() - 86400000).toISOString();
  let cursor: string = "";
  for (;;) {
    const query: URLSearchParams = new URLSearchParams({
      fields: "id,filename_download,folder,uploaded_on",
      sort: "id",
      limit: "100",
      "filter[folder][_eq]": folderId,
      "filter[uploaded_on][_lte]": cutoff,
      "filter[filename_download][_starts_with]": "vos-evidence-",
    });
    if (cursor) query.set("filter[id][_gt]", cursor);
    const { data }: { data: { id: string; folder: string; filename_download: string; uploaded_on: string }[] } =
      await (await fileRequest("/files?" + query)).json();
    if (!Array.isArray(data)) throw Error("Evidence inventory unavailable");
    for (const f of data) {
      if (
        f.folder !== folderId ||
        !/^vos-evidence-[a-f0-9-]{36}\.webp$/.test(f.filename_download) ||
        !/^[a-f0-9-]{36}$/.test(f.id) ||
        !(Date.parse(f.uploaded_on) <= Date.parse(cutoff))
      )
        continue;
      if (!(await one("evidence", { file_id: f.id }))) await fileRequest("/files/" + f.id, { method: "DELETE" });
    }
    if (data.length < 100) break;
    const next = data.at(-1)?.id;
    if (!next || next === cursor) throw Error("Evidence cursor did not advance");
    cursor = next;
  }
}
export async function evidence(id: number, user: number, admin: boolean) {
  const item = await get("evidence", id);
  if (!folder() || item.expired_at || (!admin && item.owner_id !== user) || (admin && !item.binding_key))
    return missing();
  const metadata = await (await fileRequest("/files/" + item.file_id + "?fields=folder")).json();
  if (metadata.data?.folder !== folder()) return missing();
  await insert("access_log", { actor_id: user, kind: "PREVIEW", evidence_id: id, case_id: item.case_id });
  const r = await fileRequest("/assets/" + item.file_id);
  return new Response(r.body, {
    headers: {
      "Content-Type": "image/webp",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
