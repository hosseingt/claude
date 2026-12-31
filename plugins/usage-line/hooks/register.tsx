import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionRateLimit } from 'claude-code'

import type { Limit, Usage } from '../types'
import { filled, layout, level, percentText } from './layout'

const REFRESH_MS = 30_000
// Shared by every session on this machine: the last limits any of them was told.
const LIMITS = 'limits'

type Limits = Pick<Usage, 'fiveHour' | 'week'>

const usage = atom({ plugin: 'usage-line', key: 'usage' } as const, null, {
  shape: 'usage-1',
})

const limitOf = (all: readonly SessionRateLimit[], kind: string): Limit | null => {
  const found = all.find(one => one.kind === kind)
  if (!found) return null

  return {
    percent: found.percentUsed,
    resetsAt: found.resetsAt ? Date.parse(found.resetsAt) : null,
  }
}

const refresh = async ($: EngineInterface) => {
  const [now, session, stored] = await Promise.all([
    $.clock.now(),
    $.session.usage(),
    $.store.get(LIMITS),
  ])
  const shared = stored as Limits | undefined
  const { context, rateLimits } = session

  await update($, usage, () => ({
    now,
    context: {
      percent: context.percent ?? null,
      tokens: context.tokens ?? null,
      window: context.window,
    },
    // The shared reading is never older than this session's: see session.measure.
    fiveHour: shared?.fiveHour ?? limitOf(rateLimits, 'five_hour'),
    week: shared?.week ?? limitOf(rateLimits, 'seven_day'),
  }))
}

export const register: Register = on => {
  let timer: { cancel: () => void } | undefined

  on('session.start', async ($, e, next) => {
    const started = await next(e)
    timer?.cancel()
    timer = $.clock.every(REFRESH_MS, () => refresh($))
    await refresh($)

    return started
  })

  on('session.measure', async ($, e, next) => {
    // Only a reading that just moved is news. An idle session's old one must
    // not replace what another session has since been told.
    if (e.changed.includes('rateLimits') && e.rateLimits.length > 0) {
      const limits: Limits = {
        fiveHour: limitOf(e.rateLimits, 'five_hour'),
        week: limitOf(e.rateLimits, 'seven_day'),
      }
      await $.store.set(LIMITS, limits)
    }
    await refresh($)

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const current = await read($, usage)
    if (e.props.hasSurvey || current === null) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const { segments, separator } = layout(current, e.props.bodyColumns)

    if (e.surface === 'terminal') {
      return (
        <Text wrap="truncate-end">
          {segments.map((s, i) => {
            const full = filled(s.percent, s.bar)

            return (
              <Text>
                <Text dimColor>{`${i > 0 ? separator : ''}${s.label} `}</Text>
                <Text color={level(s.percent ?? 0)}>{'█'.repeat(full)}</Text>
                <Text dimColor>{'░'.repeat(s.bar - full)}</Text>
                <Text>{`${s.bar > 0 ? ' ' : ''}${percentText(s.percent)}`}</Text>
                <Text dimColor>{s.detail ? ` ${s.detail}` : ''}</Text>
              </Text>
            )
          })}
        </Text>
      )
    }

    return (
      <Box flexDirection="row" flexWrap="nowrap" alignItems="center" columnGap={2}>
        {segments.map(s => (
          <Box flexDirection="row" flexShrink={0} alignItems="center" columnGap={1}>
            <Text dimColor size="caption" maxLines={1}>
              {s.label}
            </Text>
            {s.bar > 0 && (
              <Box width={s.bar} height={0.3} backgroundColor="promptBorder">
                <Box
                  width={`${Math.min(100, Math.round(s.percent ?? 0))}%`}
                  height={0.3}
                  backgroundColor={level(s.percent ?? 0)}
                />
              </Box>
            )}
            <Text size="caption" tabular maxLines={1}>
              {percentText(s.percent)}
            </Text>
            {s.detail !== '' && (
              <Text dimColor size="caption" tabular maxLines={1}>
                {s.detail}
              </Text>
            )}
          </Box>
        ))}
      </Box>
    )
  })
}
