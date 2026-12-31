import { describe, expect, mock, test } from 'claude-code/testing'

import { countdown, filled, layout, level, tokens, width } from '../hooks/layout'

const MINUTE = 60_000
const NOW = Date.UTC(2026, 0, 1)
const iso = (ms: number) => new Date(ms).toISOString()

const BAND = (bodyColumns: number) =>
  ({
    plugin: 'usage-line',
    component: 'AbovePrompt',
    requestId: 'band',
    props: {
      hasSurvey: false,
      isCollapsed: false,
      isWorking: false,
      maxRows: 10,
      bodyColumns,
      scroll: { offset: 0, bodyRows: 9 },
      view: {},
    },
  }) as const

const limits = (five: number, week: number) => [
  { kind: 'five_hour', percentUsed: five, resetsAt: iso(NOW + 72 * MINUTE) },
  { kind: 'seven_day', percentUsed: week, resetsAt: iso(NOW + 76 * 60 * MINUTE) },
]
const context = { tokens: 68_000, window: 200_000, percent: 34 }

const sample = {
  now: NOW,
  context,
  fiveHour: { percent: 62, resetsAt: NOW + 72 * MINUTE },
  week: { percent: 41, resetsAt: NOW + 76 * 60 * MINUTE },
}

describe('layout', () => {
  test('drops detail, then bar length, then bars, and always fits', () => {
    const at = (columns: number) =>
      layout(sample, columns).segments.map(s => [s.bar, s.detail !== ''])[0]
    expect(at(120)).toEqual([10, true])
    expect(at(80)).toEqual([10, true])
    expect(at(79)).toEqual([8, false])
    expect(at(51)).toEqual([4, false])
    expect(at(39)).toEqual([0, false])
    for (let columns = 21; columns < 150; columns++) {
      expect(width(layout(sample, columns)) <= columns).toBe(true)
    }
  })

  test('formats numbers', () => {
    expect([950, 68_000, 999_600, 1_000_000, 1_240_000].map(tokens)).toEqual(
      ['950', '68k', '1M', '1M', '1.2M'],
    )
    expect([20_000, 72 * MINUTE, 76 * 60 * MINUTE].map(countdown)).toEqual(
      ['1m', '1h12m', '3d4h'],
    )
    expect([0, 1, 34, 100, 130].map(p => filled(p, 10))).toEqual([0, 1, 3, 10, 10])
    expect([69, 70, 90].map(level)).toEqual(['success', 'warning', 'error'])
  })

  test('a window past its reset reads 0%', () => {
    const later = { ...sample, now: NOW + 73 * MINUTE }
    expect(layout(later, 120).segments[1]).toEqual(
      { label: '5h', percent: 0, bar: 10, detail: '' },
    )
  })
})

test('draws one line in the terminal and follows the width', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.store(on)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({
    value: { startedAt: NOW, context, rateLimits: limits(62, 41) },
  }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const lines = {
    100: 'ctx ███░░░░░░░ 34% 68k/200k · 5h ██████░░░░ 62% ↻1h12m · wk ████░░░░░░ 41% ↻3d4h',
    60: 'ctx ███░░░░░ 34% · 5h █████░░░ 62% · wk ███░░░░░ 41%',
    45: 'ctx █░░░ 34% · 5h ██░░ 62% · wk ██░░ 41%',
    30: 'ctx 34% 5h 62% wk 41%',
  }
  for (const [columns, line] of Object.entries(lines)) {
    const ui = await $.ui.mount({ ...BAND(Number(columns)), surface: 'terminal' })
    expect((await ui.find({ type: 'Text' }))?.text).toBe(line)
    await ui.unmount()
  }
})

test('draws in VS Code, with dashes before the first reply', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.store(on)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({
    value: { startedAt: NOW, context: { window: 200_000 }, rateLimits: [] },
  }))
  await $.session.start({ cwd: '/', surface: 'vscode', isInteractive: true })

  const ui = await $.ui.mount({ ...BAND(100), surface: 'vscode' })
  expect(await ui.find({ type: 'Text', text: /^ctx$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^–$/ })).toBeDefined()
  await ui.unmount()
})

test('every 30 seconds picks up what another session was told', async ($, on) => {
  const clock = mock.clock(on, { now: NOW })
  let shared: unknown
  on('store.get', () => ({ value: shared }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({
    value: { startedAt: NOW, context, rateLimits: limits(10, 20) },
  }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND(30), surface: 'terminal' })
  const line = async () => (await ui.find({ type: 'Text' }))?.text
  expect(await line()).toBe('ctx 34% 5h 10% wk 20%')

  shared = {
    fiveHour: { percent: 55, resetsAt: null },
    week: { percent: 66, resetsAt: null },
  }
  await clock.advance(29_000)
  expect(await line()).toBe('ctx 34% 5h 10% wk 20%')
  await clock.advance(1_000)
  expect(await line()).toBe('ctx 34% 5h 55% wk 66%')
  await ui.unmount()
})
