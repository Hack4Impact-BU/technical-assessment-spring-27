import { NavLink } from "react-router-dom";

export default function Navbar() {
    return (
        <header className="navbar">

            <NavLink to="/" className="brand">
                <div className="brand-logo">
                    <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                        className="brand-gauge"
                    >
                        {/* Outer gauge arc */}
                        <path
                            d="M5 19 A9 9 0 1 1 19 19"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                        />

                        {/* Gauge needle */}
                        <path
                            d="M10.2 15.8
                            Q8.5 17.8 10.5 18.8
                            Q12.3 19.7 13.4 17.5
                            L16.2 10.5
                            Z"
                            fill="currentColor"
                        />
                    </svg>
                </div>

                <div className="brand-text">
                    <span className="brand-title">
                        Chaos Meter
                    </span>

                    <span className="brand-subtitle">
                        Boston Transit
                    </span>
                </div>
            </NavLink>

            <nav className="nav-links" aria-label="Main navigation">

                <NavLink to="/" end>
                    Live Map
                </NavLink>

                <NavLink to="/alerts">
                    Service Alerts
                </NavLink>

                <NavLink to="/analytics">
                    Analytics
                </NavLink>

                <NavLink to="/commute">
                    My Commute
                </NavLink>

            </nav>

        </header>
    );
}