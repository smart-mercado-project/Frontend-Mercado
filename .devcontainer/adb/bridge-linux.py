#!/usr/bin/env python3
"""Expose the host's loopback ADB server only on Docker's bridge address."""

import json
import os
import socket
import socketserver
import subprocess
import threading


def output(*command: str) -> str:
    return subprocess.check_output(command, text=True).strip()


def forward(source: socket.socket, target: socket.socket) -> None:
    try:
        while data := source.recv(65536):
            target.sendall(data)
    except OSError:
        pass
    finally:
        try:
            target.shutdown(socket.SHUT_WR)
        except OSError:
            pass


class AdbBridge(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


class Handler(socketserver.BaseRequestHandler):
    def handle(self) -> None:
        with socket.create_connection(("127.0.0.1", 5037)) as upstream:
            upload = threading.Thread(
                target=forward, args=(self.request, upstream), daemon=True
            )
            upload.start()
            forward(upstream, self.request)
            upload.join(timeout=1)


def main() -> None:
    bridge = json.loads(output("docker", "network", "inspect", "bridge"))[0]
    gateway = bridge["IPAM"]["Config"][0]["Gateway"]

    host_env = os.environ.copy()
    host_env.pop("ADB_SERVER_SOCKET", None)
    subprocess.run(["adb", "start-server"], env=host_env, check=True)

    print(f"ADB bridge: {gateway}:5038 → 127.0.0.1:5037; press Ctrl+C to stop.", flush=True)
    with AdbBridge((gateway, 5038), Handler) as server:
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
