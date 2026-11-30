import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import { getLineColor } from "../constants/mbta";

const BOSTON_CENTER = [42.3601, -71.0589];

export default function MapView({ vehicles }) {
    return (
        <div>
            <h2>Live Subway & Trolley Map ({vehicles.length} Active)</h2>

            <MapContainer
                center={BOSTON_CENTER}
                zoom={12}
                style={{ height: "500px", width: "100%", borderRadius: "8px" }}
            >
                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
            {vehicles.map((train) => {
                const { latitude, longitude, current_status, direction_id, label } =
                    train.attributes;
                const routeId = train.relationships?.route?.data?.id;

                if (!latitude || !longitude) return null;

                return (
                    <CircleMarker
                        key={train.id}
                        center={[latitude, longitude]}
                        radius={8}
                        pathOptions={{
                            color: "#ffffff",
                            weight: 2,
                            fillColor: getLineColor(routeId),
                            fillOpacity: 0.95,
                        }}>
                        <Popup>
                            <div>
                                <strong style={{ color: getLineColor(routeId)}}>
                                    {routeId} Line
                                </strong>
                                <p>Train #{label || train.id}</p>
                                <p>
                                    Direction:{" "}
                                    {direction_id === 0 ? "Outbound / West": "Inbound / East"}
                                </p>
                                <p>Status: {current_status?.replace(/_/g, " ")}</p>
                            </div>
                        </Popup>
                        </CircleMarker>
                
            );
        })}
        </MapContainer>
    </div>
)}