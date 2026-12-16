// src/modules/vos-admin/lib/hiring-map/hiring-live.ts
//
// Real data: an initial REST snapshot, then new hires pushed over SSE
// ("hiring" events from /api/realtime/stream) with a single snapshot resync
// on stream reconnect so dropped connections recover without periodic polling.
//
import type { ConnectionStatus, HireEvent, HiringSource, HiringSourceHandlers } from '../../types/hiring-map.types';
import type { RealtimeCallback } from '@/modules/shared/providers/RealtimeProvider';

export interface LiveSourceOptions {
  snapshotUrl?: string;
  /** SSE endpoint that emits `event: hiring`. null = snapshot only. */
  streamUrl?: string | null;
  /** Shared RealtimeProvider `subscribe` to reuse the single tab SSE stream. */
  subscribeRealtime?: (collection: string, callback: RealtimeCallback) => () => void;
}

interface SnapshotResponse {
  hires: HireEvent[];
}

function isHireEvent(value: unknown): value is HireEvent {
  const v = value as Partial<HireEvent> | null;
  return !!v && typeof v.hireId === 'string' && !!v.freelancer && !!v.company && typeof v.hiredAt === 'string';
}

export function createLiveSource(options: LiveSourceOptions = {}): HiringSource {
  const {
    snapshotUrl = '/api/vos-admin/hiring-map/snapshot',
    streamUrl = '/api/realtime/stream',
    subscribeRealtime,
  } = options;

  const seen = new Set<string>();

  async function fetchSnapshot(signal?: AbortSignal): Promise<HireEvent[]> {
    const res = await fetch(snapshotUrl, { cache: 'no-store', credentials: 'same-origin', signal });
    if (!res.ok) throw new Error(`Hiring snapshot failed (${res.status})`);
    const body = (await res.json()) as SnapshotResponse;
    return Array.isArray(body.hires) ? body.hires.filter(isHireEvent) : [];
  }

  return {
    kind: 'live',

    async loadSnapshot(signal) {
      const hires = await fetchSnapshot(signal);
      hires.forEach((h) => seen.add(h.hireId));
      return hires;
    },

    subscribe({ onHire, onStatus }: HiringSourceHandlers) {
      let stopped = false;

      const accept = (hire: HireEvent) => {
        if (seen.has(hire.hireId)) return;
        seen.add(hire.hireId);
        onHire(hire);
      };

      const resyncSnapshot = async (signal?: AbortSignal) => {
        const hires = await fetchSnapshot(signal);
        if (stopped) return;
        // oldest first so a burst plays in order
        hires.sort((a, b) => Date.parse(a.hiredAt) - Date.parse(b.hiredAt)).forEach(accept);
      };

      if (!streamUrl) {
        onStatus('live');
        return () => {
          stopped = true;
        };
      }

      if (subscribeRealtime) {
        let controller: AbortController | null = null;
        const unsubscribe = subscribeRealtime('hiring', ({ event, data }) => {
          if (stopped) return;
          if (event === 'init') {
            controller?.abort();
            controller = new AbortController();
            void resyncSnapshot(controller.signal).catch(() => {});
            return;
          }
          for (const item of data) {
            if (isHireEvent(item)) accept(item);
          }
        });

        return () => {
          stopped = true;
          controller?.abort();
          unsubscribe();
        };
      }

      let sseOk = false;
      let hasOpenedOnce = false;
      let es: EventSource | null = null;
      let reopenTimer: ReturnType<typeof setTimeout> | undefined;
      let lastStatus: ConnectionStatus | null = null;
      let resyncController: AbortController | null = null;

      const setStatus = () => {
        const status: ConnectionStatus = sseOk ? 'live' : hasOpenedOnce ? 'reconnecting' : 'connecting';
        if (status !== lastStatus) {
          lastStatus = status;
          onStatus(status);
        }
      };

      const openStream = () => {
        if (stopped) return;
        es = new EventSource(streamUrl, { withCredentials: true });
        es.onopen = () => {
          const isReconnect = hasOpenedOnce;
          hasOpenedOnce = true;
          sseOk = true;
          setStatus();
          if (isReconnect) {
            resyncController?.abort();
            resyncController = new AbortController();
            void resyncSnapshot(resyncController.signal).catch(() => {});
          }
        };
        es.addEventListener('hiring', (event) => {
          try {
            const data: unknown = JSON.parse((event as MessageEvent<string>).data);
            if (isHireEvent(data)) accept(data);
          } catch {
            /* ignore malformed frame */
          }
        });
        es.onerror = () => {
          sseOk = false;
          setStatus();
          // EventSource retries by itself unless the browser gave up (CLOSED).
          if (es && es.readyState === EventSource.CLOSED) {
            es.close();
            es = null;
            reopenTimer = setTimeout(openStream, 5_000);
          }
        };
      };

      setStatus();
      openStream();

      return () => {
        stopped = true;
        resyncController?.abort();
        if (reopenTimer) clearTimeout(reopenTimer);
        es?.close();
      };
    },
  };
}
