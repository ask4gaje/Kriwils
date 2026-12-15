"""PDF ke teks. Hanya dipanggil IL lewat jaringan internal compose, tanpa port publik."""
import io
import json
import sys
import time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer

from markitdown import MarkItDown, StreamInfo
from markitdown.converters import PdfConverter

MAX = 5 * 1024 * 1024
# Hanya konverter PDF. Bawaannya, PDF rusak jatuh ke konverter teks biasa dan menjadi "materi" sampah.
md = MarkItDown(enable_builtins=False)
md.register_converter(PdfConverter())


def emit_log(status, start, request_id, bytes_in, bytes_out=0, error_type=None):
    level = "INFO"
    if status >= 500:
        level = "ERROR"
    elif status >= 400:
        level = "WARN"
    entry = {
        "time": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ"),
        "level": level,
        "msg": "convert",
        "service": "kriwils-converter",
        "request_id": request_id,
        "status": status,
        "duration_ms": int((time.monotonic() - start) * 1000),
        "bytes_in": bytes_in,
        "bytes_out": bytes_out,
    }
    if error_type:
        entry["error_type"] = error_type
    print(json.dumps(entry, separators=(",", ":")), file=sys.stdout, flush=True)


class Handler(BaseHTTPRequestHandler):
    timeout = 30  # klien macet tidak boleh menahan server satu utas ini

    def do_POST(self):
        start = time.monotonic()
        request_id = self.headers.get("X-Request-ID", "")
        n = int(self.headers.get("Content-Length") or 0)
        if not 0 < n <= MAX:
            emit_log(413, start, request_id, n)
            return self.send_error(413)
        try:
            # Hanya convert_stream: convert() bisa membuka berkas lokal dan URL.
            pdf = io.BytesIO(self.rfile.read(n))
            text = md.convert_stream(pdf, stream_info=StreamInfo(extension=".pdf")).markdown
        except Exception as exc:
            emit_log(422, start, request_id, n, error_type=type(exc).__name__)
            return self.send_error(422)
        body = text.encode("utf-8", "replace")
        self.send_response(200)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
        emit_log(200, start, request_id, n, bytes_out=len(body))

    def log_message(self, *args):  # isi dokumen tidak dicatat
        pass


# shortcut: satu permintaan sekaligus, cukup untuk demo. Ganti ke server berutas bila antreannya terasa.
HTTPServer(("0.0.0.0", 8090), Handler).serve_forever()
