// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ChaosScore } from '../domain/chaos'
import { SubwayChaos } from './SubwayChaos'

let scores: { routes: ChaosScore[]; network: ChaosScore } | null = null
vi.mock('../hooks/useChaosScores', () => ({ useChaosScores: () => scores }))

const network = (over: Partial<ChaosScore>): ChaosScore => ({
  scope: 'network',
  label: 'Whole subway',
  value: 2,
  band: 'smooth',
  provisional: true,
  confidence: 'low',
  confidenceReason: '',
  measuredWeight: 0.8,
  factors: [],
  floor: null,
  limitations: [],
  observedAt: null,
  computedAt: 0,
  modelVersion: 'C-0.1',
  ...over,
})

const show = (search = '') =>
  render(
    <MemoryRouter initialEntries={[`/${search}`]}>
      <SubwayChaos />
    </MemoryRouter>,
  )

afterEach(cleanup)

describe('SubwayChaos (sidebar row)', () => {
  it('shows the score out of 100 with its band in words, and says it is experimental', () => {
    scores = { routes: [], network: network({}) }
    show()
    const link = screen.getByRole('link')
    expect(link.textContent).toContain('2/100')
    expect(link.textContent).toContain('Smooth')
    expect(link.textContent).toContain('Experimental, provisional')
    expect(screen.getByText('Smooth').closest('.text-ok')).not.toBeNull()
  })

  it('a high score is red, and still in words', () => {
    scores = { routes: [], network: network({ value: 64, band: 'high', provisional: false }) }
    show()
    expect(screen.getByText('High chaos').closest('.text-danger')).not.toBeNull()
    expect(screen.getByRole('link').textContent).not.toContain('provisional')
  })

  it('opens the Chaos section of Analytics, keeping the line filter', () => {
    scores = { routes: [], network: network({}) }
    show('?line=Red')
    expect(screen.getByRole('link').getAttribute('href')).toBe('/analytics?line=Red#chaos')
  })

  it('says plainly when there is not enough data, with no number', () => {
    scores = { routes: [], network: network({ value: null, band: null }) }
    show()
    expect(screen.getByRole('link').textContent).toContain('Not enough live data yet')
    expect(screen.queryByText('/100')).toBeNull()
  })

  it('while the inputs load', () => {
    scores = null
    show()
    expect(screen.getByRole('link').textContent).toContain('Loading…')
  })
})
