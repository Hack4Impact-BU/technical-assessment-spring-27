import { useEffect, useState } from "react";
import { getVehicles, type Vehicle } from "./api/mbta";
import LiveMap from "./components/LiveMap";

function App() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getVehicles()
      .then(setVehicles)
      .catch((err: Error) => setError(err.message));
  }, []);

  return (
    <main>
      <h1>Chaos Meter</h1>
      {error && <p>Couldn't load vehicle data: {error}</p>}
      <p>{vehicles.length} vehicles live</p>
      <LiveMap vehicles={vehicles} />
    </main>
  )
}

export default App;