#!/usr/bin/env python3
"""Serve the project on localhost. Usage: serve.py [port] [--print-only]

Takes the next free port if the one asked for is busy, and prints the address it got.
"""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class Handler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"  # keeps connections open: opening one per file made the page take seconds to start
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".json": "application/json"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")  # edits show on reload
        super().end_headers()

    def log_message(self, form, *args):
        if len(args) > 1 and str(args[1]).startswith(("4", "5")):
            super().log_message(form, *args)


class Server(ThreadingHTTPServer):
    allow_reuse_address = False
    daemon_threads = True

    def handle_error(self, request, client_address):
        if not isinstance(sys.exception(), ConnectionError):  # a browser hanging up is not news
            super().handle_error(request, client_address)


def open_server(port=8137, handler=Handler, tries=40):
    for p in range(port, port + tries):
        try:
            return Server(("127.0.0.1", p), partial(handler, directory=str(ROOT)))
        except OSError:
            continue
    raise SystemExit(f"No free port between {port} and {port + tries}")


if __name__ == "__main__":
    server = open_server(int(sys.argv[1]) if len(sys.argv) > 1 else 8137)
    print(f"http://localhost:{server.server_address[1]}/", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
