#!/usr/bin/env python3
"""Relay TCP do wire protocol da skill subagent-context-negotiation (Modo B).

Dois peers daemon trocam pacotes através deste relay, que mantém duas filas
por mensagem (SEND <target> <len> / RECV <source>). Cada lado conecta por
mensagem; o relay não mantém conexão persistente.

Filas: `int_to_spec` (integrador → especialista) e `spec_to_int`
(especialista → integrador).

Uso:
    python3 relay.py                        # escuta em 127.0.0.1:9901
    python3 relay.py --port 9902            # outra porta
    python3 relay.py --pidfile /tmp/relay.pid   # grava PID p/ encerrar depois

Encerrar com SIGTERM (gracioso, remove o pidfile):
    python3 relay.py --pidfile /tmp/relay.pid --stop
"""

import argparse
import os
import signal
import socket
import sys
import threading
import time


STOP = threading.Event()


def _on_signal(signum, _frame):
    print(f"recebido {signal.Signals(signum).name} — encerrando", flush=True)
    STOP.set()


def _write_pidfile(path: str):
    with open(path, "w") as f:
        f.write(str(os.getpid()))


def _remove_pidfile(path: str):
    try:
        if os.path.exists(path):
            os.remove(path)
    except OSError:
        pass


def _stop(pidfile: str) -> int:
    try:
        with open(pidfile) as f:
            pid = int(f.read().strip())
    except (OSError, ValueError) as exc:
        print(f"não consegui ler pidfile {pidfile}: {exc}", file=sys.stderr)
        return 1
    try:
        os.kill(pid, signal.SIGTERM)
        print(f"SIGTERM enviado ao relay PID {pid}")
        return 0
    except OSError as exc:
        print(f"não consegui encerrar PID {pid}: {exc}", file=sys.stderr)
        return 1


def serve(port: int, pidfile: str | None = None):
    if pidfile:
        _write_pidfile(pidfile)
    signal.signal(signal.SIGTERM, _on_signal)
    signal.signal(signal.SIGINT, _on_signal)

    msgs = {"int_to_spec": [], "spec_to_int": []}
    cond = threading.Condition()

    def handle(conn: socket.socket):
        try:
            f = conn.makefile("rb")
            cmd = f.readline().strip().decode()
            if cmd.startswith("SEND"):
                _, target = cmd.split()
                length = int(f.readline().strip())
                payload = f.read(length)
                with cond:
                    msgs[target].append(payload)
                    cond.notify_all()
                conn.sendall(b"OK\n")
            elif cmd.startswith("RECV"):
                _, source = cmd.split()
                payload = None
                with cond:
                    while not msgs[source] and not STOP.is_set():
                        cond.wait(timeout=1.0)
                    if msgs[source]:
                        payload = msgs[source].pop(0)
                if payload is None:
                    conn.sendall(b"SHUTDOWN\n")
                else:
                    conn.sendall(str(len(payload)).encode() + b"\n" + payload)
        except Exception:
            pass
        finally:
            conn.close()

    s = socket.socket()
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    s.bind(("127.0.0.1", port))
    s.listen(10)
    print("relay on", port, flush=True)
    try:
        while not STOP.is_set():
            s.settimeout(0.5)
            try:
                conn, _ = s.accept()
            except socket.timeout:
                continue
            threading.Thread(target=handle, args=(conn,), daemon=True).start()
    finally:
        s.close()
        _remove_pidfile(pidfile)
        print("relay encerrado", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=9901)
    ap.add_argument("--pidfile", help="arquivo p/ gravar o PID do relay")
    ap.add_argument("--stop", action="store_true", help="encerra o relay pelo pidfile")
    args = ap.parse_args()

    if args.stop:
        if not args.pidfile:
            print("--stop requer --pidfile", file=sys.stderr)
            sys.exit(2)
        sys.exit(_stop(args.pidfile))

    serve(args.port, args.pidfile)
