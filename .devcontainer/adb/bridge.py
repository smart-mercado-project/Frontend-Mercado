#!/usr/bin/env python3
"""Expose the host's ADB server to this machine's containers, never to the network.

Whoever reaches an ADB server controls the phones attached to it: a shell,
installing apps, reading files. The host keeps its server on loopback
(127.0.0.1:5037), and this bridge opens one more port, 5038, only where
containers can reach it:

- Linux (Docker Engine, also inside WSL2): the docker0 gateway address, and it
  closes connections that do not come from a Docker network.
- Windows and macOS (Docker Desktop): 127.0.0.1, which Docker Desktop forwards
  to as host.docker.internal.

The Dev Container points adb at it with ADB_SERVER_SOCKET. It never listens on
every interface. See docs/development/android.md.
"""

import argparse
import ipaddress
import json
import os
import platform
import shutil
import socket
import socketserver
import subprocess
import sys
import threading
import time

ADB_PORT = 5037
BRIDGE_PORT = 5038
SUBNET_CACHE_SECONDS = 10


def run(*command: str) -> str:
    return subprocess.check_output(command, text=True).strip()


def docker_networks() -> list[dict]:
    ids = run("docker", "network", "ls", "-q").split()
    return json.loads(run("docker", "network", "inspect", *ids)) if ids else []


def docker0_gateway() -> str:
    bridge = json.loads(run("docker", "network", "inspect", "bridge"))[0]
    return bridge["IPAM"]["Config"][0]["Gateway"]


class SubnetAllowList:
    """Docker network subnets, refreshed so networks created later still count."""

    def __init__(self) -> None:
        self._subnets: list[ipaddress.IPv4Network | ipaddress.IPv6Network] = []
        self._loaded_at = 0.0
        self._lock = threading.Lock()

    def allows(self, address: str) -> bool:
        peer = ipaddress.ip_address(address)
        with self._lock:
            if time.monotonic() - self._loaded_at > SUBNET_CACHE_SECONDS:
                self._subnets = [
                    ipaddress.ip_network(config["Subnet"])
                    for network in docker_networks()
                    for config in (network.get("IPAM", {}).get("Config") or [])
                    if config.get("Subnet")
                ]
                self._loaded_at = time.monotonic()
            return any(peer in subnet for subnet in self._subnets)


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


class Bridge(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True
    allow_list: SubnetAllowList | None = None


class Handler(socketserver.BaseRequestHandler):
    def handle(self) -> None:
        peer = self.client_address[0]
        allow_list = self.server.allow_list
        if allow_list is not None and not allow_list.allows(peer):
            print(f"Refused {peer}: not a Docker network.", flush=True)
            return

        with socket.create_connection(("127.0.0.1", ADB_PORT)) as upstream:
            upload = threading.Thread(
                target=forward, args=(self.request, upstream), daemon=True
            )
            upload.start()
            forward(upstream, self.request)
            upload.join(timeout=1)


def listen_address(system: str, requested: str | None) -> str:
    if requested:
        if ipaddress.ip_address(requested).is_unspecified:
            sys.exit("Refusing to listen on every interface: that exposes the phone to the network.")
        return requested
    if system == "Linux":
        return docker0_gateway()
    return "127.0.0.1"


def start_host_server() -> str:
    adb = shutil.which("adb")
    if not adb:
        sys.exit("adb is not on PATH. Install Android SDK Platform-Tools on this machine.")

    # The host server must stay on loopback and must not follow a socket meant
    # for the container.
    env = os.environ.copy()
    env.pop("ADB_SERVER_SOCKET", None)
    subprocess.run([adb, "start-server"], env=env, check=True)
    return run(adb, "version").splitlines()[0]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--bind", help="Address to listen on (default: chosen per system).")
    args = parser.parse_args()

    system = platform.system()
    address = listen_address(system, args.bind)
    version = start_host_server()

    try:
        server = Bridge((address, BRIDGE_PORT), Handler)
    except OSError as error:
        sys.exit(f"Cannot listen on {address}:{BRIDGE_PORT} ({error}). Is another bridge running?")

    # On loopback only local processes can connect, Docker Desktop's forwarder
    # among them; on the docker0 address, check that the peer is a container.
    if not ipaddress.ip_address(address).is_loopback:
        server.allow_list = SubnetAllowList()

    with server:
        print(f"{version}", flush=True)
        print(
            f"ADB bridge: {address}:{BRIDGE_PORT} -> 127.0.0.1:{ADB_PORT}; press Ctrl+C to stop.",
            flush=True,
        )
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
