"""Local viewer for the bundled planet gallery. Requires Python 3.8+."""
import contextlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import socket
import sys
import webbrowser

HOST = "127.0.0.1"
PAGE = Path(__file__).resolve().with_name("Planet-Gallery.html")

class Preview(BaseHTTPRequestHandler):
    def do_GET(self):
        self.serve(True)

    def do_HEAD(self):
        self.serve(False)

    def serve(self, body):
        if self.path.partition("?")[0] not in ("/", "/index.html", "/Planet-Gallery.html"):
            self.send_error(404)
            return
        with PAGE.open("rb") as file:
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(PAGE.stat().st_size))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            if body:
                with contextlib.suppress(ConnectionError):
                    shutil.copyfileobj(file, self.wfile)

    def log_message(self, *args):
        pass

class Server(ThreadingHTTPServer):
    allow_reuse_address = False
    def server_bind(self):
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()

def start():
    for port in [8737, 8738, 8739, 0]:
        try:
            return Server((HOST,port), Preview)
        except OSError:
            if not port:
                raise

def main():
    if not PAGE.is_file():
        sys.exit("Please extract all files to the same folder first.")
    with start() as server:
        url = "http://%s:%d/" % server.server_address
        print("Eight Planets Together  |  " + url, flush=True)
        print("Keep this window open. Press Ctrl+C to stop.")
        try:
            with contextlib.suppress(OSError, webbrowser.Error):
                webbrowser.open(url)
            server.serve_forever()
        except KeyboardInterrupt:
            pass

if __name__ == "__main__":
    main()
