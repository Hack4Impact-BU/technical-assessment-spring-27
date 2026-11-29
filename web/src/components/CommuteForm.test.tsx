// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CommuteInput } from '../hooks/useSavedCommutes'
import { CommuteForm } from './CommuteForm'

// The form against fixed MBTA answers: which lines stop at a station, which stations a
// route has. Enough of the network to build Kendall/MIT -> Park Street -> Blandford Street.
const ROUTES_AT: Record<string, string[]> = {
  'place-knncl': ['Red'],
  'place-pktrm': ['Red', 'Green-B', 'Green-C', 'Green-D', 'Green-E'],
}
const STATIONS_ON: Record<string, { id: string; name: string }[]> = {
  Red: [
    { id: 'place-knncl', name: 'Kendall/MIT' },
    { id: 'place-pktrm', name: 'Park Street' },
  ],
  'Green-B': [
    { id: 'place-pktrm', name: 'Park Street' },
    { id: 'place-bland', name: 'Blandford Street' },
  ],
}

vi.mock('../hooks/useNetwork', () => ({
  useNetwork: () => ({
    data: {
      stations: [
        { id: 'place-knncl', name: 'Kendall/MIT', lat: 0, lon: 0, lines: ['Red'] },
        { id: 'place-pktrm', name: 'Park Street', lat: 0, lon: 0, lines: ['Red', 'Green'] },
      ],
    },
    isError: false,
  }),
}))
vi.mock('../hooks/useCommuteOptions', () => ({
  useRoutesAtStation: (id: string | null) => ({
    data: id ? ROUTES_AT[id] : undefined,
    isPending: false,
    isError: false,
  }),
  useStationsOnRoute: (id: string | null) => ({
    data: id ? STATIONS_ON[id] : undefined,
    isPending: false,
    isError: false,
  }),
}))

afterEach(cleanup)

const pick = (name: string | RegExp) => fireEvent.click(screen.getByRole('radio', { name }))

describe('CommuteForm with a change of train (DEC-065)', () => {
  it('saves Red to Park Street, then the B branch to Blandford Street', () => {
    const onSave = vi.fn<(input: CommuteInput) => { ok: true }>(() => ({ ok: true }))
    render(<CommuteForm onSave={onSave} />)

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Class' } })
    fireEvent.change(screen.getByLabelText('Station you board at'), {
      target: { value: 'place-knncl' },
    })
    pick(/^Red line$/i)
    pick(/Toward Ashmont/)
    expect(screen.queryByRole('button', { name: /Add a change/ })).toBeNull()
    fireEvent.change(screen.getByLabelText(/Where you get off/), {
      target: { value: 'place-pktrm' },
    })

    fireEvent.click(screen.getByRole('button', { name: '+ Add a change at Park Street' }))
    expect(screen.getByRole('group', { name: 'Change 1 at Park Street' })).toBeTruthy()
    pick(/^Green line · B branch$/i)
    pick(/Toward Boston College/)
    fireEvent.change(screen.getAllByLabelText('Where you get off')[0], {
      target: { value: 'place-bland' },
    })
    fireEvent.change(screen.getByLabelText('Minutes to change'), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save commute' }))

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave.mock.calls[0][0]).toMatchObject({
      stationId: 'place-knncl',
      routeId: 'Red',
      directionId: 0,
      destinationId: 'place-pktrm',
      transfers: [
        {
          routeId: 'Green-B',
          directionId: 0,
          destinationId: 'place-bland',
          destinationName: 'Blandford Street',
          changeMin: 4,
        },
      ],
    })
  })

  it('will not save an unfinished change, and says which', () => {
    const onSave = vi.fn<(input: CommuteInput) => { ok: true }>(() => ({ ok: true }))
    render(<CommuteForm onSave={onSave} />)
    fireEvent.change(screen.getByLabelText('Station you board at'), {
      target: { value: 'place-knncl' },
    })
    pick(/^Red line$/i)
    pick(/Toward Ashmont/)
    fireEvent.change(screen.getByLabelText(/Where you get off/), {
      target: { value: 'place-pktrm' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Add a change/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Save commute' }))
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toBe(
      'Finish change 1: a line, a direction and where you get off.',
    )
  })

  it('choosing a different first stop clears the changes after it', () => {
    render(<CommuteForm onSave={() => ({ ok: true })} />)
    fireEvent.change(screen.getByLabelText('Station you board at'), {
      target: { value: 'place-knncl' },
    })
    pick(/^Red line$/i)
    pick(/Toward Ashmont/)
    const stop = screen.getByLabelText(/Where you get off/)
    fireEvent.change(stop, { target: { value: 'place-pktrm' } })
    fireEvent.click(screen.getByRole('button', { name: /Add a change/ }))
    expect(screen.queryByRole('group', { name: /Change 1/ })).toBeTruthy()
    fireEvent.change(stop, { target: { value: '' } })
    expect(screen.queryByRole('group', { name: /Change 1/ })).toBeNull()
  })

  it('editing a saved commute shows its change, and removing it saves one route', () => {
    const onSave = vi.fn<(input: CommuteInput) => { ok: true }>(() => ({ ok: true }))
    render(
      <CommuteForm
        initial={{
          id: 'c1',
          name: 'Class',
          stationId: 'place-knncl',
          stationName: 'Kendall/MIT',
          routeId: 'Red',
          directionId: 0,
          destinationId: 'place-pktrm',
          destinationName: 'Park Street',
          walkMin: 6,
          bufferMin: 2,
          transfers: [
            {
              routeId: 'Green-B',
              directionId: 0,
              destinationId: 'place-bland',
              destinationName: 'Blandford Street',
              changeMin: 3,
            },
          ],
        }}
        onSave={onSave}
      />,
    )
    expect(screen.getByRole('group', { name: 'Change 1 at Park Street' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Remove this change' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(onSave.mock.calls[0][0].transfers).toEqual([])
  })
})
