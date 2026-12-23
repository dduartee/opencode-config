#!/usr/bin/env python3
"""Modo B — cliente wire protocol da skill subagent-context-negotiation.

Harness de loop: lê comandos do peer, acumula pacotes entre BEGIN_*/END_*,
despacha para o agente e só encerra ao receber END_CONVERSATION (ou BYE).

Confiabilidade: journal durável + ACK + retransmissão (recuperação de
mensagens perdidas — o "modo manual automatizado").

- Toda mensagem tem um `MSGID` (envelope). O receptor responde `ACK <msgid>`;
  o remetente marca a mensagem como confirmada.
- Tudo é anexado a um journal JSONL por peer (`--journal-dir/transcript-<role>.jsonl`),
  append-only — a fonte de verdade é o disco, o relay é só transporte.
- No boot com `--recover`, o harness relê o journal e REENVIA os SENTs sem
  ACK (retransmissão). O receptor que já processou aquele `MSGID` responde
  ACK sem reprocessar (idempotência).

Uso como daemon de um lado:
    wire_protocol.py --role integrator --port 9901 --handler <arquivo.py> \
        --journal-dir ./wire-log [--recover]

O handler é um script Python que define `on_packet(begin, body, role)` e
responde devolvendo uma tupla `(BEGIN_*, body_lines)`, ou as strings
`"BYE"`/`"END_CONVERSATION"`. O harness reutiliza um relay TCP (SEND/RECV por
fila) — netcat é opcional.

Autoteste (requer relay em --port):
    wire_protocol.py --self-test [--port 9901]
"""

import argparse
import json
import os
import socket
import sys
import time

CONTROL = {"HELLO", "PING", "PONG", "ACK", "NAK", "WAIT", "BYE", "END_CONVERSATION"}
BEGIN_MAP = {
    "BEGIN_QUESTIONS": "END_QUESTIONS",
    "BEGIN_ANSWERS": "END_ANSWERS",
    "BEGIN_CLARIFICATION": "END_CLARIFICATION",
    "BEGIN_CONTEXT": "END_CONTEXT",
}
MSGID_PREFIX = "MSGID:"


def connect(host: str, port: int) -> socket.socket:
    s = socket.socket()
    s.settimeout(120)
    s.connect((host, port))
    return s


def _read_line(sock: socket.socket) -> str:
    buf = b""
    while not buf.endswith(b"\n"):
        chunk = sock.recv(1)
        if not chunk:
            raise EOFError("peer fechou a conexão")
        buf += chunk
    return buf.decode().strip()


def recv_message(sock: socket.socket):
    """Retorna ('packet', begin, body_lines, msgid) ou ('control', cmd, None, None)."""
    first = _read_line(sock)
    if first in CONTROL or first.startswith("ACK "):
        return ("control", first, None, None)
    end = BEGIN_MAP.get(first)
    if end is None:
        raise ValueError(f"comando desconhecido: {first!r}")
    body: list[str] = []
    msgid = None
    while True:
        line = _read_line(sock)
        if line.startswith(MSGID_PREFIX):
            msgid = int(line.split(":", 1)[1].strip())
            continue
        if line == end:
            return ("packet", first, body, msgid)
        body.append(line)


def send_message(sock: socket.socket, kind: str, begin: str | None = None, body: list[str] | None = None, msgid: int | None = None):
    if kind == "control":
        sock.sendall((begin + "\n").encode())
        return
    lines = [begin or "", *(body or [])]
    if msgid is not None:
        lines.append(f"{MSGID_PREFIX} {msgid}")
    lines.append(BEGIN_MAP.get(begin or "", ""))
    sock.sendall(("\n".join(lines) + "\n").encode())


# ---- Relay client (SEND/RECV por fila) ----

def send_via_relay(target: str, payload: str, port: int):
    s = connect("127.0.0.1", port)
    data = payload.encode()
    s.sendall(f"SEND {target}\n{len(data)}\n".encode() + data)
    s.recv(100)
    s.close()


def recv_via_relay(source: str, port: int) -> str:
    s = connect("127.0.0.1", port)
    s.sendall(f"RECV {source}\n".encode())
    header = b""
    while b"\n" not in header:
        header += s.recv(1)
    length = int(header.split(b"\n")[0])
    data = b""
    while len(data) < length:
        chunk = s.recv(length - len(data))
        if not chunk:
            break
        data += chunk
    s.close()
    return data.decode()


# ---- Journal durável ----

class Journal:
    """Append-only log por peer. Fonte de verdade; o relay é só transporte."""

    def __init__(self, path: str):
        self.path = path
        self.entries: list[dict] = []
        self._next_send = 1
        self._received: set[int] = set()   # MSGIDs já processados (idempotência)
        self._acked: set[int] = set()      # MSGIDs enviados e confirmados
        self._load()

    def _load(self):
        if not os.path.exists(self.path):
            return
        with open(self.path) as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    e = json.loads(line)
                except json.JSONDecodeError:
                    continue
                self.entries.append(e)
                kind = e.get("kind")
                mid = e.get("msgid")
                if kind == "SENT":
                    self._next_send = max(self._next_send, mid + 1)
                elif kind == "RECV":
                    self._received.add(mid)
                elif kind == "ACK_RECV":
                    self._acked.add(mid)

    def _append(self, e: dict):
        self.entries.append(e)
        with open(self.path, "a") as f:
            f.write(json.dumps(e) + "\n")

    def next_send_id(self) -> int:
        return self._next_send

    def log_sent(self, begin: str, body: list[str], msgid: int):
        self._append({"kind": "SENT", "msgid": msgid, "begin": begin, "body": body, "ts": time.time()})

    def log_recv(self, begin: str, body: list[str], msgid: int):
        self._append({"kind": "RECV", "msgid": msgid, "begin": begin, "body": body, "ts": time.time()})
        self._received.add(msgid)

    def log_ack_sent(self, msgid: int):
        self._append({"kind": "ACK_SENT", "msgid": msgid, "ts": time.time()})

    def log_ack_recv(self, msgid: int):
        self._append({"kind": "ACK_RECV", "msgid": msgid, "ts": time.time()})
        self._acked.add(msgid)

    def is_duplicate(self, msgid: int) -> bool:
        return msgid in self._received

    def is_unacked(self, msgid: int) -> bool:
        return msgid not in self._acked

    def unacked_sents(self) -> list[dict]:
        return [e for e in self.entries if e.get("kind") == "SENT" and e["msgid"] not in self._acked]


# ---- Loop principal ----

def run_loop(role: str, port: int, handler, relay_queues: tuple[str, str], journal: Journal, recover: bool = False):
    """Loop: espera pacote → ACK → on_packet → até END_CONVERSATION/BYE.

    relay_queues = (in_q, out_q). Conecta no relay por mensagem.
    """
    in_q, out_q = relay_queues

    def send_packet(begin: str, body: list[str]) -> int:
        mid = journal.next_send_id()
        journal.log_sent(begin, body, mid)
        lines = [begin, *body, f"{MSGID_PREFIX} {mid}", BEGIN_MAP[begin]]
        send_via_relay(out_q, "\n".join(lines) + "\n", port)
        return mid

    def send_ack(msgid: int):
        send_via_relay(out_q, f"ACK {msgid}\n", port)
        journal.log_ack_sent(msgid)

    def retransmit():
        for e in journal.unacked_sents():
            mid = e["msgid"]
            lines = [e["begin"], *e["body"], f"{MSGID_PREFIX} {mid}", BEGIN_MAP[e["begin"]]]
            print(f"[{role}] retransmitindo MSGID {mid}", flush=True)
            send_via_relay(out_q, "\n".join(lines) + "\n", port)

    if recover:
        retransmit()

    while True:
        try:
            raw = recv_via_relay(in_q, port)
        except socket.timeout:
            print(f"[{role}] peer não respondeu (timeout) — encerrando", flush=True)
            return "TIMEOUT"

        first, *rest = raw.splitlines()
        # envia o ACK ANTES de processar: receptor confirmou recebimento
        if first.startswith("ACK "):
            mid = int(first.split()[1])
            journal.log_ack_recv(mid)
            continue

        if first in CONTROL or first.startswith("HELLO"):
            if first in ("END_CONVERSATION", "BYE"):
                print(f"[{role}] recebido {first} — encerrando", flush=True)
                return first
            continue  # HELLO/PING/WAIT/NAK: só acuse

        if not first.startswith("BEGIN_"):
            print(f"[{role}] mensagem desconhecida: {first!r}", flush=True)
            continue

        end = BEGIN_MAP[first]
        body = list(rest)
        if body and body[-1] == end:
            body = body[:-1]
        msgid = None
        if body and body[-1].startswith(MSGID_PREFIX):
            msgid = int(body.pop().split(":", 1)[1].strip())

        if msgid is None:
            print(f"[{role}] pacote sem MSGID — ignorado", flush=True)
            continue

        if journal.is_duplicate(msgid):
            # já processado: ACK idempotente, sem reprocessar
            print(f"[{role}] MSGID {msgid} duplicado — ACK sem reprocessar", flush=True)
            send_ack(msgid)
            continue

        journal.log_recv(first, body, msgid)
        send_ack(msgid)

        reply = handler(first, body, role)
        if reply is None:
            continue
        if reply == "BYE":
            send_via_relay(out_q, "BYE\n", port)
            return "BYE"
        if reply == "END_CONVERSATION":
            send_via_relay(out_q, "END_CONVERSATION\n", port)
            return "END_CONVERSATION"
        begin_r, body_r = reply
        send_packet(begin_r, body_r)


# ---- Autoteste ----

def _handler_scripted(role: str):
    step = {"n": 0, "calls": 0}

    def on_packet(begin, body, _role):
        step["calls"] += 1
        step["n"] += 1
        n = step["n"]
        if begin == "BEGIN_QUESTIONS":
            return ("BEGIN_ANSWERS", [f"ANSWER {n}", f"SOURCE: test-{n}.ts:1"])
        if begin == "BEGIN_CONTEXT":
            return None
        return None

    return on_packet, step


def _self_test(port: int, journal_dir: str):
    import threading

    print(f"autoteste: requer um relay TCP em 127.0.0.1:{port} (veja relay.py)…", flush=True)
    os.makedirs(journal_dir, exist_ok=True)

    results: dict[str, object] = {}
    spec_state = {"calls": 0}

    def handler_int(begin, body, role):
        if begin == "BEGIN_ANSWERS":
            return "END_CONVERSATION"
        return None

    def run_integrator():
        j = Journal(os.path.join(journal_dir, "transcript-int.jsonl"))
        queues = ("spec_to_int", "int_to_spec")
        send_via_relay(queues[1], "HELLO v1\n", port)
        send_via_relay(queues[1], "BEGIN_QUESTIONS\nQ1\nMSGID: 1\nEND_QUESTIONS\n", port)
        try:
            res = run_loop("int", port, handler_int, queues, j)
        except Exception as exc:  # noqa: BLE001
            res = f"ERRO: {exc}"
        results["int"] = res

    def run_specialist():
        j = Journal(os.path.join(journal_dir, "transcript-spec.jsonl"))
        queues = ("int_to_spec", "spec_to_int")
        h, state = _handler_scripted("spec")
        try:
            res = run_loop("spec", port, h, queues, j)
        except Exception as exc:  # noqa: BLE001
            res = f"ERRO: {exc}"
        results["spec"] = res
        spec_state["calls"] = state["calls"]

    t1 = threading.Thread(target=run_integrator)
    t2 = threading.Thread(target=run_specialist)
    t1.start(); t2.start()
    t1.join(timeout=60)
    t2.join(timeout=60)

    print("resultados:", results, flush=True)
    ok = results.get("spec") in ("END_CONVERSATION", "BYE") and "ERRO" not in str(results.get("int", ""))
    print("AUTOTESTE", "OK" if ok else "FALHOU", flush=True)
    return 0 if ok else 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--role", choices=["integrator", "specialist"])
    ap.add_argument("--port", type=int, default=9901)
    ap.add_argument("--handler", help="caminho do .py com on_packet(begin, body, role)")
    ap.add_argument("--journal-dir", default=".", help="dir do journal persistente (transcript-<role>.jsonl)")
    ap.add_argument("--recover", action="store_true", help="retransmite SENTs sem ACK do journal antes do loop")
    ap.add_argument("--self-test", action="store_true")
    ap.add_argument("--self-test-dir", default="/tmp/wire-selftest", help="dir do journal no autoteste")
    args = ap.parse_args()

    if args.self_test:
        return _self_test(args.port, args.self_test_dir)

    if not args.role or not args.handler:
        print("use --role e --handler, ou --self-test", file=sys.stderr)
        return 2

    import importlib.util

    spec = importlib.util.spec_from_file_location("handler", args.handler)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)

    os.makedirs(args.journal_dir, exist_ok=True)
    jpath = os.path.join(args.journal_dir, f"transcript-{args.role}.jsonl")
    journal = Journal(jpath)
    if args.role == "integrator":
        queues = ("spec_to_int", "int_to_spec")
    else:
        queues = ("int_to_spec", "spec_to_int")
    run_loop(args.role, args.port, mod.on_packet, queues, journal, recover=args.recover)
    return 0


if __name__ == "__main__":
    sys.exit(main())
