// Tabs.tsx: this is the module for defining and rendering the tabs in the application. With this, all tabs will be displayed on the same browser page. Users can switch between tabs to view different sections of the application.

// The IDs of the tabs available in the application. It is a union type: the tab can only ever be one of these 4 values below, otherwise, TypeScript will throw an error.
export type TabId = "map" | "alerts" | "analytics" | "commute";

// label = full name on wide screens; short = the label in the phone's bottom tab bar
const TABS: { id: TabId; label: string; short: string }[] = [
    { id: "map", label: "Live Map", short: "MAP" },
    { id: "alerts", label: "Service Alerts", short: "ALERTS" },
    { id: "analytics", label: "Line Analytics", short: "DATA" },
    { id: "commute", label: "My Commute", short: "COMMUTE" },
];


interface TabsProps {
    active: TabId;
    onChange: (tab: TabId) => void;
}

// A small line-drawn icon for each tab
function TabIcon({ id }: { id: TabId }) {
    if (id === "map") {
        return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 18 4-12 4 12 4-12 4 12M6 14h12M5 18h14" /></svg>;
    }
    if (id === "alerts") {
        return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M7 21h10M8 4h8v10H8z" /><circle cx="12" cy="8" r="2" /></svg>;
    }
    if (id === "analytics") {
        return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V8m5 12V4m6 16V10m5 10V6M2 20h20" /></svg>;
    }
    return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 17V7c0-2 2-3 6-3s6 1 6 3v10M5 17h14M8 20l2-3m6 3-2-3" /><circle cx="9" cy="13" r="1" /><circle cx="15" cy="13" r="1" /><path d="M9 7h6" /></svg>;
}

export default function Tabs({ active, onChange }: TabsProps) {
    return (
        <nav className="tabs" role="tablist" aria-label="Views">
            {TABS.map((t, index) => (
                <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active === t.id}
                    className={active === t.id ? "tab tab--active" : "tab"}
                    onClick={() => onChange(t.id)}
                >
                    <span className="tab-icon"><TabIcon id={t.id} /></span>
                    <span className="tab-index">0{index + 1}</span>
                    <span className="tab-label">{t.label}</span>
                    <span className="tab-short">{t.short}</span>
                </button>
            ))}
        </nav>
    );
}
