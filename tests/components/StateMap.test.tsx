import { describe, expect, test } from 'vitest'
import { render } from '@testing-library/react'
import { MapLegend, StateMap } from '@/components/map/StateMap'
import { STATUS_COLORS, type MapRegion, type Status } from '@/domain/types'

const sample: MapRegion[] = [
  {
    id: 'r1',
    mapType: 'work',
    parentRegionId: null,
    x: 0,
    y: 0,
    width: 0.5,
    height: 0.5,
    label: 'Act 1',
    status: 'in_progress',
    density: 1,
  },
  {
    id: 'r2',
    mapType: 'work',
    parentRegionId: null,
    x: 0.5,
    y: 0,
    width: 0.5,
    height: 0.5,
    label: 'Act 2',
    status: 'planned',
    density: 1,
  },
  {
    id: 'r3',
    mapType: 'chapter',
    parentRegionId: null,
    x: 0,
    y: 0,
    width: 1,
    height: 1,
    label: '不同類型',
    status: 'stable',
    density: 1,
  },
]

describe('StateMap', () => {
  test('renders only regions of the requested type', () => {
    const { container } = render(<StateMap type="work" regions={sample} />)
    const rects = container.querySelectorAll('rect')
    // Background rect + 2 work regions
    expect(rects.length).toBe(3)
  })

  test('uses status color for each region', () => {
    const { container } = render(<StateMap type="work" regions={sample} />)
    const fills = Array.from(container.querySelectorAll('rect[fill]'))
      .map((el) => el.getAttribute('fill'))
      .filter(Boolean)
    expect(fills).toContain(STATUS_COLORS.in_progress)
    expect(fills).toContain(STATUS_COLORS.planned)
  })

  test('shows label as <text> only when region is large enough', () => {
    const tiny: MapRegion[] = [
      { ...sample[0]!, width: 0.1, height: 0.1 },
    ]
    const { container } = render(<StateMap type="work" regions={tiny} showLabels />)
    expect(container.querySelectorAll('text').length).toBe(0)
  })
})

describe('MapLegend', () => {
  test('renders all five statuses with their colors', () => {
    const labels: Record<Status, string> = {
      empty: 'A',
      planned: 'B',
      in_progress: 'C',
      stable: 'D',
      needs_attention: 'E',
    }
    const { container, getByText } = render(<MapLegend labels={labels} />)
    expect(getByText('A')).toBeInTheDocument()
    expect(getByText('E')).toBeInTheDocument()
    const swatches = container.querySelectorAll('span[style*="background-color"]')
    expect(swatches.length).toBe(5)
  })
})
