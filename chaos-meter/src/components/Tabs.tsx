// Tabs.tsx: this is the module for defining and rendering the tabs in the application. With this, all tabs will be displayed on the same browser page. Users can switch between tabs to view different sections of the application.

// The IDs of the tabs available in the application. It is a union type: the tab can only ever be one of these 3 types below, otherwise, TypeScript will throw an error.
export type TabId = "map" | "alerts" | "analytics" | "commute";

const TABS: { id: TabId; label: string }[] = [
    { id: "map", label: "Live Map" },
    { id: "alerts", label: "Service Alerts" },
    { id: "analytics", label: "Line Analytics" },
    { id: "commute", label: "My Commute" },
];


interface TabsProps {
    active: TabId;
    onChange: (tab: TabId) => void;
}

export default function Tabs({ active, onChange }: TabsProps) {
    return (
        <nav className="tabs" role="tablist" aria-label="Views">
            {TABS.map((t) => (
                <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active === t.id}
                    className={active === t.id ? "tab tab--active" : "tab"}
                    onClick={() => onChange(t.id)}
                >
                    {t.label}
                </button>
            ))}
        </nav>
    );
}