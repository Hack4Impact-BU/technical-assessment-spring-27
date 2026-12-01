export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const apiKey = process.env.MBTA_API_KEY;
  if (!apiKey)
    return Response.json(
      { error: "Live stream is not configured" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  try {
    const upstream = await fetch(
      "https://api-v3.mbta.com/vehicles?filter[route_type]=0,1,2,3,4&include=stop",
      {
        headers: { accept: "text/event-stream", "x-api-key": apiKey },
        cache: "no-store",
        signal: request.signal,
      },
    );
    if (
      !upstream.ok ||
      !upstream.body ||
      !upstream.headers.get("content-type")?.includes("text/event-stream")
    ) {
      return Response.json(
        { error: "MBTA live stream unavailable" },
        {
          status: upstream.status === 429 ? 429 : 502,
          headers: { "Cache-Control": "no-store" },
        },
      );
    }
    return new Response(upstream.body, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return Response.json(
      { error: "MBTA live stream unavailable" },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
