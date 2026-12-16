// src/lib/realtime/read-receipt-bus.ts
// Lightweight process-wide EventEmitter for instant read-receipt SSE fan-out.
// Kept separate from directus-ws-relay.ts so API routes that emit read receipts
// never import (or hot-reload-reset) the Directus WebSocket singleton.

import { EventEmitter } from "events";

export interface ReadReceiptEventRow {
  conversation_id: number;
  client_id: number;
  freelancer_id: number;
  message_id: number;
  user_id: number;
  read_at: string;
}

export const SSE_READ_FIELDS = [
  "conversation_id",
  "message_id",
  "user_id",
  "read_at",
] as const;

const globalForReadBus = globalThis as unknown as {
  __linkbridgeReadReceiptBus?: EventEmitter;
};

function getBus(): EventEmitter {
  if (!globalForReadBus.__linkbridgeReadReceiptBus) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(500);
    globalForReadBus.__linkbridgeReadReceiptBus = emitter;
  }
  return globalForReadBus.__linkbridgeReadReceiptBus;
}

export function emitReadReceipts(rows: ReadReceiptEventRow[]): void {
  if (rows.length === 0) return;
  getBus().emit("read", rows);
}

export function onReadReceipts(
  listener: (rows: ReadReceiptEventRow[]) => void
): () => void {
  const bus = getBus();
  bus.on("read", listener);
  return () => {
    bus.off("read", listener);
  };
}
