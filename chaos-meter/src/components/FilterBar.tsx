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
        <div className="filter-bar">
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
                        {l.label}
                    </button>
                ))}
            </div>

            <input
                type="search"
                className="search"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search by stop, line or train number"
                aria-label="Search vehicles"
            />

            <div className="refresh-row">
                <button type="button" onClick={onRefresh}>↻ Refresh</button>
                <label>
                    <input 
                    type="checkbox"
                    checked={autoRefresh}
                    onChange={(e) => onAutoRefreshChange(e.target.checked)}
                    />
                    Auto refresh every 15 seconds 
                </label>
                <span className="status">
                    Showing {shownCount} of {totalCount} vehicles · Updated{" "}
                    {lastUpdated ? lastUpdated.toLocaleTimeString() : "—"}
                </span>
            </div>
        </div>
    );
}