package source

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
)

func TestBreakerMemutusUpstreamYangMati(t *testing.T) {
	var calls atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		calls.Add(1)
		w.WriteHeader(http.StatusInternalServerError)
	}))
	defer srv.Close()

	l := NewLive(srv.URL, "", srv.URL, "")
	for i := range 5 {
		if _, err := l.HealthTopics(context.Background()); !errors.Is(err, ErrUnavailable) {
			t.Fatalf("panggilan %d: galat %v", i, err)
		}
	}
	if _, err := l.HealthTopics(context.Background()); !errors.Is(err, ErrUnavailable) {
		t.Fatalf("sirkuit terbuka harus menjawab ErrUnavailable, dapat %v", err)
	}
	if n := calls.Load(); n != 5 {
		t.Fatalf("upstream dipanggil %d kali, harus 5 (panggilan keenam ditolak sirkuit)", n)
	}
}

func TestBreakerTidakMenghitung404SebagaiKegagalan(t *testing.T) {
	var calls atomic.Int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		calls.Add(1)
		w.WriteHeader(http.StatusNotFound)
	}))
	defer srv.Close()

	l := NewLive(srv.URL, "", srv.URL, "")
	for i := range 12 {
		if _, err := l.HealthTopic(context.Background(), "tidak-ada"); !errors.Is(err, ErrNotFound) {
			t.Fatalf("panggilan %d harus ErrNotFound, dapat %v", i, err)
		}
	}
	if n := calls.Load(); n != 12 {
		t.Fatalf("upstream dipanggil %d kali, harus 12 karena 404 bukan kegagalan sirkuit", n)
	}
}
