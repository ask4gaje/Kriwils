// Package source mengambil materi dari layanan tetangga. Dalam mode mock, paket ini menyajikan
// fixture bawaan dengan bentuk yang sama, sehingga aplikasi bisa dibangun sebelum layanan itu siap.
package source

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"sync"
	"time"

	"github.com/sony/gobreaker/v2"
)

// ErrNotFound berarti upstream menjawab 404 untuk item yang diminta.
var ErrNotFound = errors.New("tidak ditemukan")

// ErrUnavailable berarti upstream tidak bisa menjawab tepat waktu atau gagal.
var ErrUnavailable = errors.New("layanan tidak tersedia")

// HealthTopic adalah satu topik kesehatan dari konteks Health.
type HealthTopic struct {
	ID       string `json:"id"`
	Title    string `json:"title"`
	Summary  string `json:"summary"`
	Category string `json:"category"`
	ReadMin  int    `json:"est_read_min"`
	BodyMD   string `json:"body_md,omitempty"`
}

// Destination adalah satu destinasi wisata dari konteks Tourism.
type Destination struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Region string `json:"region"`
}

// Story adalah satu cerita budaya milik sebuah destinasi.
type Story struct {
	Title string `json:"title"`
	Body  string `json:"body"`
}

// Source adalah himpunan operasi baca yang dibutuhkan lapisan integrasi dari layanan tetangga.
type Source interface {
	HealthTopics(ctx context.Context) ([]HealthTopic, error)
	HealthTopic(ctx context.Context, id string) (HealthTopic, error)
	SearchDestinations(ctx context.Context, q string) ([]Destination, error)
	DestinationStories(ctx context.Context, id string) (Destination, []Story, error)
}

// Live memanggil layanan tetangga lewat REST dengan endpoint publik atau berbasis kunci mereka.
type Live struct {
	HealthBase, TourismBase string
	HealthKey, TourismKey   string
	Client                  *http.Client

	mu  sync.Mutex
	brk map[string]*gobreaker.CircuitBreaker[any] // satu pemutus sirkuit per alamat upstream
}

// breaker mengembalikan pemutus sirkuit milik satu upstream. Pemutus dibuat saat pertama dipakai.
// 404 tidak dihitung sebagai kegagalan, karena upstream yang sehat pun menjawab begitu untuk item yang tidak ada.
func (l *Live) breaker(base string) *gobreaker.CircuitBreaker[any] {
	l.mu.Lock()
	defer l.mu.Unlock()
	if b, ok := l.brk[base]; ok {
		return b
	}
	if l.brk == nil {
		l.brk = map[string]*gobreaker.CircuitBreaker[any]{}
	}
	b := gobreaker.NewCircuitBreaker[any](gobreaker.Settings{
		Name:        base,
		MaxRequests: 1,
		Interval:    30 * time.Second,
		Timeout:     20 * time.Second,
		ReadyToTrip: func(c gobreaker.Counts) bool {
			return c.ConsecutiveFailures >= 5 || (c.Requests >= 10 && float64(c.TotalFailures)/float64(c.Requests) >= 0.6)
		},
		IsSuccessful: func(err error) bool {
			return err == nil || errors.Is(err, ErrNotFound) || errors.Is(err, context.Canceled)
		},
	})
	l.brk[base] = b
	return b
}

// NewLive membuat Live dengan alamat dan kunci layanan tetangga.
func NewLive(healthBase, healthKey, tourismBase, tourismKey string) *Live {
	return &Live{
		HealthBase: healthBase, HealthKey: healthKey,
		TourismBase: tourismBase, TourismKey: tourismKey,
		Client: &http.Client{Timeout: 5 * time.Second},
	}
}

// get memanggil upstream lewat pemutus sirkuitnya. Sirkuit terbuka menjawab ErrUnavailable tanpa menyentuh jaringan.
func (l *Live) get(ctx context.Context, base, key, path string, q url.Values, v any) error {
	_, err := l.breaker(base).Execute(func() (any, error) {
		if err := l.fetch(ctx, base, key, path, q, v); err != nil {
			if ctx.Err() != nil { // pembatalan pemanggil bukan kegagalan upstream
				return nil, ctx.Err()
			}
			return nil, err
		}
		return nil, nil
	})
	if errors.Is(err, gobreaker.ErrOpenState) || errors.Is(err, gobreaker.ErrTooManyRequests) {
		return ErrUnavailable
	}
	return err
}

func (l *Live) fetch(ctx context.Context, base, key, path string, q url.Values, v any) error {
	u := base + path
	if len(q) > 0 {
		u += "?" + q.Encode()
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
	if err != nil {
		return ErrUnavailable
	}
	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", "kriwheels-il/1.0")
	if key != "" {
		req.Header.Set("X-API-Key", key)
	}
	resp, err := l.Client.Do(req)
	if err != nil {
		return ErrUnavailable
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode == http.StatusNotFound {
		return ErrNotFound
	}
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("%w: status %d", ErrUnavailable, resp.StatusCode)
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
	if err != nil {
		return ErrUnavailable
	}
	if err := json.Unmarshal(body, v); err != nil {
		return ErrUnavailable
	}
	return nil
}

// HealthTopics mengambil seluruh topik kesehatan dari layanan Health.
func (l *Live) HealthTopics(ctx context.Context) ([]HealthTopic, error) {
	var out struct {
		Items []HealthTopic `json:"items"`
	}
	err := l.get(ctx, l.HealthBase, l.HealthKey, "/health-topics", nil, &out)
	return out.Items, err
}

// HealthTopic mengambil satu topik kesehatan dari layanan Health.
func (l *Live) HealthTopic(ctx context.Context, id string) (HealthTopic, error) {
	var out HealthTopic
	err := l.get(ctx, l.HealthBase, l.HealthKey, "/health-topics/"+url.PathEscape(id), nil, &out)
	return out, err
}

// SearchDestinations mencari destinasi dari layanan Tourism.
func (l *Live) SearchDestinations(ctx context.Context, q string) ([]Destination, error) {
	var out struct {
		Items []Destination `json:"items"`
	}
	err := l.get(ctx, l.TourismBase, l.TourismKey, "/destinations", url.Values{"q": {q}, "page_size": {strconv.Itoa(10)}}, &out)
	return out.Items, err
}

// DestinationStories mengambil destinasi beserta cerita-ceritanya dari layanan Tourism.
func (l *Live) DestinationStories(ctx context.Context, id string) (Destination, []Story, error) {
	var d Destination
	if err := l.get(ctx, l.TourismBase, l.TourismKey, "/destinations/"+url.PathEscape(id), nil, &d); err != nil {
		return Destination{}, nil, err
	}
	var st struct {
		Items []Story `json:"items"`
	}
	if err := l.get(ctx, l.TourismBase, l.TourismKey, "/destinations/"+url.PathEscape(id)+"/stories", nil, &st); err != nil {
		return Destination{}, nil, err
	}
	return d, st.Items, nil
}
