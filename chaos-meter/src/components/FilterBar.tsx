// FilterBar.tsx: this is the component for filtering by MBTA transit line.
import type { CSSProperties } from "react";
import { LINES, type LineId } from "../lines";

interface FilterBarProps {
    line: LineId;
    onLineChange: (line: LineId) => void;
    search: string;
    onSearchChange: (text: string) => void;
    autoRefresh: boolean;
    onAutoRefreshChange: (on: boolean) => void;
    onRefresh: () => void;
    lastUpdated: Date | null;
    shownCount: number;
    totalCount: number;
}


// FilterBar component for filtering and refreshing vehicle data.
export default function FilterBar({
    line, onLineChange, search, onSearchChange,
    autoRefresh, onAutoRefreshChange, onRefresh,
    lastUpdated, shownCount, totalCount,
}: FilterBarProps) {
    return (
        <section className="filter-bar" aria-label="Live map controls">
            <div className="filter-heading">
                <div>
                    <span className="section-kicker">Live operations</span>
                    <h2>Network map</h2>
                </div>
                <div className="vehicle-count">
                    <strong>{shownCount}</strong>
                    <span>of {totalCount}<br />vehicles shown</span>
                </div>
            </div>

            <div className="control-deck">
                <div className="control-group control-group--lines">
                    <span className="control-label">Filter by line</span>
                    <div className="line-chips" role="group" aria-label="Filter by line">
                        {LINES.map((l) => (
                            <button
                                key={l.id}
                                type="button"
                                className={line === l.id ? "chip chip--active" : "chip"}
                                style={{ "--chip-color": l.color } as CSSProperties}
                                aria-pressed={line === l.id}
                                onClick={() => onLineChange(l.id)}
                            >
                                <span className="chip-dot" />
                                {l.id}
                            </button>
                        ))}
                    </div>
                </div>

                <label className="search-wrap">
                    <span className="control-label">Find a vehicle</span>
                    <span className="search-field">
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                            <circle cx="11" cy="11" r="6.5" />
                            <path d="m16 16 4 4" />
                        </svg>
                        <input
                            type="search"
                            className="search"
                            value={search}
                            onChange={(e) => onSearchChange(e.target.value)}
                            placeholder="Stop, line, or train no."
                            aria-label="Search vehicles"
                        />
                    </span>
                </label>

                <div className="refresh-panel">
                    <span className="control-label">Feed controls</span>
                    <div className="refresh-row">
                        <button className="refresh-button" type="button" onClick={onRefresh}>
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M20 6v5h-5M4 18v-5h5" />
                                <path d="M6.1 9a7 7 0 0 1 11.5-2.6L20 9M4 15l2.4 2.6A7 7 0 0 0 17.9 15" />
                            </svg>
                            Refresh
                        </button>
                        <label className="toggle">
                            <input
                                type="checkbox"
                                checked={autoRefresh}
                                onChange={(e) => onAutoRefreshChange(e.target.checked)}
                            />
                            <span className="toggle-track"><span /></span>
                            <span>Auto</span>
                        </label>
                    </div>
                </div>
            </div>
            <div className="feed-status">
                <span className="feed-live"><i /> {autoRefresh ? "Auto-refresh every 15s" : "Manual refresh"}</span>
                <span>
                    Last sync {lastUpdated ? lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "waiting…"}
                </span>
            </div>
        </section>
    );
}
