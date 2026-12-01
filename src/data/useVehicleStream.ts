import { useEffect, useState, type RefObject } from "react";
import {
  applyStreamEvent,
  consumeEventStream,
  createStreamState,
  streamSnapshot,
} from "./vehicleStream";
import type { Stop, Vehicle } from "./types";

export function useVehicleStream(
  enabled: boolean,
  publish: (vehicles: Vehicle[]) => void,
  stops: RefObject<Map<string, Stop>>,
) {
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let controller: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let publishTimer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;
    const state = createStreamState();

    const schedulePublish = () => {
      if (publishTimer) return;
      publishTimer = setTimeout(() => {
        publishTimer = undefined;
        if (active && state.ready)
          publish(streamSnapshot(state, stops.current));
      }, 250);
    };

    const connect = async () => {
      if (!active || document.hidden || controller) return;
      const request = new AbortController();
      controller = request;
      try {
        const response = await fetch("/api/vehicles/stream", {
          headers: { accept: "text/event-stream" },
          cache: "no-store",
          signal: request.signal,
        });
        if (!response.ok || !response.body)
          throw new Error("Stream unavailable");
        await consumeEventStream(response.body, (event) => {
          if (
            !active ||
            request.signal.aborted ||
            !applyStreamEvent(state, event)
          )
            return;
          failures = 0;
          setConnected(true);
          schedulePublish();
        });
        if (!request.signal.aborted) throw new Error("Stream closed");
      } catch {
        if (!active || request.signal.aborted) return;
        setConnected(false);
        failures += 1;
        const delay = Math.min(60000, 5000 * 2 ** Math.min(failures - 1, 4));
        timer = setTimeout(() => {
          timer = undefined;
          void connect();
        }, delay);
      } finally {
        if (controller === request) controller = null;
      }
    };
    const visibility = () => {
      if (document.hidden) {
        controller?.abort();
        controller = null;
        clearTimeout(timer);
        timer = undefined;
        clearTimeout(publishTimer);
        publishTimer = undefined;
        setConnected(false);
      } else {
        void connect();
      }
    };
    document.addEventListener("visibilitychange", visibility);
    queueMicrotask(() => {
      if (active) void connect();
    });
    return () => {
      active = false;
      controller?.abort();
      clearTimeout(timer);
      clearTimeout(publishTimer);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [enabled, publish, stops]);
  return { connected: enabled && connected };
}
