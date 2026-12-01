export function timeLabel(value: string | number | null) {
  if (value === null || !Number.isFinite(new Date(value).getTime()))
    return "Unavailable";
  return (
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
    }).format(new Date(value)) + " ET"
  );
}
