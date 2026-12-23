---
name: dduartee--subagent-context-negotiation
description: Use when two agents must exchange knowledge and one needs the other's context to decide, plan, or integrate — and the conversation must converge instead of drifting into a vague chat. Use when a specialist knows something an integrator needs, when a task depends on another agent's undocumented knowledge, when assumptions might differ between agents, or when a back-and-forth between agents has already started without structure.
metadata:
  source: local
---

# Subagent Context Negotiation

## Overview

Inter-agent communication as a **converging negotiation**: exchange small, structured, progressively-refined context packets until the requesting agent has enough to act. Not a free-form chat.

Two roles:
- **Integrator** (drives): needs another agent's context. Conducts the conversation.
- **Specialist** (answers): holds the knowledge/state the integrator needs.

**Core rule: each round must reduce the space of possibilities** — transform context into constraints:

```
Cₙ₊₁ = Cₙ ∪ Aₙ ∪ Kₙ        (known ∪ answers ∪ new constraints)
uncertainty(Cₙ₊₁) < uncertainty(Cₙ)
```

Stop when the integrator has enough — not when everything is said.

## When to Use

Use when one agent's task depends on another's undocumented knowledge (decisions, intent, constraints); to extract context from a specialist without dumping your own; when a multi-agent conversation is drifting; when two agents may be working from different unstated assumptions.

Don't use for: reading code/docs yourself (that's a search subagent); linear research chains (use `chained-research`).

## Protocol

```
Integrator: IDENTIFY + OVERVIEW + OBJECTIVE + DONE + CONTEXT + ASSUMPTIONS + INTENT + QUESTIONS
  ▼
Specialist: IDENTIFY + ANSWERS(SOURCE per-claim) + CONSTRAINTS + UNRESOLVED + QUESTIONS(if needed) + STATUS
  ▼
Integrator: REFINED_CONTEXT (ESTABLISHED/NEW) + NEW QUESTIONS
  ▼  ...repeat until READY_TO_ACT / BLOCKED / DONE...
```

## Packet

Single shape, same both directions. Fill only what matters; the semantic model stays stable.

```
FROM: <agent_id> / <role>
TO:   <agent_id> / <role>
ROUND: <n>

OVERVIEW: <why this conversation exists>            # global purpose
OBJECTIVE: <what the conversation must ultimately   # stable across rounds
           accomplish>
DONE: <already decided/done — not re-explored>

CONTEXT: { ESTABLISHED: <facts from prior rounds>,
           NEW: <facts this round>,
           UNRESOLVED: <remaining uncertainty> }
ASSUMPTIONS: <unverified assumptions to check>

INTENT: <what THIS round must establish>            # per-round goal
QUESTIONS: 1. <one decision/fact each> 2. <...>
ANSWERS:   1. <answer> + SOURCE: <path:line/commit/ADR>   # per-claim SOURCE
CONSTRAINTS: <new constraints discovered this round>
UNRESOLVED:  <open items still blocking the integrator>

STATUS: NEED_CONTEXT | NEED_CLARIFICATION | READY_TO_ACT | BLOCKED | DONE
```

### Role rules

**Integrator (drives):**
- Identify yourself, the OBJECTIVE, and what is DONE first
- Separate DONE (past) from INTENT (current) — never let a past action read as a current intent
- State your ASSUMPTIONS explicitly — the specialist cannot correct what you hide
- Ask only what you can't find yourself; prefer `SOURCE:` pointers over re-explaining
- Each round: fold confirmed facts into `CONTEXT: ESTABLISHED`, then ask only the next narrowest questions
- Converge: transform answers into constraints; never re-ask what was answered

**Specialist (answers):**
- Answer under `ANSWERS:` numbered to match; attach `SOURCE:` to **each** claim (not the packet) — a third agent consumes the handshake without trusting your interpretation
- Prefer `SOURCE:` (path:line/commit/ADR) over re-explaining — points beat prose
- If you lack information, say `NEED_CONTEXT` with the gap
- If the question is ambiguous or premises conflict, say `NEED_CLARIFICATION` with the conflict
- Flag assumptions that break — list them under `CONSTRAINTS:`

### Status values

- `NEED_CONTEXT` — "the question is valid, but I don't have the information to answer it" (state the missing fact)
- `NEED_CLARIFICATION` — "I can't tell what is being asked, or your premises conflict" (state the ambiguity)
- `READY_TO_ACT` — integrator has enough context; will execute
- `BLOCKED` — cannot proceed (missing dependency, external blocker)
- `DONE` — conversation complete

## Convergence Rule

Every round must reduce possibilities. A round that adds no constraint — re-asking, or restating what was answered — is drift. Restructure instead of continuing.

**Loop guard:** if a round yields `UNRESOLVED: none` and no new constraint, stop — further rounds add nothing. Declare `READY_TO_ACT` (enough) or `BLOCKED` (research the gap yourself); never keep asking.

## Transport

The semantic protocol is transport-agnostic. Two modes; choose per situation:

### Mode A — Manual (markdown files)

Human relays packets between repos/sessions. Auditable, resumable, cross-machine.

- `QUESTIONS.md` — integrator's file: presentation + numbered questions (one round per section)
- `ANSWERS.md` — specialist's file: numbered answers + per-claim `SOURCE:` + return questions
- Append new rounds; never rewrite history — each round shows convergence

Both files open with a short presentation: **origin, directory, initial objective, where it wants to arrive, why it's asking** — so the other agent judges the conversation's purpose without reading all rounds.

Use when: no socket available, cross-repo handoff, human review desired, persistence across sessions is the point.

### Mode B — Automatic (netcat wire protocol)

Both harnesses run as daemons; packets flow peer-to-peer without a human relay. A TCP stream has no framing, so **commands** delimit packets and control flow.

**Commands** (one per line; payload between BEGIN/END pairs):

- `HELLO <proto> <agent_id> <role>` — handshake: identity + version (both)
- `PING` / `PONG` — keepalive while idle (both)
- `BEGIN_QUESTIONS` … `END_QUESTIONS` — frame a questions packet (both)
- `BEGIN_ANSWERS` … `END_ANSWERS` — frame an answers packet (both)
- `BEGIN_CLARIFICATION` … `END_CLARIFICATION` — specialist returns questions (spec)
- `BEGIN_CONTEXT` … `END_CONTEXT` — refinement round (integrator)
- `ACK [msg_id]` — received last packet intact (both)
- `NAK <msg_id> <reason>` — received but malformed; resend (both)
- `WAIT <reason>` — still composing; extends timeout, not a packet (both)
- `BYE <reason>` — no more useful info from this side = loop guard (either)
- `END_CONVERSATION` — close the exchange; **integrator only** (owner)

**State machine:**

```
IDLE ──HELLO──► ESTABLISHED ──END_CONVERSATION──► CLOSED
                 │  INT: BEGIN_QUESTIONS…END_QUESTIONS
                 │    └─ SPEC: WAIT (composing)
                 │        → BEGIN_ANSWERS…END_ANSWERS | BEGIN_CLARIFICATION…END_CLARIFICATION | BYE
                 │  INT: BEGIN_CONTEXT…END_CONTEXT (refinement)
                 │  SPEC: BYE → INT: READY_TO_ACT | BLOCKED | END_CONVERSATION
```

**Turn rule:** the side that sent `END_QUESTIONS` **waits** — no packet until it receives a packet, `BYE`, or `END_CONVERSATION`. `WAIT` extends the timeout only. `END_CONVERSATION` is integrator-only: the integrator owns the conversation and decides `sufficient(Cₙ)`.

**Mapping to semantics:** `BYE` ↔ `PROGRESS: NO` (loop guard); `BEGIN_CLARIFICATION` ↔ `NEED_CLARIFICATION`; `WAIT` ↔ async (integrator must not assume a complete answer); `END_CONVERSATION` ↔ `sufficient(Cₙ)`.

**Reference implementation:** [`wire_protocol.py`](./wire_protocol.py) + [`relay.py`](./relay.py) (in this skill's directory) — a Python harness that runs the Mode B loop until `END_CONVERSATION`/`BYE`, no netcat needed. Run it instead of piping raw bytes:

```bash
# 1. start the relay (one process; both sides connect to it)
python3 <skill-dir>/relay.py --port 9901 --pidfile /tmp/relay.pid

# 2. each side runs as a daemon; its handler file defines on_packet(begin, body, role)
python3 <skill-dir>/wire_protocol.py --role integrator --port 9901 --handler my_handler.py --journal-dir ./wire-log
python3 <skill-dir>/wire_protocol.py --role specialist --port 9901 --handler my_handler.py --journal-dir ./wire-log

# self-test of the loop/framing (requires the relay on the given port)
python3 <skill-dir>/wire_protocol.py --self-test --port 9901

# stop the relay cleanly via its pidfile (SIGTERM; removes the pidfile)
python3 <skill-dir>/relay.py --pidfile /tmp/relay.pid --stop
```

**Never stop a daemon with `pkill -f relay.py` or `kill $(pgrep -f relay.py)`** — the `-f` pattern matches the shell's own command line (it contains "relay.py"), so the command kills its own shell and hangs. Always start the relay with `--pidfile` and stop it with `--stop`.

**Reliability (lost-message recovery):** the harness persists every packet to a durable journal (`--journal-dir/transcript-<role>.jsonl`, append-only), so the disk is the source of truth and the relay is just transport:

- Every packet carries an envelope `MSGID: <n>` (per-peer counter).
- The receiver replies `ACK <msgid>` **before** processing; the sender logs the ACK.
- If a peer dies mid-exchange (relay or process), restart it with `--recover`: the harness re-reads its journal and **retransmits SENTs without an ACK**. A receiver that already processed that `MSGID` answers ACK without reprocessing (idempotency via the journal's RECV set).

```
CRASH (peer/relay dies before ACK)
        │
        ▼
restart relay + peer --recover
        │  journal shows SENT msgid=N with no ACK
        ▼
peer retransmits MSGID N
        │  receiver already saw N?  yes → ACK, no reprocess
        │                           no  → process + ACK
        ▼
conversation continues until END_CONVERSATION
```

Verified: a crash test where the integrator sent MSGID 1, died before ACK, restarted with `--recover`, retransmitted it; the specialist (same journal) answered ACK without re-running its handler. `socket.timeout` in `recv_via_relay` surfaces a dead peer as `TIMEOUT` instead of hanging.

The harness reads commands from the relay queues, accumulates packets between `BEGIN_*`/`END_*`, dispatches `on_packet(begin, body, role)`, and exits only on `END_CONVERSATION` or `BYE`. The handler replies via the returned `(BEGIN_*, body_lines)` tuple or the control strings `BYE` / `END_CONVERSATION`. The relay (`relay.py`) holds two queues and forwards per message (`SEND <target> <len>` / `RECV <source>`) — netcat is optional.

Use when: both sides are long-running agents, no human relay, real-time exchange over a socket.

## Common Mistakes

| Excuse | Reality |
|--------|---------|
| "I'll just ask the question" | No identity/objective → specialist can't judge relevance |
| "I'll explain everything I know" | Dumping context ≠ sharing the minimum needed |
| "The specialist will tell me all about X" | Broad request → broad answer → no convergence |
| "I assume X, no need to state it" | Hidden assumptions → both agents reason from different bases |
| "I can re-ask what was answered" | Re-asking = drift; restate the constraint instead |
| "One SOURCE for the whole reply is fine" | Per-claim SOURCE lets a third agent verify without trusting you |
| "Prose is fine, we're both AIs" | Structure is what makes it converge and auditable |
| "Files even when both sides are live" | Manual mode needs a human relay; two daemons use the wire protocol |
| "Wire even when it must survive a session" | The socket dies with the process; persistence needs files |
| "The relay queue is my persistence" | The relay is in-memory and dies; the journal (`--recover`) is what survives |
| "I'll resend, duplicates are harmless" | Duplicates ARE handled — but only via `MSGID` + journal; without them you'd double-process |
