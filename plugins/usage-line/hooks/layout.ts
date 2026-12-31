import type { Limit, Usage } from '../types'

export type Segment = {
  label: string
  percent: number | null
  /** Cells of bar; 0 draws none. */
  bar: number
  /** Token counts or the time to a reset; empty draws none. */
  detail: string
}

export type Layout = { segments: Segment[]; separator: string }

export const tokens = (n: number): string => {
  if (n < 1000) return String(n)
  if (n < 999_500) return `${Math.round(n / 1000)}k`

  return `${Number((n / 1_000_000).toFixed(1))}M`
}

export const countdown = (ms: number): string => {
  const minutes = Math.max(1, Math.ceil(ms / 60_000))
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)

  if (days > 0) return `${days}d${hours}h`
  if (hours > 0) return `${hours}h${minutes % 60}m`

  return `${minutes}m`
}

export const percentText = (percent: number | null): string =>
  percent === null ? '–' : `${Math.round(percent)}%`

export const level = (percent: number): 'success' | 'warning' | 'error' =>
  percent >= 90 ? 'error' : percent >= 70 ? 'warning' : 'success'

/** Filled cells of a bar: anything above 0% shows at least one. */
export const filled = (percent: number | null, cells: number): number => {
  if (percent === null || percent <= 0) return 0

  return Math.min(cells, Math.max(1, Math.round((percent * cells) / 100)))
}

const limitSegment = (
  label: string,
  limit: Limit | null,
  now: number,
): Segment => {
  // Past its reset time a window starts again from nothing.
  const isReset = limit?.resetsAt != null && limit.resetsAt <= now
  const detail =
    limit?.resetsAt != null && !isReset
      ? `↻${countdown(limit.resetsAt - now)}`
      : ''

  return { label, percent: isReset ? 0 : (limit?.percent ?? null), bar: 0, detail }
}

export const width = ({ segments, separator }: Layout): number =>
  segments.reduce(
    (sum, s) =>
      sum +
      s.label.length +
      1 +
      (s.bar > 0 ? s.bar + 1 : 0) +
      percentText(s.percent).length +
      (s.detail ? s.detail.length + 1 : 0),
    separator.length * (segments.length - 1),
  )

/** The most detailed layout that fits in `columns`. */
export const layout = (usage: Usage, columns: number): Layout => {
  const { context, fiveHour, week, now } = usage
  const segments: Segment[] = [
    {
      label: 'ctx',
      percent: context.percent,
      bar: 0,
      detail:
        context.tokens === null
          ? ''
          : `${tokens(context.tokens)}/${tokens(context.window)}`,
    },
    limitSegment('5h', fiveHour, now),
    limitSegment('wk', week, now),
  ]
  const sized = (bar: number, hasDetail: boolean, separator: string) => ({
    segments: segments.map(s => ({
      ...s,
      bar,
      detail: hasDetail ? s.detail : '',
    })),
    separator,
  })
  const tiny = sized(0, false, ' ')

  return (
    [sized(10, true, ' · '), sized(8, false, ' · '), sized(4, false, ' · ')].find(
      one => width(one) <= columns,
    ) ?? tiny
  )
}
