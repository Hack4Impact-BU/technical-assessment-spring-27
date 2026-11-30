export const MBTA_API_KEY = import.meta.env.VITE_MBTA_API_KEY || "";
export const MBTA_BASE_URL = "https://api-v3.mbta.com";

export function getLineColor(routeId) {
    if (!routeId) return "#7C878E";
    if (routeId === "Red" || routeId === "Mattapan") return "#DA291C";
    if (routeId === "Orange") return "#ED8B00";
    if (routeId === "Blue") return "#003DA5";
    if (routeId.startsWith("Green")) return "#00843D";
    if (routeId.startsWith("CR-")) return "#80276C";
    return "#7C878E"
}

export function getLineFamily(routeId) {
    if (!routeId) return "Other";
    if (routeId.startsWith("Green")) return "Green";
    if (routeId.startsWith("Mattapan")) return "Red";
    return routeId
}