import { useEffect } from "react";

const API_KEY = import.meta.env.VITE_MBTA_API_KEY;

function App() {
  useEffect(() => {
    const params = new URLSearchParams({
      "filter[route_type]": "0,1",   // 0 = light rail (Green), 1 = subway (Red/Orange/Blue)
      include: "stop,route,trip",    // also return the related stop/route/trip data
      api_key: API_KEY,
    });

    fetch(`https://api-v3.mbta.com/vehicles?${params}`)
      .then((res) => res.json())
      .then((json) => console.log(json));
  }, []);

  return <h1>Chaos Meter</h1>;
}

export default App;