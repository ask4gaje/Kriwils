package httpx

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestRequestIDMenerimaUUIDDanMenggantiYangTidakValid(t *testing.T) {
	var inCtx, inReq string
	h := RequestID(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		inCtx = RequestIDFrom(r.Context())
		inReq = r.Header.Get("X-Request-ID")
	}))

	req := httptest.NewRequest(http.MethodGet, "/", nil)
	req.Header.Set("X-Request-ID", "bukan-uuid\nX-Palsu: 1")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	id := rec.Header().Get("X-Request-ID")
	if !reUUID.MatchString(id) || id != inCtx || id != inReq {
		t.Fatalf("id tidak valid atau tidak konsisten: respons %q, context %q, permintaan %q", id, inCtx, inReq)
	}

	const valid = "6f1c2e0a-3b4d-4e5f-8a9b-0c1d2e3f4a5b"
	req = httptest.NewRequest(http.MethodGet, "/", nil)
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
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/", nil))
	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("status %d, harus 500", rec.Code)
	}
}

func TestRateLimitMemisahkanTokenDariIP(t *testing.T) {
	ok := http.HandlerFunc(func(http.ResponseWriter, *http.Request) {})
	h := RateLimit(NewLimiter(240), NewLimiter(20), nil, "/api/v1/health")(ok)
	serve := func(path, auth string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodGet, path, nil)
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
