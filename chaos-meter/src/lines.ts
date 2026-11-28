// lines.ts: this is the module for defining and matching MBTA transit lines.

// The lines users can filter by. "as const" makes Typescript treat these as fixed values.
export const LINES = [
    { id: "All", label: "All lines", color: "#555555"},
    { id: "Red", label: "Red line", color: "#DA291C" },
    { id: "Mattapan", label: "Mattapan line", color: "#b14303" },
    { id: "Orange", label: "Orange line", color: "#ED8B00" },
    { id: "Blue", label: "Blue line", color: "#003DA5" },
    { id: "Green", label: "Green line", color: "#00843D" },
] as const;

// "All" | "Red" | "Mattapan" | "Orange" | "Blue" | "Green"
export type LineId = (typeof LINES)[number]["id"];


// Checks whether a route ID belongs to a line. "All" matches every route.
export function matchesLine(routeId: string, line: LineId): boolean {
    if (line === "All") return true;
    if (line === "Green") return routeId.startsWith("Green");     // Green-B, Green-C, Green-D, Green-E
    return routeId === line;
}

