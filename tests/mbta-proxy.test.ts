import assert from 'node:assert/strict'
import test from 'node:test'
import { handleMbtaRequest } from '../api/mbta.ts'

test('requires a supported resource and rejects unapproved parameters', async () => {
  const calls: string[] = []
  const fetcher: typeof fetch = async (input) => {
    calls.push(String(input))
    return Response.json({ data: [] })
  }

  const missingResource = await handleMbtaRequest(
    new Request('https://app.example/api/mbta'),
    'test-key',
    fetcher,
  )
  const unapprovedParameter = await handleMbtaRequest(
    new Request(
      'https://app.example/api/mbta?resource=vehicles&url=https%3A%2F%2Fexample.com',
    ),
    'test-key',
    fetcher,
  )

  assert.equal(missingResource.status, 400)
  assert.equal(unapprovedParameter.status, 400)
  assert.deepEqual(calls, [])
})

test('keeps the key in the upstream header and returns only MBTA data', async () => {
  let upstreamUrl = ''
  let upstreamKey = ''
  const fetcher: typeof fetch = async (input, init) => {
    upstreamUrl = String(input)
    upstreamKey = new Headers(init?.headers).get('x-api-key') ?? ''
    return Response.json({ data: [{ id: 'vehicle-1' }] })
  }

  const response = await handleMbtaRequest(
    new Request(
      'https://app.example/api/mbta?resource=vehicles&filter%5Broute%5D=Red&page%5Blimit%5D=20',
    ),
    'test-only-secret',
    fetcher,
  )
  const responseBody = await response.text()

  assert.equal(response.status, 200)
  assert.equal(upstreamKey, 'test-only-secret')
  assert.match(upstreamUrl, /^https:\/\/api-v3\.mbta\.com\/vehicles\?/)
  assert.match(upstreamUrl, /filter%5Broute%5D=Red/)
  assert.equal(upstreamUrl.includes('test-only-secret'), false)
  assert.equal(responseBody.includes('test-only-secret'), false)
  assert.match(response.headers.get('cache-control') ?? '', /s-maxage=10/)
})

test('returns a clear configuration error when no server key is set', async () => {
  const response = await handleMbtaRequest(
    new Request('https://app.example/api/mbta?resource=vehicles'),
    '',
    async () => {
      throw new Error('The upstream must not be called.')
    },
  )

  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), {
    error: 'The MBTA API is not configured on the server.',
  })
})

test('allows an alert query scoped to a specific datetime', async () => {
  let upstreamUrl = ''
  const fetcher: typeof fetch = async (input) => {
    upstreamUrl = String(input)
    return Response.json({ data: [] })
  }
  const response = await handleMbtaRequest(
    new Request(
      'https://app.example/api/mbta?resource=alerts&filter%5Broute%5D=Red&filter%5Bdatetime%5D=2026-11-29T22%3A28%3A00.000Z',
    ),
    'test-key',
    fetcher,
  )

  assert.equal(response.status, 200)
  assert.match(upstreamUrl, /filter%5Bdatetime%5D=2026-11-29T22%3A28%3A00\.000Z/)
})

test('limits pagination and rejects non-GET requests', async () => {
  const oversizedPage = await handleMbtaRequest(
    new Request(
      'https://app.example/api/mbta?resource=vehicles&page%5Blimit%5D=101',
    ),
    'test-key',
    async () => Response.json({ data: [] }),
  )
  const excessiveOffset = await handleMbtaRequest(
    new Request(
      'https://app.example/api/mbta?resource=vehicles&page%5Boffset%5D=901',
    ),
    'test-key',
    async () => Response.json({ data: [] }),
  )
  const postRequest = await handleMbtaRequest(
    new Request('https://app.example/api/mbta?resource=vehicles', {
      method: 'POST',
    }),
    'test-key',
    async () => Response.json({ data: [] }),
  )

  assert.equal(oversizedPage.status, 400)
  assert.equal(excessiveOffset.status, 400)
  assert.equal(postRequest.status, 405)
  assert.equal(postRequest.headers.get('allow'), 'GET')
})
