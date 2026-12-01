import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, loadAlerts, loadRoutes, loadVehicles } from "./api";
import { useVehicleStream } from "./useVehicleStream";
import type { Stop } from "./types";

export function useFeed<T>(
  loader: (signal: AbortSignal) => Promise<T[]>,
  interval: number,
  auto: boolean,
) {
  const [data, setData] = useState<T[]>([]);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const controller = useRef<AbortController | null>(null);
  const lastAttempt = useRef(0);
  const retryAt = useRef(0);
  const failures = useRef(0);
  const mounted = useRef(false);
  const streamVersion = useRef(0);

  const publish = useCallback((snapshot: T[]) => {
    streamVersion.current += 1;
    setData(snapshot);
    setUpdatedAt(Date.now());
    setError(null);
  }, []);

  const refresh = useCallback(
    async (background = false) => {
      if (controller.current || Date.now() < retryAt.current) return;
      const request = new AbortController();
      controller.current = request;
      lastAttempt.current = Date.now();
      const requestVersion = streamVersion.current;
      if (!background) setLoading(true);
      try {
        const result = await loader(request.signal);
        if (!mounted.current || request.signal.aborted) return;
        if (requestVersion === streamVersion.current) {
          setData(result);
          setUpdatedAt(Date.now());
          setError(null);
        }
        failures.current = 0;
        retryAt.current = 0;
      } catch (e) {
        if (!mounted.current || request.signal.aborted) return;
        failures.current += 1;
        const delay = Math.max(
          e instanceof ApiError ? e.retryAfterMs : 30_000,
          Math.min(300_000, 30_000 * 2 ** (failures.current - 1)),
        );
        retryAt.current = Date.now() + delay;
        setError(
          e instanceof Error
            ? e.message
            : "Unable to reach MBTA. Please try again.",
        );
      } finally {
        if (controller.current === request) {
          controller.current = null;
          if (mounted.current && !background) setLoading(false);
        }
      }
    },
    [loader],
  );

  useEffect(() => {
    mounted.current = true;
    // Initial loading is already true; defer the fetch to avoid a synchronous effect update.
    let active = true;
    queueMicrotask(() => {
      if (active) void refresh();
    });
    return () => {
      active = false;
      mounted.current = false;
      controller.current?.abort();
      controller.current = null;
    };
  }, [refresh]);

  useEffect(() => {
    if (!auto) return;
    const tick = () => {
      const due =
        failures.current > 0 ? retryAt.current : lastAttempt.current + interval;
      if (!document.hidden && Date.now() >= due) void refresh(true);
    };
    const timer = window.setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [auto, interval, refresh]);

  return { data, updatedAt, error, loading, refresh, publish };
}

export function useLiveData(auto: boolean) {
  const stops = useRef(new Map<string, Stop>());
  const loadVehicleSnapshot = useCallback(async (signal: AbortSignal) => {
    const snapshot = await loadVehicles(signal);
    if (!signal.aborted) {
      snapshot.forEach((vehicle) => {
        if (vehicle.stop) stops.current.set(vehicle.stop.id, vehicle.stop);
      });
    }
    return snapshot;
  }, []);
  const routes = useFeed(loadRoutes, Infinity, auto);
  const vehicles = useFeed(loadVehicleSnapshot, 1_000, auto);
  const stream = useVehicleStream(auto, vehicles.publish, stops);
  const alerts = useFeed(loadAlerts, 60_000, auto);
  return {
    routes,
    vehicles,
    alerts,
    stream,
    refresh: () => {
      if (!routes.updatedAt) void routes.refresh();
      void vehicles.refresh();
      void alerts.refresh();
    },
  };
}
