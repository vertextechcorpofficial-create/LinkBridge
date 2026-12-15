// src/app/api/client/messaging/templates/route.ts

import { getPHTimeString } from "@/lib/utils";
import { directusItems, directusRequest } from "@/lib/server/directus";
import { HttpError, badRequest, json, readBody, withRoute } from "@/lib/server/route";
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

// ─── GET — List per-user reply templates for the authenticated client ──────

export const GET = withRoute(
  async ({ session }) => {
    const userId = Number(session.userId);

    const rows = await directusItems<ReplyTemplateRecord>(TEMPLATE_COLLECTION, {
      query: `filter[user_id][_eq]=${userId}&fields=${TEMPLATE_FIELDS}&sort=sort_order,-updated_at&limit=${MAX_TEMPLATES_PER_USER}`,
    });

    return json({ templates: rows });
  },
  { auth: "client" }
);

// ─── POST — Create a new per-user reply template ───────────────────────────

export const POST = withRoute(
  async ({ req, session }) => {
    const userId = Number(session.userId);
    const payload = await readBody(req);

    const validated = validateReplyTemplateInput(payload.title, payload.body);
    if (!validated.ok) {
      throw badRequest(validated.error);
    }

    const existing = await directusItems<{ template_id: number; title: string }>(
      TEMPLATE_COLLECTION,
      {
        query: `filter[user_id][_eq]=${userId}&fields=template_id,title&limit=${MAX_TEMPLATES_PER_USER + 1}`,
      }
    );

    if (existing.length >= MAX_TEMPLATES_PER_USER) {
      throw badRequest(
        `You can save up to ${MAX_TEMPLATES_PER_USER} reply templates. Delete an unused one to add another.`
      );
    }

    const normalizedTitle = validated.title.toLowerCase();
    const duplicate = existing.some(
      (row) => typeof row.title === "string" && row.title.trim().toLowerCase() === normalizedTitle
    );
    if (duplicate) {
      throw new HttpError(409, "You already have a template with that name.");
    }

    const nowPH = getPHTimeString();
    const created = await directusRequest<{ data?: ReplyTemplateRecord }>(
      `/items/${TEMPLATE_COLLECTION}`,
      {
        method: "POST",
        query: `fields=${TEMPLATE_FIELDS}`,
        body: {
          user_id: userId,
          title: validated.title,
          body: validated.body,
          sort_order: existing.length,
          created_at: nowPH,
          updated_at: nowPH,
          created_by: userId,
          updated_by: userId,
        },
      }
    );

    if (!created?.data) {
      throw new HttpError(502, "Template was saved but could not be loaded.");
    }

    return json({ template: created.data }, 201);
  },
  {
    auth: "client",
    rateLimit: { scope: "client-reply-templates-write", limit: 30, windowMs: 60_000 },
  }
);
