// src/app/api/realtime/stream/route.ts

import { NextRequest } from "next/server";
import { json } from "@/lib/server/route";
import {
  authenticateRequest,
  isAdministratorSession,
  isSchoolAdminSession,
} from "@/lib/authenticated-session";
import { fetchHireByApplicationId } from "@/modules/vos-admin/server/hiring-map.server";
import { safeDecryptMessage } from "@/lib/message-encryption";
import {
  directusWsRelay,
  ensureDirectusRelayStarted,
  pickFields,
  RelayEventPayload,
  RelayState,
  resolveSenderName,
  resolveUserCompanyIds,
  resolveUserSchoolId,
  SSE_CONTACT_MESSAGE_FIELDS,
  SSE_COURSE_REQUEST_FIELDS,
  SSE_GEMINI_REQUEST_FIELDS,
  SSE_MESSAGE_FIELDS,
  SSE_REACTION_FIELDS,
  SSE_SCHOOL_REQUEST_FIELDS,
} from "@/lib/realtime/directus-ws-relay";
import { onReadReceipts, SSE_READ_FIELDS } from "@/lib/realtime/read-receipt-bus";

import { safeErrorMessage } from "@/lib/api-error";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function sameId(value: unknown, userId: string | number): boolean {
  return value !== null && value !== undefined && String(value) === String(userId);
}

// The relay flattens conversation participants onto both messages and reactions
function isConversationMember(
  rec: Record<string, unknown>,
  userId: string | number
): boolean {
  return sameId(rec.client_id, userId) || sameId(rec.freelancer_id, userId);
}

export async function GET(req: NextRequest) {
  try {
    const session = await authenticateRequest(req);
    if (!session) {
      return json({ error: "Unauthorized session" }, 401);
    }

    // Ensure backend WebSocket connection to Directus is active
    ensureDirectusRelayStarted();

    const encoder = new TextEncoder();
    let cleanupListener: (() => void) | null = null;
    let readReceiptListener: (() => void) | null = null;
    let relayListener: (() => void) | null = null;
    let heartbeatInterval: NodeJS.Timeout | null = null;

    const stream = new ReadableStream({
      start(controller) {
        // The browser's stream opening says nothing about the relay that has to
        // feed it: a relay that never authenticated with Directus still let every
        // portal report a live connection while no event could arrive. State is
        // sent with the handshake and re-sent whenever it changes.
        const sendRelayState = (state: RelayState) => {
          try {
            controller.enqueue(
              encoder.encode(`event: relay\ndata: ${JSON.stringify({ relay: state })}\n\n`)
            );
          } catch {
            // Client already gone; the abort handler cleans up.
          }
        };

        // 1. Initial connection acknowledgment frame
        controller.enqueue(
          encoder.encode(`event: connected\ndata: ${JSON.stringify({ status: "connected", userId: session.userId, relay: directusWsRelay.status })}\n\n`)
        );
        relayListener = directusWsRelay.onStateChange(sendRelayState);

        // 2. 20-second heartbeat to prevent proxy/tunnel idle drops (Tailscale, Nginx)
        heartbeatInterval = setInterval(() => {
          try {
            controller.enqueue(encoder.encode(": ping\nevent: ping\ndata: {}\n\n"));
          } catch {
            if (heartbeatInterval) clearInterval(heartbeatInterval);
          }
        }, 20000);

        // 3. Listen to real-time events from the Directus relay.
        // Every collection is membership-scoped before enqueue; anything the
        // subscriber is not a participant of is dropped, including unknown collections.
        let companyIds: number[] | null = null;
        let schoolId: number | null | undefined = undefined;
        cleanupListener = directusWsRelay.onEvent(async (payload: RelayEventPayload) => {
          try {
            let records = payload.data;

            switch (payload.collection) {
              case "vs_message":
              case "vs_message_reaction":
              case "vs_message_read":
                records = records.filter((rec) =>
                  isConversationMember(rec, session.userId)
                );
                break;
              case "vs_freelancer_notification":
              case "vs_employer_notification":
                records = records.filter((rec) =>
                  sameId(rec.user_id, session.userId)
                );
                break;
              case "vs_job_application": {
                // If administrator, broadcast live hiring events to the Live Hiring Network map
                if (
                  isAdministratorSession(session) &&
                  (payload.event === "update" || payload.event === "create")
                ) {
                  const hiredRows = payload.data.filter(
                    (rec) => rec.application_status === "HIRED"
                  );
                  for (const rec of hiredRows) {
                    const appId = Number(rec.application_id);
                    if (Number.isSafeInteger(appId) && appId > 0) {
                      try {
                        const hire = await fetchHireByApplicationId(appId);
                        if (hire) {
                          controller.enqueue(
                            encoder.encode(`event: hiring\ndata: ${JSON.stringify(hire)}\n\n`)
                          );
                        }
                      } catch (hireErr) {
                        console.error("[realtime] Failed to push hire event:", hireErr);
                      }
                    }
                  }
                }
                records = records.filter((rec) =>
                  sameId(rec.user_id, session.userId)
                );
                break;
              }
              case "vs_interview": {
                if (companyIds === null) {
                  companyIds = await resolveUserCompanyIds(session.userId);
                }
                const owned = companyIds;
                records = records.filter(
                  (rec) =>
                    sameId(rec.interviewer_user_id, session.userId) ||
                    owned.includes(Number(rec.company_id))
                );
                break;
              }
              case "vs_contact_messages": {
                if (!isAdministratorSession(session)) return;
                records = records.map((rec) =>
                  pickFields(rec, SSE_CONTACT_MESSAGE_FIELDS)
                );
                break;
              }
              case "vs_gemini_requests": {
                if (!isAdministratorSession(session)) return;
                records = records.map((rec) =>
                  pickFields(rec, SSE_GEMINI_REQUEST_FIELDS)
                );
                break;
              }
              case "vs_school_request": {
                if (!isSchoolAdminSession(session)) return;
                if (schoolId === undefined) {
                  schoolId = await resolveUserSchoolId(session.userId);
                }
                if (!schoolId) return;
                const assignedSchoolId = schoolId;
                records = records
                  .filter((rec) => Number(rec.matched_school_id) === assignedSchoolId)
                  .map((rec) => pickFields(rec, SSE_SCHOOL_REQUEST_FIELDS));
                break;
              }
              case "vs_course_request": {
                if (!isSchoolAdminSession(session)) return;
                if (schoolId === undefined) {
                  schoolId = await resolveUserSchoolId(session.userId);
                }
                if (!schoolId) return;
                const assignedSchoolId = schoolId;
                records = records
                  .filter((rec) => Number(rec.school_id) === assignedSchoolId)
                  .map((rec) => pickFields(rec, SSE_COURSE_REQUEST_FIELDS));
                break;
              }
              default:
                return;
            }

            if (records.length === 0) return;

            // Decrypt and name-resolve only the rows this subscriber may read
            if (payload.collection === "vs_message") {
              records = await Promise.all(
                records.map(async (rec) => {
                  const row = { ...rec };
                  if (!row.sender_name && row.sender_id != null) {
                    const name = await resolveSenderName(Number(row.sender_id));
                    if (name) row.sender_name = name;
                  }
                  if (typeof row.message_content === "string" && row.message_type !== "SYSTEM") {
                    row.message_content =
                      safeDecryptMessage(
                        row.message_content,
                        row.conversation_id as string | number | null | undefined
                      ) ?? row.message_content;
                  }
                  return row;
                })
              );
              // Membership scoping above read the raw row; the browser only
              // ever gets the REST message DTO's fields — not the participant
              // IDs used for scoping, nor columns like deleted_at/deleted_by.
              records = records.map((rec) => pickFields(rec, SSE_MESSAGE_FIELDS));
            } else if (payload.collection === "vs_message_reaction") {
              // Same rule for reactions: scoping columns never leave the server.
              records = records.map((rec) => pickFields(rec, SSE_REACTION_FIELDS));
            } else if (payload.collection === "vs_message_read") {
              records = records.map((rec) => pickFields(rec, SSE_READ_FIELDS));
            }

            const ssePayload = {
              collection: payload.collection,
              event: payload.event,
              data: records,
            };

            const frame = `data: ${JSON.stringify(ssePayload)}\n\n`;

            // Enqueue gets its own guard: a closed client is expected on every
            // navigation, but the checks above can fail for real reasons
            // (Directus unreachable during name resolution) and dropping the
            // batch then has to leave a trace.
            try {
              controller.enqueue(encoder.encode(frame));
            } catch {
              // Client closed stream
            }
          } catch (err) {
            console.error(
              `[realtime] Could not prepare ${payload.collection}/${payload.event} frame:`,
              err
            );
          }
        });

        // 4. Listen for instant read receipts emitted by messaging API routes
        readReceiptListener = onReadReceipts((rows) => {
          const scoped = rows
            .filter((rec) =>
              isConversationMember(rec as unknown as Record<string, unknown>, session.userId)
            )
            .map((rec) =>
              pickFields(rec as unknown as Record<string, unknown>, SSE_READ_FIELDS)
            );
          if (scoped.length === 0) return;
          const frame = `data: ${JSON.stringify({
            collection: "vs_message_read",
            event: "update",
            data: scoped,
          })}\n\n`;
          try {
            controller.enqueue(encoder.encode(frame));
          } catch {
            // Client closed stream
          }
        });

        // Clean up on client abort
        req.signal.addEventListener("abort", () => {
          if (cleanupListener) cleanupListener();
          if (readReceiptListener) readReceiptListener();
          if (relayListener) relayListener();
          if (heartbeatInterval) clearInterval(heartbeatInterval);
          try {
            controller.close();
          } catch {}
        });
      },
      cancel() {
        if (cleanupListener) cleanupListener();
        if (readReceiptListener) readReceiptListener();
        if (relayListener) relayListener();
        if (heartbeatInterval) clearInterval(heartbeatInterval);
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-store, no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error: unknown) {
    const message = safeErrorMessage(error, "Internal Error");
    return json({ error: message }, 500);
  }
}
