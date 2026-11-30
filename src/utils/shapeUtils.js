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

// Prefer canonical shapes to reduce overlapping route geometry
export function getPreferredShapes(shapes = []) {

    const canonicalShapes = shapes.filter((shape) =>
        shape.id.startsWith("canonical-")
    );

    // Use all available shapes if canonical shapes are unavailable
    return canonicalShapes.length > 0
        ? canonicalShapes
        : shapes;
}