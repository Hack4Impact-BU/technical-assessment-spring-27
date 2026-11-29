// LiveMap.tsx: draws the Leaflet map of Boston with one marker per vehicle, inside a framed panel.
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import type { Vehicle } from "../api/mbta";

const BOSTON_CENTER: [number, number] = [42.3601, -71.0589];

const STATUS_TEXT: Record<string, string> = {
    INCOMING_AT: "Incoming at",
    STOPPED_AT: "Stopped at",
    IN_TRANSIT_TO: "In transit to",
};

interface LiveMapProps {
    vehicles: Vehicle[];
}

export default function LiveMap({ vehicles }: LiveMapProps) {
    return (
        <section className="map-frame">
            <div className="map-utility">
                <span>Greater Boston / Live positions</span>
                <span className="map-legend"><i /> Vehicle in service</span>
            </div>
            <MapContainer center={BOSTON_CENTER} zoom={12} className="live-map">
                {/* Map tiles from OpenStreetMap */}
                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {vehicles.map((v) => (
                    <CircleMarker
                        key={v.id}
                        center={[v.lat, v.lng]}
                        radius={8}
                        pathOptions={{ color: "#FFFFFF", weight: 3, fillColor: v.color, fillOpacity: 1 }}
                    >
                        <Popup>
                            <strong>{v.routeName}</strong>
                            <span className="popup-train">Train {v.label} → {v.direction}</span>
                            <span>{STATUS_TEXT[v.status] ?? v.status} {v.nextStop}</span>
                        </Popup>
                    </CircleMarker>
                ))}
            </MapContainer>
            <div className="map-coordinate">42.3601° N / 71.0589° W</div>
        </section>
    );
}
