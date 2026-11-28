// LiveMap.tsx: this will just draw out the map. It doesn't yet know anything about the API.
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
        <MapContainer center={BOSTON_CENTER} zoom={12} className="live-map">
            // This will display the map tiles from OpenStreetMap
            <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {vehicles.map((v) => (
                <CircleMarker
                    key={v.id}
                    center={[v.lat, v.lng]}
                    radius={7}
                    pathOptions={{ color: "white", weight: 2, fillColor: v.color, fillOpacity: 1}}
                    >
                        <Popup>
                            <strong>{v.routeName}</strong>
                            <br/>
                            Train {v.label} → {v.direction}
                            <br/>
                            {STATUS_TEXT[v.status] ?? v.status} {v.nextStop}
                            </Popup>
                    </CircleMarker>
            ))}
        </MapContainer>
    );
}