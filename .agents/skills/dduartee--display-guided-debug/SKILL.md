---
name: dduartee--display-guided-debug
description: Use when the debug communication channel dies (sleep, power loss, disconnection), when no JTAG or logic analyzer is available, or when you need user-visible feedback from firmware with a visual output device.
metadata:
  source: local
---

# Display-Guided Debug

## Overview

When the debug communication channel dies, the visual output device (display, LEDs, segment array) becomes your debug channel. Show instructions, results, and event causes on-screen. The human reports what they see. This is the only channel that survives certain power states.

## When to Use

- Communication channel dies in low-power states (sleep, deep sleep, power gating)
- No physical debugger connected (JTAG/SWD unavailable)
- Hardware has a visual output device as an available peripheral
- Need real-time visual feedback that survives power transitions
- Single button + visual device is the only I/O available

## When NOT to Use

- Communication channel always available — use that instead
- Hardware has no visual output — nothing to show
- Bugs visible only at high frequencies (>100 Hz refresh) — visual output too slow
- Need text input from the user on the device — visual output is output-only
- Visual device doesn't survive the power state you're debugging

## Decision Tree

```
Communication channel dies during the critical event?
├── YES → Device has visual output (display/LED)?
│   ├── YES → Visual output survives the power state?
│   │   ├── YES → Use this skill
│   │   └── NO  → Need external instrumentation (scope, logic analyzer)
│   └── NO  → Add at least an LED. One LED is enough.
└── NO  → Channel works — log everything through it
```

## Core Pattern

Three generic visual primitives that work across any visual output technology:

**show_message(line1, line2):** display information with explicit text color over explicit background color. Clear the screen first, set the background, then render text. Always set both colors — never rely on defaults.

**show_status(state):** indicate a binary status (OK/FAIL, READY/WAIT, PASS/FAIL) with a distinct background color. Green for pass, red for fail, yellow for waiting. The human sees the color before reading the text.

**wait_input(prompt, timeout):** show an instruction message, then poll the input peripheral until user action or timeout. Return a boolean. The input peripheral may need reconfiguration if it was power-gated.

## Variations

**Graphical display:** full pixel-addressed screen. Show text in multiple sizes, colors, and positions. Use color coding: bright green on dark background for primary info, gray for secondary. Add background color blocks for status (full-screen green = ready).

**LED patterns:** single or multiple LEDs encode state through blink patterns. One slow blink = waiting for input. Two fast blinks = test passed. Three fast blinks = test failed with error code N. Steady on = ready. Off = in low-power state.

**Segment/character display:** 7-segment, 14-segment, or character LCD. Show numeric codes, abbreviated status strings, or scrolling text. Limited but works even when the graphics pipeline is down.

**Combination:** use the richest available device as primary output, LEDs as backup. If the display controller fails to initialize after wake, fall back to LED blink codes.

## Anti-Patterns

- **Text color equals background color** → invisible output. Always set both text color and background color explicitly. Never assume the default theme is visible.
- **Accessing the visual device without synchronization** in a multi-tasking system. Acquire the framework lock before any draw operation. Log the failure if the lock times out.
- **Assuming the visual device survives all power states.** Test it first. Some controllers lose configuration and need full reinitialization after power cycles.
- **No visual fallback.** If your display has a complex driver that might not recover from sleep, add a simple LED as backup. One LED is infinitely better than zero feedback.

## Common Mistakes

- **Timeout on framework lock.** If the UI framework runs in a separate task, always acquire the lock with a timeout. Log the failure — it helps diagnose whether the UI task itself died.
- **Input peripheral dead after power cycle.** Touch controllers and buttons on shared power rails may enter a dead state. Toggle their hardware reset pin before re-initializing.
- **Visual device is the ONLY post-event channel.** There is no fallback. Everything the agent needs to know must be designed into what the visual device shows. Plan the output before writing the test.
- **User interprets instead of reports.** Train the human to report exactly what they see: literal text, colors, timing. "Green screen with OK text" is a fact. "It worked" is an interpretation.

## Quick Reference

| What to Show | Primitive | Visual Convention |
|-------------|-----------|-------------------|
| Instructions | show_message | Bright primary color on dark background |
| Test result — pass | show_status | Green background fill |
| Test result — fail | show_status | Red background fill |
| Waiting for input | show_message + wait_input | Pulsing or yellow indicator |
| Wake cause | show_message | "Wake: <source>" in primary color |
| Metrics | show_message | "<name>: <value> <unit>" in secondary color |
| Device ready | show_status | Solid green, "READY" text |

## Skill Combinations

| If you need to... | Combine with | Because |
|-------------------|-------------|---------|
| Close the debug loop with a human | dduartee--human-in-the-loop-debug | The visual device is the output channel. The human is the input channel. |
| Run multi-layer hardware tests | dduartee--incremental-hw-test-layers | Each layer uses show_message for instructions and show_status for results |
| Correlate display state with logs | dduartee--structured-log-parsing | Log everything possible BEFORE the channel dies. Step numbers correlate log lines to display states. |
| Recover from any power state | A power management reference | Understanding which power domains stay alive tells you which visual device primitives will work |
