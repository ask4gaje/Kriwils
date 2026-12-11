package httpx

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestRequestIDMenerimaUUIDDanMenggantiYangTidakValid(t *testing.T) {
	var inCtx, inReq string
	h := RequestID(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
		inCtx = RequestIDFrom(r.Context())
		inReq = r.Header.Get("X-Request-ID")
	}))

	req := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/", nil)
	req.Header.Set("X-Request-ID", "bukan-uuid\nX-Palsu: 1")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	id := rec.Header().Get("X-Request-ID")
	if !reUUID.MatchString(id) || id != inCtx || id != inReq {
		t.Fatalf("id tidak valid atau tidak konsisten: respons %q, context %q, permintaan %q", id, inCtx, inReq)
	}

	const valid = "6f1c2e0a-3b4d-4e5f-8a9b-0c1d2e3f4a5b"
	req = httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/", nil)
	req.Header.Set("X-Request-ID", valid)
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Header().Get("X-Request-ID") != valid || inCtx != valid {
		t.Fatalf("UUID valid harus dipakai apa adanya, dapat %q", inCtx)
	}
}

func TestRecoverMenjawab500(t *testing.T) {
	h := Recover(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		panic("rusak")
	}))
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/", nil))
	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("status %d, harus 500", rec.Code)
	}
}

func TestRateLimitMemisahkanTokenDariIP(t *testing.T) {
	ok := http.HandlerFunc(func(http.ResponseWriter, *http.Request) {})
	h := RateLimit(NewLimiter(240), NewLimiter(20), NewLimiter(1200), nil, "/api/v1/health")(ok)
	serve := func(path, auth string) *httptest.ResponseRecorder {
		req := httptest.NewRequestWithContext(context.Background(), http.MethodGet, path, nil)
		req.RemoteAddr = "198.51.100.7:4000"
		if auth != "" {
			req.Header.Set("Authorization", auth)
		}
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		return rec
	}
	for i := 0; i < 5; i++ {
		serve("/api/v1/me", "")
	}
	rec := serve("/api/v1/me", "")
	if rec.Code != http.StatusTooManyRequests || rec.Header().Get("Retry-After") != "5" {
		t.Fatalf("anonim di atas jatah harus 429 dengan Retry-After 5, dapat %d", rec.Code)
	}
	if rec := serve("/api/v1/me", "Bearer pengguna"); rec.Code != http.StatusOK {
		t.Fatalf("pengguna ber-token dari IP sama harus lolos, dapat %d", rec.Code)
	}
	if rec := serve("/api/v1/health", ""); rec.Code != http.StatusOK {
		t.Fatalf("healthcheck harus lolos, dapat %d", rec.Code)
	}
}

func serveRateLimit(h http.Handler, ip, auth string) *httptest.ResponseRecorder {
	req := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/api/v1/me", nil)
	req.RemoteAddr = ip + ":4000"
	if auth != "" {
		req.Header.Set("Authorization", auth)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func TestRateLimitTokenAcakTetapKenaLangitLangitIP(t *testing.T) {
	ok := http.HandlerFunc(func(http.ResponseWriter, *http.Request) {})
	h := RateLimit(NewLimiter(240), NewLimiter(240), NewLimiter(20), nil, "/api/v1/health")(ok)
	for i := 0; i < 5; i++ {
		if rec := serveRateLimit(h, "198.51.100.7", fmt.Sprintf("Bearer acak-%d", i)); rec.Code != http.StatusOK {
			t.Fatalf("permintaan %d dalam langit-langit harus lolos, dapat %d", i, rec.Code)
		}
	}
	rec := serveRateLimit(h, "198.51.100.7", "Bearer acak-baru")
	if rec.Code != http.StatusTooManyRequests || rec.Header().Get("Retry-After") != "5" {
		t.Fatalf("token acak di atas langit-langit IP harus 429 dengan Retry-After 5, dapat %d", rec.Code)
	}
}

func TestRateLimitPenggunaBerbedaSatuNATTidakSalingMemblokDiBawahCeiling(t *testing.T) {
	ok := http.HandlerFunc(func(http.ResponseWriter, *http.Request) {})
	h := RateLimit(NewLimiter(20), NewLimiter(240), NewLimiter(1200), nil, "/api/v1/health")(ok)
	for i := 0; i < 5; i++ {
		serveRateLimit(h, "198.51.100.7", "Bearer a")
	}
	if rec := serveRateLimit(h, "198.51.100.7", "Bearer a"); rec.Code != http.StatusTooManyRequests {
		t.Fatalf("pengguna A di atas jatahnya harus 429, dapat %d", rec.Code)
	}
	if rec := serveRateLimit(h, "198.51.100.7", "Bearer b"); rec.Code != http.StatusOK {
		t.Fatalf("pengguna B dari NAT yang sama harus tetap lolos, dapat %d", rec.Code)
	}
}

func TestRateLimitHealthSelaluLolos(t *testing.T) {
	ok := http.HandlerFunc(func(http.ResponseWriter, *http.Request) {})
	h := RateLimit(NewLimiter(20), NewLimiter(20), NewLimiter(20), nil, "/api/v1/health")(ok)
	for i := 0; i < 10; i++ {
		serveRateLimit(h, "198.51.100.7", "Bearer a")
		serveRateLimit(h, "198.51.100.7", "")
	}
	if rec := serveRateLimit(h, "198.51.100.7", ""); rec.Code != http.StatusTooManyRequests {
		t.Fatalf("pengujian menyiapkan batas habis, dapat %d", rec.Code)
	}
	if rec := serveRateLimit(h, "198.51.100.7", ""); rec.Code != http.StatusTooManyRequests {
		t.Fatalf("pengujian menyiapkan batas habis, dapat %d", rec.Code)
	}
	for _, auth := range []string{"", "Bearer a"} {
		req := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/api/v1/health", nil)
		req.RemoteAddr = "198.51.100.7:4000"
		if auth != "" {
			req.Header.Set("Authorization", auth)
		}
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		if rec.Code != http.StatusOK {
			t.Fatalf("health (auth %q) harus lolos dari semua batas, dapat %d", auth, rec.Code)
		}
	}
}
