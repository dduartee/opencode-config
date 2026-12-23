---
name: dduartee--human-in-the-loop-debug
description: Use when debugging embedded firmware where debug channels die, when testing sleep/wake transitions, or when physical device access is limited to visual feedback and a single button.
metadata:
  source: local
---

# Human-in-the-Loop Debug

## Overview

A closed-loop debug cycle where an agent writes code, builds and flashes firmware, and a human tests on the physical device — reporting visual or behavioral results back. Essential when traditional debug channels die during critical firmware states. Each iteration closes in 2-6 minutes.

## When to Use

- Communication channel dies during low-power states (sleep, deep sleep, power gating)
- No physical debugger access (JTAG/SWD unavailable or disconnected)
- No instrumentation equipment (logic analyzer, oscilloscope)
- Hardware has only a visual output device and one button as I/O
- Bugs that only manifest on physical hardware, never in simulation

## When NOT to Use

- Pure software logic — run unit tests on the host instead
- Bit-level protocol issues — need a logic analyzer to see the waveform
- High-frequency timing — need a GPIO toggle and oscilloscope
- Bugs reproducible in an emulator or simulator

## Decision Tree

```
Bug only manifests on physical hardware?
├── YES → Communication channel survives all power states?
│   ├── YES → Log everything. No human needed.
│   └── NO  → Device has visual output (display/LED)?
│       ├── YES → Use this skill + dduartee--display-guided-debug
│       └── NO  → Need external instrumentation
└── NO  → Reproduce in emulator and debug normally
```

## Core Pattern

```
Agent writes code → build + flash
  → Human powers on / resets device
  → Tests run, channel logs everything it can
  → Channel dies at the critical event (sleep, power loss)
  → Visual device shows post-event result
  → Human reports via chat: "showed Wake: motion!"
  → Agent analyzes, adjusts code
  → Next cycle
```

Each iteration closes through the human's eyes. The visual device is the only output channel that survives the event being debugged. The human's report is the only input the agent receives about what happened.

## Variations

**Automated test with human verification:** firmware runs a full test suite autonomously. The human only verifies the visual device shows the correct final state. No interaction needed during the test — just confirmation at the end.

**Recording session:** human starts/stops data recording with a button press. Firmware streams data before the critical event. Analysis happens offline. Human only needs to trigger start/stop at the right moments.

**Multi-device comparison:** same firmware, different builds. Human runs both devices side by side and compares visual behavior. Useful for regression testing when you have reference hardware.

**Continuous polling loop:** instead of one-shot tests, firmware runs a loop that enters the critical state every N seconds. Human watches the cycle and reports anomalies. Good for catching intermittent bugs.

## Anti-Patterns

- **Trusting the communication channel blindly.** It will die in the exact state you're debugging. Always have a visual fallback.
- **No visual fallback at all.** Even a single LED that blinks pass/fail codes is enough. Zero visual output means you're debugging blind.
- **Cycles too long (>15 minutes).** Long iteration times break flow. Optimize build time, flash time, and test duration aggressively.
- **Agent not reading previous reports.** Each cycle should incorporate all prior human feedback. Repeating the same question costs a full cycle.

## Common Mistakes

- **Assuming the visual output survives all power states.** Test it first. Some display controllers lose state and need full reinitialization.
- **Fixed delays after peripheral restore.** Peripherals take variable time to recover after power cycles. Poll with a generous timeout instead of a single `sleep(50ms)`.
- **Forgetting that input peripherals also need reset.** Touch controllers, buttons on shared power rails — they may need a hardware reset pulse before re-initialization.
- **Human reports what they THINK happened, not what they SAW.** Train the human to report exactly what appears on screen: literal text, colors, timing. Interpretation comes later.

## Quick Reference

| Cycle Step | Typical Duration | Tool |
|------------|-----------------|------|
| Code change | 1-5 min | Editor / agent |
| Build | ~30s | Build system |
| Flash | ~10s | Flashing tool |
| Test execution | 30-60s | Firmware on device |
| Human reports | ~5s | Chat / voice |
| **Total** | **2-6 min** | — |

## Skill Combinations

| If you need to... | Combine with | Because |
|-------------------|-------------|---------|
| Post-event visual feedback | dduartee--display-guided-debug | The visual device is the output channel when communication dies |
| Isolate which subsystem broke | dduartee--incremental-hw-test-layers | Each layer is one iteration of the human-in-the-loop cycle |
| Parse what was logged before channel died | dduartee--structured-log-parsing | Pre-event logs complement the human's visual report |
| Automate the build/flash step | A CI pipeline or build script | Reduces cycle time by removing manual build steps |
