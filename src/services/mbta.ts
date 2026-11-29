export type MbtaResource =
  | 'alerts'
  | 'predictions'
  | 'routes'
  | 'shapes'
  | 'stops'
  | 'vehicles'

export type MbtaRecord<TAttributes> = {
  id: string
  attributes: TAttributes
  relationships?: {
    route?: { data: { id: string; type: string } | null }
    stop?: { data: { id: string; type: string } | null }
    trip?: { data: { id: string; type: string } | null }
  }
}

export type MbtaIncludedResource = {
  id: string
  type: string
  attributes: unknown
}

export type MbtaCollection<TAttributes> = {
  data: MbtaRecord<TAttributes>[]
  included?: MbtaIncludedResource[]
}

const PAGE_SIZE = 100
const MAX_PAGES = 10

export async function fetchAllMbtaRecords<TAttributes>(
  resource: MbtaResource,
  filters: Readonly<Record<string, string>>,
  signal: AbortSignal,
): Promise<MbtaRecord<TAttributes>[]> {
  const collection = await fetchAllMbtaCollection<TAttributes>(
    resource,
    filters,
    signal,
  )

  return collection.data
}

export async function fetchAllMbtaCollection<TAttributes>(
  resource: MbtaResource,
  filters: Readonly<Record<string, string>>,
  signal: AbortSignal,
): Promise<MbtaCollection<TAttributes>> {
  const records: MbtaRecord<TAttributes>[] = []
  const included = new Map<string, MbtaIncludedResource>()

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const offset = page * PAGE_SIZE
    const collection = await fetchMbtaCollection<TAttributes>(
      resource,
      {
        ...filters,
        'page[limit]': String(PAGE_SIZE),
        'page[offset]': String(offset),
      },
      signal,
    )

    records.push(...collection.data)
    for (const includedResource of collection.included ?? []) {
      included.set(
        `${includedResource.type}:${includedResource.id}`,
        includedResource,
      )
    }

    if (collection.data.length < PAGE_SIZE) {
      return { data: records, included: [...included.values()] }
    }
  }

  throw new Error(`The MBTA ${resource} response exceeded the page limit.`)
}

export async function fetchMbtaCollection<TAttributes>(
  resource: MbtaResource,
  filters: Readonly<Record<string, string>>,
  signal: AbortSignal,
): Promise<MbtaCollection<TAttributes>> {
  const url = new URL('/api/mbta', window.location.origin)
  url.searchParams.set('resource', resource)
  for (const [name, value] of Object.entries(filters)) {
    url.searchParams.set(name, value)
  }

  const response = await fetch(url, { signal })
  const payload: unknown = await response.json()

  if (!response.ok) {
    throw new Error(getErrorMessage(payload, response.status))
  }

  if (!isMbtaCollection<TAttributes>(payload)) {
    throw new Error('The MBTA API returned an unexpected response.')
  }

  return payload
}

function isMbtaCollection<TAttributes>(
  payload: unknown,
): payload is MbtaCollection<TAttributes> {
  if (
    typeof payload === 'object' &&
    payload !== null &&
    'data' in payload &&
    Array.isArray(payload.data)
  ) {
    if (!('included' in payload)) {
      return true
    }

    return (
      Array.isArray(payload.included) &&
      payload.included.every(isMbtaIncludedResource)
    )
  }

  return false
}

function isMbtaIncludedResource(
  resource: unknown,
): resource is MbtaIncludedResource {
  return (
    typeof resource === 'object' &&
    resource !== null &&
    'id' in resource &&
    typeof resource.id === 'string' &&
    'type' in resource &&
    typeof resource.type === 'string' &&
    'attributes' in resource &&
    typeof resource.attributes === 'object' &&
    resource.attributes !== null
  )
}

function getErrorMessage(payload: unknown, status: number): string {
  if (typeof payload !== 'object' || payload === null) {
    return `MBTA request failed with status ${status}.`
  }

  if ('error' in payload && typeof payload.error === 'string') {
    return payload.error
  }

  if ('errors' in payload && Array.isArray(payload.errors)) {
    const firstError: unknown = payload.errors[0]
    if (
      typeof firstError === 'object' &&
      firstError !== null &&
      'detail' in firstError &&
      typeof firstError.detail === 'string'
    ) {
      return firstError.detail
    }
  }

  return `MBTA request failed with status ${status}.`
}
