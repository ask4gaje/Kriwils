package pdfquiz

import (
	"bytes"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"unicode/utf8"

	"github.com/ask4gaje/kriwils-il/internal/httpx"
)

func TestFromPDF(t *testing.T) {
	var text string
	var converted int
	var sent map[string]any
	conv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		converted++
		_, _ = io.WriteString(w, text)
	}))
	defer conv.Close()
	core := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer baik" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		if r.URL.Path == "/api/v1/me" {
			return
		}
		sent = nil
		_ = json.NewDecoder(r.Body).Decode(&sent)
		w.WriteHeader(http.StatusAccepted)
		_, _ = io.WriteString(w, `{"id":"qz_1"}`)
	}))
	defer core.Close()

	long := strings.Repeat("é", 120)
	cases := []struct {
		name, auth, file, text, want string
		status, converts             int
	}{
		{"tanpa token", "", "%PDF-1", long, "unauthorized", 401, 0},
		{"token salah", "Bearer buruk", "%PDF-1", long, "", 401, 0},
		{"bukan pdf", "Bearer baik", "halo", long, "pdf_unreadable", 422, 0},
		{"terlalu besar", "Bearer baik", "%PDF-" + strings.Repeat("a", maxPDF), long, "payload_too_large", 413, 0},
		{"pindaian", "Bearer baik", "%PDF-1", "  \n ", "pdf_unreadable", 422, 1},
		{"berhasil utuh", "Bearer baik", "%PDF-1", strings.Repeat("é", 60), `"truncated":false`, 202, 1},
		{"dipotong", "Bearer baik", "%PDF-1", long, `"truncated":true`, 202, 1},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			text, converted = c.text, 0
			rec := httptest.NewRecorder()
			New(core.URL, conv.URL, 100).ServeHTTP(rec, upload(t, c.auth, c.file))
			if rec.Code != c.status || converted != c.converts || !strings.Contains(rec.Body.String(), c.want) {
				t.Fatalf("status %d, konversi %d, badan %s", rec.Code, converted, rec.Body)
			}
			if c.name == "dipotong" {
				m, _ := sent["material"].(string)
				if utf8.RuneCountInString(m) != 100 || sent["title"] != "Judul" || sent["question_count"] != float64(5) {
					t.Fatalf("payload core salah: %v", sent)
				}
			}
		})
	}
	t.Run("konverter mati", func(t *testing.T) {
		rec := httptest.NewRecorder()
		New(core.URL, "http://127.0.0.1:1", 100).ServeHTTP(rec, upload(t, "Bearer baik", "%PDF-1"))
		if rec.Code != http.StatusServiceUnavailable {
			t.Fatalf("status %d", rec.Code)
		}
	})
}

func upload(t *testing.T, auth, file string) *http.Request {
	t.Helper()
	var b bytes.Buffer
	mw := multipart.NewWriter(&b)
	f, err := mw.CreateFormFile("file", "a.pdf")
	if err != nil {
		t.Fatal(err)
	}
	_, _ = io.WriteString(f, file)
	for k, v := range map[string]string{"title": "Judul", "question_count": "5", "difficulty": "easy", "visibility": "private"} {
		_ = mw.WriteField(k, v)
	}
	_ = mw.Close()
	r := httptest.NewRequestWithContext(t.Context(), http.MethodPost, "/api/v1/quizzes/from-pdf", &b)
	r.Header.Set("Content-Type", mw.FormDataContentType())
	if auth != "" {
		r.Header.Set("Authorization", auth)
	}
	return r
}

func TestFromPDFMenandatanganiKunciKlienKeCore(t *testing.T) {
	var key, sig string
	core := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		key, sig = r.Header.Get("X-Client-Key"), r.Header.Get("X-Client-Key-Sig")
		w.WriteHeader(http.StatusAccepted)
		_, _ = io.WriteString(w, `{"id":"qz_1"}`)
	}))
	defer core.Close()
	conv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = io.WriteString(w, strings.Repeat("é", 120))
	}))
	defer conv.Close()

	secret := make([]byte, 32)
	h := New(core.URL, conv.URL, 100)
	h.SetCoreSigner(httpx.CoreSigner{Secret: secret})
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, upload(t, "Bearer baik", "%PDF-1"))
	if rec.Code != http.StatusAccepted {
		t.Fatalf("status %d, badan %s", rec.Code, rec.Body)
	}
	if key != "192.0.2.1" || sig != httpx.SignClientKey(secret, "192.0.2.1") {
		t.Fatalf("kunci klien atau tanda tangan ke core salah: %q %q", key, sig)
	}
}
