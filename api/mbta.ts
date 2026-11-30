const MBTA_API_URL = 'https://api-v3.mbta.com'
const REQUEST_TIMEOUT_MS = 8_000
const MAX_QUERY_PARAMETERS = 8
const MAX_QUERY_VALUE_LENGTH = 200
const MAX_PAGE_LIMIT = 100
const MAX_PAGE_OFFSET = 900

const allowedQueryParameters = {
  alerts: new Set([
    'filter[activity]',
    'filter[datetime]',
    'filter[route]',
    'filter[stop]',
    'include',
    'page[limit]',
    'page[offset]',
  ]),
  predictions: new Set([
    'filter[direction_id]',
    'filter[route]',
    'filter[stop]',
    'filter[trip]',
    'include',
    'page[limit]',
    'page[offset]',
    'sort',
  ]),
  routes: new Set([
    'filter[id]',
    'filter[type]',
    'page[limit]',
    'page[offset]',
  ]),
  shapes: new Set(['filter[route]', 'page[limit]', 'page[offset]']),
  stops: new Set([
    'filter[id]',
    'filter[location_type]',
    'filter[route]',
    'include',
    'page[limit]',
    'page[offset]',
  ]),
  vehicles: new Set([
    'filter[route]',
    'filter[stop]',
    'filter[trip]',
    'include',
    'page[limit]',
    'page[offset]',
  ]),
} as const

type Resource = keyof typeof allowedQueryParameters

export default {
  async fetch(request: Request): Promise<Response> {
    return handleMbtaRequest(request)
  },
}

export async function handleMbtaRequest(
  request: Request,
  apiKey = process.env.MBTA_API_KEY,
  fetcher: typeof fetch = fetch,
): Promise<Response> {
  if (request.method !== 'GET') {
    return jsonResponse(405, 'Only GET requests are supported.', {
      allow: 'GET',
    })
  }

  const requestUrl = new URL(request.url)
  const resourceValues = requestUrl.searchParams.getAll('resource')
  const resource = resourceValues[0]

  if (resourceValues.length !== 1 || !isResource(resource)) {
    return jsonResponse(400, 'A supported MBTA resource is required.')
  }

  const queryEntries = [...requestUrl.searchParams.entries()]
  if (queryEntries.length > MAX_QUERY_PARAMETERS) {
    return jsonResponse(400, 'Too many query parameters.')
  }

  const upstreamUrl = new URL(`/${resource}`, MBTA_API_URL)
  const allowedParameters = allowedQueryParameters[resource]

  for (const [name, value] of queryEntries) {
    if (name === 'resource') {
      continue
    }

    if (
      !allowedParameters.has(name) ||
      requestUrl.searchParams.getAll(name).length !== 1 ||
      value.length === 0 ||
      value.length > MAX_QUERY_VALUE_LENGTH ||
      containsControlCharacters(value)
    ) {
      return jsonResponse(400, `Unsupported or invalid query parameter: ${name}.`)
    }

    if (name === 'page[limit]') {
      const limit = Number(value)
      if (!Number.isInteger(limit) || limit < 1 || limit > MAX_PAGE_LIMIT) {
        return jsonResponse(
          400,
          `page[limit] must be an integer from 1 to ${MAX_PAGE_LIMIT}.`,
        )
      }
    }

    if (name === 'page[offset]') {
      const offset = Number(value)
      if (
        !Number.isInteger(offset) ||
        offset < 0 ||
        offset > MAX_PAGE_OFFSET
      ) {
        return jsonResponse(
          400,
          `page[offset] must be an integer from 0 to ${MAX_PAGE_OFFSET}.`,
        )
      }
    }

    upstreamUrl.searchParams.set(name, value)
  }

  if (!apiKey) {
    return jsonResponse(503, 'The MBTA API is not configured on the server.')
  }

  let upstreamResponse: Response
  try {
    upstreamResponse = await fetcher(upstreamUrl, {
      headers: {
        accept: 'application/vnd.api+json',
        'x-api-key': apiKey,
      },
      signal: AbortSignal.any([
        request.signal,
        AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      ]),
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      return jsonResponse(504, 'The MBTA API request timed out.')
    }

    if (request.signal.aborted) {
      throw error
    }

    if (error instanceof TypeError) {
      console.error('Unable to reach the MBTA API:', error.message)
      return jsonResponse(502, 'The MBTA API is temporarily unavailable.')
    }

    throw error
  }

  const headers = new Headers({
    'content-type':
      upstreamResponse.headers.get('content-type') ?? 'application/json',
    'x-content-type-options': 'nosniff',
  })

  headers.set(
    'cache-control',
    upstreamResponse.ok
      ? 'public, s-maxage=10, stale-while-revalidate=20'
      : 'no-store',
  )

  return new Response(upstreamResponse.body, {
    headers,
    status: upstreamResponse.status,
  })
}

function isResource(resource: string | undefined): resource is Resource {
  return resource !== undefined && Object.hasOwn(allowedQueryParameters, resource)
}

function containsControlCharacters(value: string): boolean {
  for (const character of value) {
    const codePoint = character.codePointAt(0)
    if (codePoint !== undefined && (codePoint < 32 || codePoint === 127)) {
      return true
    }
  }

  return false
}

function jsonResponse(
  status: number,
  error: string,
  additionalHeaders?: Record<string, string>,
): Response {
  const headers = new Headers(additionalHeaders)
  headers.set('cache-control', 'no-store')

  return Response.json({ error }, { headers, status })
}
