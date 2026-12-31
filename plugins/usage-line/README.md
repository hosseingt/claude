# usage-line

One line above the prompt, in the terminal and in VS Code:

```
ctx ███░░░░░░░ 34% 68k/200k · 5h ██████░░░░ 62% ↻1h12m · wk ████░░░░░░ 41% ↻3d4h
```

- `ctx`: this conversation's context window
- `5h`: your current usage limit, and the time until it resets
- `wk`: your weekly limit, and the time until it resets

Bars turn yellow at 70% and red at 90%. As the space narrows, the line drops the
details, then shortens the bars, then shows numbers only.

## Install

```
/plugin marketplace add hosseingt/claude
/plugin install usage-line@hosseingt
```

## How fresh it is

It updates after each reply and every 30 seconds. Claude Code learns your limits
only when Claude replies, so use on claude.ai or another device shows up after
your next reply. Sessions on the same computer share the latest limits. `–` means
there is no figure yet. Limits exist only on a Claude subscription, not with an
API key.

Built and tested with Claude Code 2.1.358. It makes no network requests.

## Test

```
claude plugin test plugins/usage-line
```
