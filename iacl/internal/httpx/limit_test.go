package httpx

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestLimiterBurstLaluTolak(t *testing.T) {
	l := NewLimiter(20) // burst 5
	for i := 0; i < 5; i++ {
		if !l.Allow("a") {
			t.Fatalf("permintaan %d dalam burst harus lolos", i)
		}
	}
	if l.Allow("a") {
		t.Fatal("permintaan di atas burst harus ditolak")
	}
	if !l.Allow("b") {
		t.Fatal("kunci lain tidak boleh ikut terbatas")
	}
}

func TestClientIPHanyPercayaProksiTepercaya(t *testing.T) {
	trusted, _ := ParseCIDRs("10.0.0.0/8")
	r := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/", nil)
	r.Header.Set("CF-Connecting-IP", "203.0.113.9")
	r.RemoteAddr = "10.1.2.3:5555"
	if got := ClientIP(r, trusted); got != "203.0.113.9" {
		t.Fatalf("dari proksi tepercaya: %q", got)
	}
	r.RemoteAddr = "198.51.100.7:5555"
	if got := ClientIP(r, trusted); got != "198.51.100.7" {
		t.Fatalf("header palsu harus diabaikan: %q", got)
	}
}

func TestLimitInFlight(t *testing.T) {
	hold, started := make(chan struct{}), make(chan struct{})
	h := LimitInFlight(1, "/api/v1/health")(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/slow" {
			started <- struct{}{}
			<-hold
		}
	}))
	done := make(chan struct{})
	go func() {
		h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/slow", nil))
		close(done)
	}()
	<-started
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/lain", nil))
	if rec.Code != http.StatusServiceUnavailable || rec.Header().Get("Retry-After") == "" {
		t.Fatalf("slot penuh: status %d", rec.Code)
	}
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/api/v1/health", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("healthcheck harus lolos, status %d", rec.Code)
	}
	close(hold)
	<-done
}
