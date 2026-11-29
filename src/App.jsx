import { lazy, Suspense } from "react";
import { Routes, Route } from "react-router-dom";

import Navbar from "./components/Navbar.jsx";
import LiveMap from "./pages/LiveMap.jsx";

import "./App.css";

// Load secondary pages only when they are needed
const ServiceAlerts = lazy(() => import("./pages/ServiceAlerts.jsx"));
const Analytics = lazy(() => import("./pages/Analytics.jsx"));
const MyCommute = lazy(() => import("./pages/MyCommute.jsx"));

export default function App() {
    return (
        <div className="app">

            <Navbar />

            <main className="main-content">

                {/* Display a loading message while a page is being downloaded */}
                <Suspense
                    fallback={
                        <section className="page">
                            <p className="page-loading">
                                Loading page...
                            </p>
                        </section>
                    }
                >

                    <Routes>

                        <Route
                            path="/"
                            element={<LiveMap />}
                        />

                        <Route
                            path="/alerts"
                            element={<ServiceAlerts />}
                        />

                        <Route
                            path="/analytics"
                            element={<Analytics />}
                        />

                        <Route
                            path="/commute"
                            element={<MyCommute />}
                        />

                        <Route
                            path="*"
                            element={<h1>Page not found</h1>}
                        />

                    </Routes>

                </Suspense>

            </main>

            <footer className="footer">
                Powered by MBTA V3 API | Boston Transit Chaos Meter
            </footer>

        </div>
    );
}