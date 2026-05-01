import { useMemo } from 'react'
import clsx from 'clsx'
import { STATUS_COLORS, type MapRegion, type MapType, type Status } from '@/domain/types'

interface StateMapProps {
  type: MapType
  regions: MapRegion[]
  selectedRegionId?: string | null
  onRegionClick?: (region: MapRegion) => void
  onRegionContext?: (region: MapRegion, e: React.MouseEvent) => void
  showLabels?: boolean
  className?: string
  /** Aspect ratio of the map area, default 1:1 */
  ratio?: number
  /** Optional region counts (e.g. number of nodes/entries per region) */
  counts?: Record<string, number>
}

/**
 * StateMap — single visual grammar shared by material / work / chapter scales.
 *
 * Renders regions as SVG rectangles colored by status. Regions are positioned
 * via normalized 0..1 coordinates so the same component scales for any density.
 * On hover/click, the region surfaces metadata; the parent decides what action
 * to take (open chapter, mark "I'm working here", etc).
 *
 * We deliberately do NOT do force-directed graphs or animation — the goal is
 * a calm, scannable status surface, not a noisy dashboard.
 */
export function StateMap({
  type,
  regions,
  selectedRegionId,
  onRegionClick,
  onRegionContext,
  showLabels = true,
  className,
  ratio = 1,
  counts,
}: StateMapProps) {
  // Filter regions to those matching this map's scale.
  const visible = useMemo(() => regions.filter((r) => r.mapType === type), [regions, type])

  const W = 100
  const H = 100 / ratio

  return (
    <div className={clsx('w-full', className)}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-auto block"
        role="img"
        aria-label={`${type} state map`}
      >
        <rect x={0} y={0} width={W} height={H} fill="#0a0a0a" />
        {visible.map((r) => {
          const x = r.x * W
          const y = r.y * H
          const w = r.width * W
          const h = r.height * H
          const isSelected = selectedRegionId === r.id
          const fill = STATUS_COLORS[r.status]
          return (
            <g key={r.id}>
              <rect
                x={x + 0.5}
                y={y + 0.5}
                width={Math.max(0, w - 1)}
                height={Math.max(0, h - 1)}
                fill={fill}
                fillOpacity={r.status === 'empty' ? 0.4 : 0.85}
                stroke={isSelected ? '#fff' : '#171717'}
                strokeWidth={isSelected ? 0.6 : 0.3}
                onClick={() => onRegionClick?.(r)}
                onContextMenu={(e) => {
                  e.preventDefault()
                  onRegionContext?.(r, e)
                }}
                style={{ cursor: onRegionClick ? 'pointer' : 'default' }}
              >
                <title>
                  {r.label} ({r.status})
                  {counts && counts[r.id] !== undefined ? ` · ${counts[r.id]} items` : ''}
                </title>
              </rect>
              {showLabels && r.width >= 0.18 && r.height >= 0.18 && (
                <text
                  x={x + w / 2}
                  y={y + h / 2}
                  fill="#f5f5f5"
                  fontSize={Math.min(3, Math.min(w, h) * 0.18)}
                  textAnchor="middle"
                  dominantBaseline="central"
                  pointerEvents="none"
                  style={{ userSelect: 'none' }}
                >
                  {truncate(r.label, 14)}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

function truncate(s: string, max: number): string {
  return s.length <= max ? s : `${s.slice(0, max - 1)}…`
}

interface MapLegendProps {
  className?: string
  labels: Record<Status, string>
}

export function MapLegend({ className, labels }: MapLegendProps) {
  const order: Status[] = ['empty', 'planned', 'in_progress', 'stable', 'needs_attention']
  return (
    <div className={clsx('flex flex-wrap gap-x-3 gap-y-1 text-xs text-neutral-400', className)}>
      {order.map((s) => (
        <span key={s} className="flex items-center gap-1">
          <span
            className="inline-block h-2.5 w-2.5 rounded-sm border border-neutral-700"
            style={{ backgroundColor: STATUS_COLORS[s] }}
          />
          {labels[s]}
        </span>
      ))}
    </div>
  )
}
