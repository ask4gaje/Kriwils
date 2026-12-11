package server

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/ask4gaje/kriwils-il/internal/httpx"
	"github.com/ask4gaje/kriwils-il/internal/material"
	"github.com/ask4gaje/kriwils-il/internal/source/sourcetest"
)

func newHandler(t *testing.T) http.Handler {
	t.Helper()
	mock, err := sourcetest.NewMock()
	if err != nil {
		t.Fatal(err)
	}
	h, err := Routes("http://127.0.0.1:1", material.New(mock, 12000), http.NotFoundHandler(), httpx.CoreSigner{})
	if err != nil {
		t.Fatal(err)
	}
	return h
}

func get(t *testing.T, h http.Handler, path string) (int, map[string]any) {
	t.Helper()
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequestWithContext(t.Context(), http.MethodGet, path, nil))
	var body map[string]any
	_ = json.Unmarshal(rec.Body.Bytes(), &body)
	return rec.Code, body
}

func TestHealthTopicsListed(t *testing.T) {
	code, body := get(t, newHandler(t), "/api/v1/material-sources/health-topics")
	data := body["data"].(map[string]any)
	items := data["items"].([]any)
	if code != http.StatusOK || len(items) != 8 {
		t.Fatalf("status %d, jumlah %d", code, len(items))
	}
	if items[0].(map[string]any)["ref"] != "health-topic:tidur-sehat" {
		t.Fatalf("ref tidak sesuai: %v", items[0])
	}
}

func TestHealthTopicMaterialIsPlainText(t *testing.T) {
	code, body := get(t, newHandler(t), "/api/v1/material-sources/health-topics/tidur-sehat")
	if code != http.StatusOK {
		t.Fatalf("status %d", code)
	}
	text := body["data"].(map[string]any)["material"].(map[string]any)["text"].(string)
	if strings.ContainsAny(text, "#*") || strings.Contains(text, "bukan pengganti") {
		t.Fatalf("markdown atau disklaimer belum dibersihkan: %q", text)
	}
}

func TestDestinationQueryValidation(t *testing.T) {
	code, _ := get(t, newHandler(t), "/api/v1/material-sources/destination-stories?q=a")
	if code != http.StatusBadRequest {
		t.Fatalf("q terlalu pendek seharusnya 400, dapat %d", code)
	}
}

func TestDestinationStoryJoined(t *testing.T) {
	code, body := get(t, newHandler(t), "/api/v1/material-sources/destination-stories/dst_tanah_lot")
	if code != http.StatusOK {
		t.Fatalf("status %d", code)
	}
	m := body["data"].(map[string]any)["material"].(map[string]any)
	if m["source_ref"] != "destination:dst_tanah_lot" {
		t.Fatalf("source_ref tidak sesuai: %v", m["source_ref"])
	}
}

func TestUnknownPathIsNotProxied(t *testing.T) {
	code, _ := get(t, newHandler(t), "/api/v1/admin/clients")
	if code != http.StatusNotFound && code != http.StatusMethodNotAllowed {
		t.Fatalf("jalur di luar allowlist seharusnya ditolak, dapat %d", code)
	}
}

// Rute passthrough harus diteruskan ke jalur yang persis sama, tanpa /api/v1 ganda.
// CORE_BASE_URL harus berupa origin polos (tanpa akhiran /api/v1); bila operator keliru
// menambahkan /api/v1 di sana, bug ini akan membuat semua rute passthrough 404.
func TestPassthroughForwardsExactPath(t *testing.T) {
	var gotPath string
	core := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		gotPath = r.URL.Path
		w.WriteHeader(http.StatusOK)
	}))
	defer core.Close()

	mock, err := sourcetest.NewMock()
	if err != nil {
		t.Fatal(err)
	}
	h, err := Routes(core.URL, material.New(mock, 12000), http.NotFoundHandler(), httpx.CoreSigner{})
	if err != nil {
		t.Fatal(err)
	}
	code, _ := get(t, h, "/api/v1/health")
	if code != http.StatusOK {
		t.Fatalf("status %d", code)
	}
	if gotPath != "/api/v1/health" {
		t.Fatalf("jalur yang diteruskan ke core salah: %q", gotPath)
	}
}

// Kunci klien dari IL ditandatangani ke core. Kunci palsu dari klien harus diganti, bukan diteruskan.
func TestPassthroughMenandatanganiKunciKlien(t *testing.T) {
	var key, sig string
	core := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		key, sig = r.Header.Get("X-Client-Key"), r.Header.Get("X-Client-Key-Sig")
	}))
	defer core.Close()

	mock, err := sourcetest.NewMock()
	if err != nil {
		t.Fatal(err)
	}
	secret := make([]byte, 32)
	h, err := Routes(core.URL, material.New(mock, 12000), http.NotFoundHandler(), httpx.CoreSigner{Secret: secret})
	if err != nil {
		t.Fatal(err)
	}
	req := httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/api/v1/health", nil)
	req.RemoteAddr = "203.0.113.9:4000"
	req.Header.Set("X-Client-Key", "palsu")
	h.ServeHTTP(httptest.NewRecorder(), req)
	if key != "203.0.113.9" || sig != httpx.SignClientKey(secret, "203.0.113.9") {
		t.Fatalf("kunci klien atau tanda tangan salah: %q %q", key, sig)
	}
}
