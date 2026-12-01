import { normalizeVehicles, type Resource } from "./api";
import type { Stop, Vehicle } from "./types";

export interface StreamEvent {
  event: string;
  data: string;
}
export interface StreamState {
  vehicles: Map<string, Resource>;
  stops: Map<string, Resource>;
  ready: boolean;
}

export function createStreamState(): StreamState {
  return { vehicles: new Map(), stops: new Map(), ready: false };
}

function isResource(value: unknown): value is Resource {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof value.id === "string" &&
    "type" in value &&
    typeof value.type === "string" &&
    "attributes" in value &&
    typeof value.attributes === "object" &&
    value.attributes !== null
  );
}

export function applyStreamEvent(
  state: StreamState,
  event: StreamEvent,
): boolean {
  let payload: unknown;
  try {
    payload = JSON.parse(event.data);
  } catch {
    return false;
  }
  if (event.event === "reset") {
    const resources = Array.isArray(payload)
      ? payload
      : typeof payload === "object" &&
          payload !== null &&
          "data" in payload &&
          Array.isArray(payload.data)
        ? [
            ...payload.data,
            ...("included" in payload && Array.isArray(payload.included)
              ? payload.included
              : []),
          ]
        : null;
    if (!resources) return false;
    state.vehicles.clear();
    for (const resource of resources) {
      if (!isResource(resource)) continue;
      if (resource.type === "vehicle")
        state.vehicles.set(resource.id, resource);
      if (resource.type === "stop") state.stops.set(resource.id, resource);
    }
    state.ready = true;
    return true;
  }
  if (!state.ready) return false;
  if (
    (event.event === "add" || event.event === "update") &&
    isResource(payload) &&
    payload.type === "vehicle"
  ) {
    state.vehicles.set(payload.id, payload);
    return true;
  }
  if (
    event.event === "remove" &&
    typeof payload === "object" &&
    payload !== null &&
    "type" in payload &&
    payload.type === "vehicle" &&
    "id" in payload &&
    typeof payload.id === "string"
  ) {
    state.vehicles.delete(payload.id);
    return true;
  }
  return false;
}

export function streamSnapshot(
  state: StreamState,
  knownStops: Map<string, Stop> = new Map(),
): Vehicle[] {
  const stops = new Map(state.stops);
  for (const vehicle of state.vehicles.values()) {
    const id = vehicle.relationships?.stop?.data?.id;
    const stop = id && knownStops.get(id);
    if (stop && !stops.has(stop.id)) {
      stops.set(stop.id, {
        id: stop.id,
        type: "stop",
        attributes: { name: stop.name },
      });
    }
  }
  return normalizeVehicles({
    data: [...state.vehicles.values()],
    included: [...stops.values()],
  });
}

export async function consumeEventStream(
  body: ReadableStream<Uint8Array>,
  onEvent: (event: StreamEvent) => void,
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let boundary: RegExpExecArray | null;
      while ((boundary = /\r?\n\r?\n/.exec(buffer))) {
        const frame = buffer.slice(0, boundary.index);
        buffer = buffer.slice(boundary.index + boundary[0].length);
        let name = "message";
        const data: string[] = [];
        for (const line of frame.split(/\r?\n/)) {
          if (line.startsWith("event:")) name = line.slice(6).trim();
          if (line.startsWith("data:"))
            data.push(line.slice(5).replace(/^ /, ""));
        }
        if (data.length) onEvent({ event: name, data: data.join("\n") });
      }
      if (buffer.length > 8_000_000) throw new Error("Invalid stream frame");
    }
  } finally {
    reader.releaseLock();
  }
}
