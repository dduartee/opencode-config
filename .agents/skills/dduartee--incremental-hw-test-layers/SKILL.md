---
name: dduartee--incremental-hw-test-layers
description: Use when debugging complex multi-peripheral interactions, isolating which subsystem breaks during power transitions, or building test confidence from simple to complex in embedded firmware.
metadata:
  source: local
---

# Incremental Hardware Test Layers

## Overview

Test hardware in layers: each layer adds exactly one subsystem. Only advance if the current layer passes. This isolates interaction bugs between peripherals — when A+B+C fails but A+B passes, you know C is the culprit. Always execute the base layer before adding complexity.

## When to Use

- Multiple interdependent peripherals on shared buses
- Power transitions (sleep, deep sleep, power gating) with several modules involved
- Isolating which subsystem breaks when two modules interact
- Building incremental confidence in new or modified firmware
- Regression testing: verifying that adding layer N doesn't break layers 1 through N-1

## When NOT to Use

- Single peripheral in isolation — no interaction to debug
- Pure software without hardware — unit tests cover this
- Bug already obvious from logs — go fix it directly
- All peripherals are independent (no shared bus, no shared power rail)

## Decision Tree

```
Bug appears when A + B + C are all active?
├── YES → Does A work alone?
│   ├── NO  → Fix A first
│   └── YES → Does B work alone?
│       ├── NO  → Fix B first
│       └── YES → Does A + B work together?
│           ├── NO  → Bug is in A↔B interaction
│           └── YES → Does A + B + C work?
│               ├── NO  → Bug is in C's interaction with A or B
│               └── YES → Bug is elsewhere. Expand layers.
└── NO  → Single-subsystem bug. No layers needed.
```

## Core Pattern

Build up complexity one layer at a time:

```
Layer 1: base peripheral    (display, LED, UART — your output channel)
Layer 2: + sensor           (IMU, temperature, pressure — your data source)
Layer 3: + wake source      (button, motion interrupt, timer)
Layer 4: + power management (light sleep, deep sleep)
Layer 5: + communication    (wireless advertising/broadcast)
Layer 6: + connected state  (wireless connected + streaming)
```

Each layer is a self-contained function:

```
1. Show instruction on visual device ("Press button for Layer N")
2. Wait for user action or timeout
3. Log everything possible via communication channel
4. Execute the layer's test
5. Show result on visual device
6. Report: PASSED or FAILED with specific reason
```

A failed layer halts the suite. Never continue past a failure — downstream results depend on upstream state and are unreliable.

## Variations

**Linear sequential (default):** layers execute in strict order. Layer N only runs if layers 1 through N-1 all passed. Simplest to implement and reason about.

**Matrix combination:** when peripherals are highly independent, test N×M combinations instead of linear layers. Useful for complex boards where any peripheral can interact with any other. More thorough but exponentially more tests.

**Regression loops:** when adding layer N, re-execute layers 1 through N-1 as a regression check. Catches cases where configuring a new peripheral disturbs an older one. Adds time but catches subtle bugs.

## Anti-Patterns

- **Skipping layers.** "I know layer 1 works, let me jump to layer 4." Layer 1 may have broken since you last tested it. Always start from the base.
- **Not resetting peripherals between layers.** Residual state from layer N contaminates layer N+1. Reset every peripheral to a known state before starting the next layer.
- **Testing wake sources without the power state.** A motion interrupt may only assert during sleep, not in active mode. Test it in the context where it's supposed to work.
- **Using the wrong reset method.** A software reset register may not clear internal firmware state. Use the peripheral's firmware command interface when available.

## Common Mistakes

- **Software reset doesn't clear all state.** Some peripherals have a firmware-level reset (command to internal MCU) that's different from the register-level software reset. The register reset leaves DSP/firmware state intact.
- **Wake sources behave differently in active vs sleep modes.** An interrupt pin may stay asserted in active mode and only toggle during sleep. Test wake sources in sleep mode, not in active mode.
- **Peripheral needs hardware reset after power cycle.** A power-gated peripheral may appear on the bus but return garbage data. Toggle its reset pin before re-initialization.
- **Polling timeout too short.** After a peripheral restore, a single fixed delay may not be enough. Poll a ready flag with a generous timeout budget.

## Quick Reference

| Layer Type | What to Test | Typical Duration | Stimulus |
|-----------|-------------|-----------------|----------|
| Base output | Visual device init/draw/clear | ~30s | None — automatic |
| Sensor | Data ready, timing jitter, sample rate | ~2s per 100 samples | None — automatic |
| Wake source | Interrupt assertion, debounce, edge detect | ~5s | Physical (press, shake) |
| Power state | Entry, wake, peripheral restore | 5-30s | Wake source or timer |
| Communication | Advertising, connection, data send | 5-30s | Remote device |
| Connected | Streaming, reconnect, post-sleep recovery | 10-60s | Remote device |

## Skill Combinations

| If you need to... | Combine with | Because |
|-------------------|-------------|---------|
| Show layer instructions and results | dduartee--display-guided-debug | Each layer uses the visual device for output when communication dies |
| Close the debug cycle | dduartee--human-in-the-loop-debug | Each layer is one iteration of the human-agent cycle |
| Parse layer results automatically | dduartee--structured-log-parsing | Each layer generates a `=== LAYER N PASSED/FAILED ===` section |
| Test power states with multiple wake sources | A low-power design reference | Understanding power domains helps design the right layers |
