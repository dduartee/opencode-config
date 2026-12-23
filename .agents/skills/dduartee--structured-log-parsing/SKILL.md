---
name: dduartee--structured-log-parsing
description: Use when automating test validation from firmware serial output, building CI pipelines that parse embedded output, or when logs need machine-parseable structure with PASS/FAIL markers.
metadata:
  source: local
---

# Structured Log Parsing

## Overview

Firmware tests produce text output through communication channels. Structure that output with numbered steps, section markers, and PASS/FAIL verdicts — enabling automated parsing with zero infrastructure. A single `grep` pipeline becomes your test runner.

## When to Use

- Firmware tests where a text channel is the only debug output
- Continuous integration or hardware-in-the-loop (HIL) test automation
- Post-event logs where the primary communication channel dies during certain states
- Any firmware where you need `grep → bool` for test validation
- Multi-stage test suites that must be parsed by external tools

## When NOT to Use

- Binary protocols (CBOR, Protobuf, MessagePack) — parse those directly
- High-throughput logs (>1000 lines/second) — structured log is overhead
- Systems with local storage — write structured data (JSON, SQLite) directly to flash/SD
- Single-purpose output where a single exit code suffices

## Decision Tree

```
Need to validate firmware without debugger?
├── YES → Output is text via serial/wireless channel?
│   ├── YES → Output must survive channel loss (sleep/power)?
│   │   ├── YES → Use this skill + dduartee--display-guided-debug
│   │   └── NO  → Use this skill alone
│   └── NO  → Use binary protocol or local storage
└── NO  → Debugger available — use unit tests on host
```

## Core Pattern

Three levels of structure, all channel-agnostic. They work identically over serial, wireless transport, or memory buffer:

**Level 1 — Section markers:**
```
=== <NAME> TEST START ===
=== <NAME> TEST PASSED ===
=== <NAME> TEST FAILED ===
```

**Level 2 — Numbered steps:**
```
[T<test>.<step>] <description>
[T<test>.<step>] <metric>=<value> <unit>
```

**Level 3 — Suite boundaries:**
```
=== ALL TESTS PASSED ===
=== TEST HALTED ===
```

Steps carry timing implicitly through their position in the output stream. A step-number-to-display-state mapping lets a human correlate log lines with what the device is doing.

**Bail-on-failure:** if any test fails, log the error and jump to a suite-level `=== TEST HALTED ===` marker. Never continue testing after a failure — the remaining results are unreliable.

## Variations

**Early-boot output:** when the logging framework hasn't initialized yet, use a raw output path with absolute timestamps. Tag every line with the same section marker so grep pipelines work across both early-boot and framework output.

**Streaming format:** for real-time plotting or telemetry, use a compact line format like `>key:value` with one metric per line. The structure is channel-agnostic — the same format works over serial, wireless, or a network bridge.

**Wireless transport:** when output goes over a wireless channel instead of serial, the format doesn't change. Account for variable latency and potential packet loss — add sequence numbers if ordering matters.

## Anti-Patterns

- **Logging without markers.** If every line looks the same, grep can't distinguish pass from fail. Always wrap tests in section markers.
- **Steps without numbers.** If step 3 fails but there's no number, you can't tell which step failed. Number everything.
- **Output without newline terminators.** Unflushed buffers lose data when the channel drops. Always terminate lines and flush if the transport supports it.
- **Continuing after a failure.** A failed assertion in test 2 invalidates tests 3-10. Halt the suite immediately.

## Common Mistakes

- **Invisible output on visual devices.** Text color matching background color — always set both explicitly.
- **Interleaved output paths.** When raw output and framework output share the same channel, they interleave. Tag both with the same marker format so a single filter works.
- **Channel loss in low-power states.** The communication channel may die in certain power states. The log captures everything BEFORE that point — the visual device covers what comes after.

## Quick Reference

| Scenario | Pattern | Pipeline |
|----------|---------|----------|
| Test passed/failed | `===.*(PASSED\|FAILED)` | `grep -E "===.*(PASSED\|FAILED)"` |
| Step timing | `\[T\d+\.\d+\]` | `grep -oP "\[T\d+\.\d+\]"` |
| Measured metrics | `KEY:.*min=.*avg=.*max=` | `grep -E "(JITTER\|LATENCY\|DURATION):"` |
| Suite result | `ALL TESTS \| TEST HALTED` | `grep -E "(ALL TESTS\|TEST HALTED)"` |
| Test count | Count section markers | `grep -c "===.*TEST START ==="` |

## Skill Combinations

| If you need to... | Combine with | Because |
|-------------------|-------------|---------|
| Isolate which subsystem fails | dduartee--incremental-hw-test-layers | Each layer generates its own `=== LAYER N START/PASSED ===` section |
| Debug when channel dies | dduartee--human-in-the-loop-debug | Pre-event logs are evidence of what happened before the channel dropped |
| Show results when channel is gone | dduartee--display-guided-debug | The visual device displays what the log couldn't transmit |
| Automate HIL test runs | A CI pipeline or test runner | The log format is designed for `grep → exit code` automation |
