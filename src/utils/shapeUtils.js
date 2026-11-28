import polyline from "@mapbox/polyline";

// Convert an encoded MBTA polyline into Leaflet coordinates
export function decodeShape(encodedPolyline) {

    // Return an empty array if no shape data is available
    if (!encodedPolyline) {
        return [];
    }

    return polyline.decode(encodedPolyline);
}

// Convert API shape resources into usable geographic data
export function getDecodedShapes(shapes = []) {

    return shapes.map((shape) => ({
        id: shape.id,
        positions: decodeShape(shape.attributes?.polyline)
    })).filter((shape) => shape.positions.length >= 2);
}