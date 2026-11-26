import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { size, type Grid } from './engine/qr'

export type Point = [number, number]
interface Props {
  grid: Grid
  label: string
  colors?: Record<number, string>
  start?: (point: Point) => void
  move?: (point: Point) => void
  end?: () => void
  inspect?: (point: Point) => void
}
export function Matrix({ grid, label, colors, start, move, end, inspect }: Props) {
  const [cursor, setCursor] = useState<Point>([10, 10])
  const [focused, setFocused] = useState(false)
  const active = useRef<number | null>(null)
  const point = (event: PointerEvent<SVGSVGElement>): Point | undefined => {
    const svg = event.currentTarget
    const rect = svg.getBoundingClientRect()
    const x = Math.floor(((event.clientX - rect.left) * 29) / rect.width - 4)
    const y = Math.floor(((event.clientY - rect.top) * 29) / rect.height - 4)
    if (x >= 0 && y >= 0 && x < size && y < size) return [x, y]
  }
  const keyboard = (event: KeyboardEvent<SVGSVGElement>) => {
    if (active.current !== null || event.altKey || event.ctrlKey || event.metaKey) return
    const directions: Record<string, Point> = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0]
    }
    const direction = directions[event.key]
    if (direction) {
      event.preventDefault()
      const next = cursor.map((value, i) => Math.max(0, Math.min(20, value + direction[i]))) as Point
      setCursor(next)
      inspect?.(next)
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      start?.(cursor)
      end?.()
      inspect?.(cursor)
    }
  }
  const finish = (event: PointerEvent<SVGSVGElement>) => {
    if (event.pointerId !== active.current) return
    active.current = null
    end?.()
  }
  const interactive = Boolean(start || inspect)
  return (
    <svg
      viewBox="0 0 29 29"
      aria-label={label}
      role={start ? 'application' : 'img'}
      className={start ? 'matrix paintable' : 'matrix'}
      tabIndex={interactive ? 0 : undefined}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onKeyDown={interactive ? keyboard : undefined}
      onPointerDown={
        interactive
          ? (event) => {
              const cell = point(event)
              if (!cell || event.button !== 0 || active.current !== null) return
              setCursor(cell)
              inspect?.(cell)
              if (!start) return
              active.current = event.pointerId
              event.currentTarget.setPointerCapture(event.pointerId)
              start(cell)
            }
          : undefined
      }
      onPointerMove={
        interactive
          ? (event) => {
              const cell = point(event)
              if (!cell) return
              inspect?.(cell)
              if (active.current === event.pointerId) move?.(cell)
            }
          : undefined
      }
      onPointerUp={finish}
      onPointerCancel={finish}
      onLostPointerCapture={finish}
    >
      <rect width="29" height="29" fill="white" />
      <g shapeRendering="crispEdges">
        {grid.flatMap((row, y) =>
          row.map((dark, x) => {
            const color = colors?.[y * size + x] ?? (dark ? '#000' : undefined)
            return color && <rect key={y * size + x} x={x + 4} y={y + 4} width="1" height="1" fill={color} />
          })
        )}
      </g>
      {interactive && focused && (
        <rect
          x={cursor[0] + 4}
          y={cursor[1] + 4}
          width="1"
          height="1"
          fill="none"
          stroke="#5361e9"
          strokeWidth=".18"
        />
      )}
    </svg>
  )
}
