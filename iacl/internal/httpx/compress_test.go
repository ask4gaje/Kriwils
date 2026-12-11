package httpx

import (
	"bytes"
	"compress/gzip"
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func serveCompress(h http.Handler, accept string) *httptest.ResponseRecorder {
	req := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/", nil)
	if accept != "" {
		req.Header.Set("Accept-Encoding", accept)
	}
	rec := httptest.NewRecorder()
	Compress(h).ServeHTTP(rec, req)
	return rec
}

func writeBody(n int) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = io.WriteString(w, strings.Repeat("a", n))
	})
}

func TestCompressBadanKecilTetapPolos(t *testing.T) {
	rec := serveCompress(writeBody(500), "gzip")
	if rec.Header().Get("Content-Encoding") != "" {
		t.Fatalf("badan 500 byte tidak boleh di-gzip, Content-Encoding %q", rec.Header().Get("Content-Encoding"))
	}
	if rec.Body.String() != strings.Repeat("a", 500) {
		t.Fatalf("badan kecil harus sama dengan aslinya")
	}
}

func TestCompressBadanBesarDigzipDanBisaDibaca(t *testing.T) {
	h := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Length", "3072")
		_, _ = io.WriteString(w, strings.Repeat("b", 3072))
	})
	rec := serveCompress(h, "gzip, deflate")
	if rec.Header().Get("Content-Encoding") != "gzip" {
		t.Fatalf("badan 3 KiB harus gzip, dapat %q", rec.Header().Get("Content-Encoding"))
	}
	if rec.Header().Get("Content-Length") != "" {
		t.Fatalf("Content-Length harus dibuang saat dikompresi")
	}
	if !strings.Contains(rec.Header().Get("Vary"), "Accept-Encoding") {
		t.Fatalf("Vary: Accept-Encoding harus ada, dapat %q", rec.Header().Get("Vary"))
	}
	zr, err := gzip.NewReader(bytes.NewReader(rec.Body.Bytes()))
	if err != nil {
		t.Fatal(err)
	}
	got, err := io.ReadAll(zr)
	if err != nil || string(got) != strings.Repeat("b", 3072) {
		t.Fatalf("hasil dekompresi tidak sama dengan aslinya: %v", err)
	}
}

func TestCompressTidakMenggzipUlangResponsBerEncoding(t *testing.T) {
	var gzipped bytes.Buffer
	zw := gzip.NewWriter(&gzipped)
	_, _ = zw.Write([]byte(strings.Repeat("c", 3000)))
	_ = zw.Close()
	h := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Encoding", "gzip")
		_, _ = w.Write(gzipped.Bytes())
	})
	rec := serveCompress(h, "gzip")
	if !bytes.Equal(rec.Body.Bytes(), gzipped.Bytes()) {
		t.Fatalf("respons yang sudah ber-Content-Encoding harus lewat apa adanya")
	}
}

func TestCompressTanpaAcceptEncoding(t *testing.T) {
	rec := serveCompress(writeBody(3000), "")
	if rec.Header().Get("Content-Encoding") != "" || rec.Body.Len() != 3000 {
		t.Fatalf("klien tanpa gzip harus menerima badan polos")
	}
}

func TestCompressMelewatiStatus204Dan304(t *testing.T) {
	for _, status := range []int{http.StatusNoContent, http.StatusNotModified} {
		h := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
			w.WriteHeader(status)
		})
		rec := serveCompress(h, "gzip")
		if rec.Code != status || rec.Header().Get("Content-Encoding") != "" || rec.Body.Len() != 0 {
			t.Fatalf("status %d harus dilewatkan tanpa kompresi: kode %d, encoding %q", status, rec.Code, rec.Header().Get("Content-Encoding"))
		}
	}
}
