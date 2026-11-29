"""PDF ke teks. Hanya dipanggil IL lewat jaringan internal compose, tanpa port publik."""
import io
from http.server import BaseHTTPRequestHandler, HTTPServer

from markitdown import MarkItDown, StreamInfo
from markitdown.converters import PdfConverter

MAX = 5 * 1024 * 1024
# Hanya konverter PDF. Bawaannya, PDF rusak jatuh ke konverter teks biasa dan menjadi "materi" sampah.
md = MarkItDown(enable_builtins=False)
md.register_converter(PdfConverter())


class Handler(BaseHTTPRequestHandler):
    timeout = 30  # klien macet tidak boleh menahan server satu utas ini

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        if not 0 < n <= MAX:
            return self.send_error(413)
        try:
            # Hanya convert_stream: convert() bisa membuka berkas lokal dan URL.
            pdf = io.BytesIO(self.rfile.read(n))
            text = md.convert_stream(pdf, stream_info=StreamInfo(extension=".pdf")).markdown
        except Exception:
            return self.send_error(422)
        body = text.encode("utf-8", "replace")
        self.send_response(200)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):  # isi dokumen tidak dicatat
        pass


# shortcut: satu permintaan sekaligus, cukup untuk demo. Ganti ke server berutas bila antreannya terasa.
HTTPServer(("0.0.0.0", 8090), Handler).serve_forever()
