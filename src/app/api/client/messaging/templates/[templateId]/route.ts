// src/app/api/client/messaging/templates/[templateId]/route.ts

import { getPHTimeString } from "@/lib/utils";
import {
  DirectusError,
  directusItems,
  directusRequest,
  directusSettled,
} from "@/lib/server/directus";
import {
  HttpError,
  badRequest,
  forbidden,
  json,
  notFound,
  readBody,
  readId,
  withRoute,
} from "@/lib/server/route";
import {
  MAX_TEMPLATES_PER_USER,
  type ReplyTemplateRecord,
  validateReplyTemplateInput,
} from "@/modules/client/messaging/utils/reply-templates";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TEMPLATE_COLLECTION = "vs_reply_template";
const TEMPLATE_FIELDS =
  "template_id,user_id,title,body,sort_order,created_at,updated_at";

async function loadOwnedTemplate(
  templateId: number,
  userId: number
): Promise<ReplyTemplateRecord> {
  const settled = await directusSettled<{ data?: ReplyTemplateRecord | null }>(
    `/items/${TEMPLATE_COLLECTION}/${templateId}`,
    { query: `fields=${TEMPLATE_FIELDS}` }
  );

  if (!settled.ok) {
    if (settled.status === 404) {
      throw notFound("Reply template not found.");
    }
    throw new DirectusError(settled.status, settled.error);
  }

  const record = settled.data?.data;
  if (!record) {
    throw notFound("Reply template not found.");
  }

  if (Number(record.user_id) !== userId) {
    throw forbidden("You can only manage your own reply templates.");
  }

  return record;
}

// ─── PATCH — Update a per-user reply template ──────────────────────────────

export const PATCH = withRoute(
  async ({ req, session, params }) => {
    const userId = Number(session.userId);
    const templateId = readId(params, "templateId");
    const existing = await loadOwnedTemplate(templateId, userId);

    const payload = await readBody(req);
    const nextTitle = payload.title !== undefined ? payload.title : existing.title;
    const nextBody = payload.body !== undefined ? payload.body : existing.body;

    const validated = validateReplyTemplateInput(nextTitle, nextBody);
    if (!validated.ok) {
      throw badRequest(validated.error);
    }

    if (validated.title.toLowerCase() !== existing.title.trim().toLowerCase()) {
      const siblings = await directusItems<{ template_id: number; title: string }>(
        TEMPLATE_COLLECTION,
        {
          query: `filter[user_id][_eq]=${userId}&fields=template_id,title&limit=${MAX_TEMPLATES_PER_USER}`,
        }
      );
      const duplicate = siblings.some(
        (row) =>
          Number(row.template_id) !== templateId &&
          typeof row.title === "string" &&
          row.title.trim().toLowerCase() === validated.title.toLowerCase()
      );
      if (duplicate) {
        throw new HttpError(409, "You already have a template with that name.");
      }
    }

    const nowPH = getPHTimeString();
    const updated = await directusRequest<{ data?: ReplyTemplateRecord }>(
      `/items/${TEMPLATE_COLLECTION}/${templateId}`,
      {
        method: "PATCH",
        query: `fields=${TEMPLATE_FIELDS}`,
        body: {
          title: validated.title,
          body: validated.body,
          updated_at: nowPH,
          updated_by: userId,
        },
      }
    );

    if (!updated?.data) {
      throw new HttpError(502, "Template was updated but could not be loaded.");
    }

    return json({ template: updated.data });
  },
  {
    auth: "client",
    rateLimit: { scope: "client-reply-templates-write", limit: 30, windowMs: 60_000 },
  }
);

// ─── DELETE — Delete a per-user reply template ─────────────────────────────

export const DELETE = withRoute(
  async ({ session, params }) => {
    const userId = Number(session.userId);
    const templateId = readId(params, "templateId");
    await loadOwnedTemplate(templateId, userId);

    await directusRequest(`/items/${TEMPLATE_COLLECTION}/${templateId}`, {
      method: "DELETE",
    });

    return json({ deleted: true, template_id: templateId });
  },
  {
    auth: "client",
    rateLimit: { scope: "client-reply-templates-write", limit: 30, windowMs: 60_000 },
  }
);
