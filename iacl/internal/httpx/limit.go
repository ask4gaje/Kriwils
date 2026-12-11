package httpx

import (
	"crypto/sha256"
	"encoding/hex"
	"net"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Limiter adalah token bucket per kunci. Entri yang lama tidak dipakai dibersihkan
// berkala saat Allow dipanggil, tanpa goroutine tambahan.
type Limiter struct {
	mu     sync.Mutex
	perSec float64
	burst  float64
	m      map[string]*bucket
	calls  int
}

type bucket struct {
	tokens float64
	last   time.Time
}

// NewLimiter mengizinkan perMin permintaan per menit per kunci, dengan burst seperempatnya (minimal 5).
func NewLimiter(perMin int) *Limiter {
	return &Limiter{perSec: float64(perMin) / 60, burst: float64(max(perMin/4, 5)), m: map[string]*bucket{}}
}

// Allow melaporkan apakah kunci masih punya jatah.
func (l *Limiter) Allow(key string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := time.Now()
	if l.calls++; l.calls%1024 == 0 {
		for k, b := range l.m {
			if now.Sub(b.last) > 10*time.Minute {
				delete(l.m, k)
			}
		}
	}
	b, ok := l.m[key]
	if !ok {
		b = &bucket{tokens: l.burst, last: now}
		l.m[key] = b
	}
	b.tokens = min(l.burst, b.tokens+now.Sub(b.last).Seconds()*l.perSec)
	b.last = now
	if b.tokens < 1 {
		return false
	}
	b.tokens--
	return true
}

// ParseCIDRs mengubah daftar CIDR dipisah koma menjadi jaringan. Entri kosong dilewati.
func ParseCIDRs(csv string) ([]*net.IPNet, error) {
	var out []*net.IPNet
	for _, c := range strings.Split(csv, ",") {
		if c = strings.TrimSpace(c); c == "" {
			continue
		}
		_, n, err := net.ParseCIDR(c)
		if err != nil {
			return nil, err
		}
		out = append(out, n)
	}
	return out, nil
}

// ClientIP mengembalikan alamat lawan bicara. CF-Connecting-IP hanya dipercaya bila
// paket datang dari proksi tepercaya, supaya klien tidak bisa memalsukannya untuk
// lolos dari batas per IP.
func ClientIP(r *http.Request, trusted []*net.IPNet) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		host = r.RemoteAddr
	}
	if ip := net.ParseIP(host); ip != nil {
		for _, n := range trusted {
			if n.Contains(ip) {
				if v := strings.TrimSpace(r.Header.Get("CF-Connecting-IP")); net.ParseIP(v) != nil {
					return v
				}
				break
			}
		}
	}
	return host
}

// RateLimit membatasi permintaan. Tanpa Authorization, pemanggil anonim dibatasi per IP (byIP).
// Dengan Authorization, token belum diverifikasi, jadi token acak bisa diganti tanpa biaya:
// permintaan itu harus lolos langit-langit per IP (byIPCeiling) lebih dulu, lalu batas per token
// (byUser, dihitung dari hash Authorization). Rute exempt (healthcheck) lolos.
func RateLimit(byUser, byIP, byIPCeiling *Limiter, trusted []*net.IPNet, exempt string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.URL.Path == exempt {
				next.ServeHTTP(w, r)
				return
			}
			ip := ClientIP(r, trusted)
			var allowed bool
			if auth := r.Header.Get("Authorization"); auth != "" {
				sum := sha256.Sum256([]byte(auth))
				allowed = byIPCeiling.Allow("ipc:"+ip) && byUser.Allow("user:"+hex.EncodeToString(sum[:8]))
			} else {
				allowed = byIP.Allow("ip:" + ip)
			}
			if !allowed {
				w.Header().Set("Retry-After", strconv.Itoa(5))
				WriteError(w, Errf(http.StatusTooManyRequests, "rate_limited", "Terlalu banyak permintaan"))
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

// LimitInFlight membatasi permintaan yang diproses bersamaan. Kelebihannya dijawab
// 503 + Retry-After (load shedding) alih-alih menumpuk di memori. Rute exempt
// (healthcheck) selalu lolos supaya Docker tidak menandai layanan sibuk sebagai mati.
func LimitInFlight(limit int, exempt string) func(http.Handler) http.Handler {
	if limit <= 0 { // nilai kosong atau salah tidak boleh menolak semua permintaan
		limit = 64
	}
	sem := make(chan struct{}, limit)
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.URL.Path == exempt {
				next.ServeHTTP(w, r)
				return
			}
			select {
			case sem <- struct{}{}:
				defer func() { <-sem }()
				next.ServeHTTP(w, r)
			default:
				w.Header().Set("Retry-After", "2")
				WriteError(w, Errf(http.StatusServiceUnavailable, "busy", "Server sedang sibuk, coba lagi sebentar"))
			}
		})
	}
}
