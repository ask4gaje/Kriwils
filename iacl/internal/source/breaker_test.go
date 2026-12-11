package source

import (
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"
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

func TestBreakerTidakMenghitungPembatalanKlien(t *testing.T) {
	var slow atomic.Bool
	slow.Store(true)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if slow.Load() {
			<-r.Context().Done()
			return
		}
		_, _ = io.WriteString(w, `{"items":[]}`)
	}))
	defer srv.Close()

	l := NewLive(srv.URL, "", srv.URL, "")
	for i := range 10 {
		ctx, cancel := context.WithCancel(context.Background())
		timer := time.AfterFunc(20*time.Millisecond, cancel)
		_, err := l.HealthTopics(ctx)
		timer.Stop()
		cancel()
		if !errors.Is(err, context.Canceled) {
			t.Fatalf("panggilan %d yang dibatalkan klien harus menghasilkan context.Canceled, dapat %v", i, err)
		}
	}

	slow.Store(false)
	items, err := l.HealthTopics(context.Background())
	if err != nil || items == nil {
		t.Fatalf("upstream sehat harus tetap dilayani setelah pembatalan klien, dapat %v", err)
	}
}
