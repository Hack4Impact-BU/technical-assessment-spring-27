import { useEffect, useRef, useState } from "react";
import {
  loadRouteShapes,
  hasPrecomputedRouteShapes,
  precomputedRouteShapes,
  type RouteShape,
} from "./shapes";

export function useRouteShapes(
  enabled: boolean,
  routeIds: string[],
  refreshPrecomputed = true,
) {
  const cache = useRef(new Map<string, RouteShape[]>());
  const refreshed = useRef(new Set<string>());
  const lastRefresh = useRef(0);
  const [shapes, setShapes] = useState(() => new Map<string, RouteShape[]>());
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const routeKey = routeIds.join(",");

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const selectedIds = routeKey ? routeKey.split(",") : [];
    let active = true;
    const publish = () => {
      if (active) setShapes(new Map(cache.current));
    };
    const load = async () => {
      setError(null);
      for (const routeId of selectedIds) {
        if (!cache.current.has(routeId)) {
          const initial = precomputedRouteShapes(routeId);
          if (initial) cache.current.set(routeId, initial);
        }
      }
      publish();
      let failed = false;
      const pending = selectedIds.filter(
        (id) =>
          !refreshed.current.has(id) &&
          (refreshPrecomputed || !hasPrecomputedRouteShapes(id)),
      );
      let index = 0;
      await Promise.all(
        Array.from({ length: Math.min(4, pending.length) }, async () => {
          while (active && index < pending.length) {
            const routeId = pending[index++];
            try {
              const result = await loadRouteShapes(routeId, controller.signal);
              if (!active) return;
              cache.current.set(routeId, result);
              refreshed.current.add(routeId);
              publish();
            } catch {
              if (!active || controller.signal.aborted) return;
              if (!cache.current.has(routeId)) failed = true;
            }
          }
        }),
      );
      if (active && failed) setError("Some route lines are unavailable.");
    };
    queueMicrotask(() => {
      if (active) void load();
    });
    return () => {
      active = false;
      controller.abort();
    };
  }, [enabled, routeKey, attempt, refreshPrecomputed]);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    if (!lastRefresh.current) lastRefresh.current = Date.now();
    const refreshIfDue = () => {
      if (
        active &&
        !document.hidden &&
        Date.now() - lastRefresh.current >= 300000
      ) {
        lastRefresh.current = Date.now();
        refreshed.current.clear();
        setAttempt((value) => value + 1);
      }
    };
    const timer = window.setInterval(refreshIfDue, 60000);
    document.addEventListener("visibilitychange", refreshIfDue);
    queueMicrotask(refreshIfDue);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfDue);
    };
  }, [enabled]);

  return {
    shapes: enabled
      ? routeIds.flatMap(
          (id) => shapes.get(id) ?? precomputedRouteShapes(id) ?? [],
        )
      : [],
    error,
    retry: () => {
      refreshed.current.clear();
      setAttempt((n) => n + 1);
    },
  };
}
