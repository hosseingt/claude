export type Limit = { percent: number; resetsAt: number | null }

export type Usage = {
  /** When this was read, in milliseconds since the epoch. */
  now: number
  context: { percent: number | null; tokens: number | null; window: number }
  fiveHour: Limit | null
  week: Limit | null
}

declare module 'claude-code' {
  interface PluginState {
    'usage-line': { usage: Shaped<Usage | null> }
  }
}
