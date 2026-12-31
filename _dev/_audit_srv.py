# -*- coding: utf-8 -*-
import http.server, os
ROOT = r"C:/Users/syy/Documents/Qoder/2026-12-16/hongxzs_src"
CKPT = os.path.join(ROOT, "_dev", "_ckpt", "index_aac554b.html")
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)
    def do_GET(self):
        p = self.path.split("?")[0]
        test = os.path.join(ROOT, "_dev", "_ckpt", "test_index.html")
        if p in ("/", "/index.html"):
            self.path = "/_dev/_ckpt/test_index.html" if os.path.exists(test) else "/_dev/_ckpt/index_aac554b.html"
        elif p == "/baseline.html":
            self.path = "/_dev/_ckpt/index_aac554b.html"
        return super().do_GET()
    def log_message(self, *a):
        pass
http.server.ThreadingHTTPServer(("127.0.0.1", 8791), H).serve_forever()
