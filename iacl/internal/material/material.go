// Package material mengubah topik kesehatan dan cerita destinasi menjadi materi kuis untuk Education.
// Paket ini adalah anti-corruption layer: model milik konteks tetangga tetap berada di dalam paket ini.
package material

import (
	"cmp"
	"context"
	"errors"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/ask4gaje/kriwils-il/internal/httpx"
	"github.com/ask4gaje/kriwils-il/internal/source"
	"golang.org/x/sync/singleflight"
)

// Item adalah konten milik konteks tetangga, diterjemahkan ke kosakata Education.
type Item struct {
	Ref   string `json:"ref"`
	Title string `json:"title"`
	// Kolom di bawah hanya dipakai oleh endpoint daftar.
	Summary  string `json:"summary,omitempty"`
	Category string `json:"category,omitempty"`
	ReadMin  int    `json:"read_min,omitempty"`
	Region   string `json:"region,omitempty"`
}

// Material adalah teks sumber kuis yang diserahkan ke Education.
type Material struct {
	SourceRef string `json:"source_ref"`
	Title     string `json:"title"`
	Text      string `json:"text"`
	Truncated bool   `json:"truncated"`
}

// Service menerjemahkan data sumber dan meng-cache hasilnya dengan perilaku stale-if-error.
type Service struct {
	Src      source.Source
	MaxChars int
	cache    *cache

	listTTL, detailTTL, staleTTL time.Duration
}

// New membuat Service yang membaca dari src dan memotong teks pada maxChars.
func New(src source.Source, maxChars int) *Service {
	return &Service{Src: src, MaxChars: maxChars, cache: newCache(),
		listTTL: 10 * time.Minute, detailTTL: time.Hour, staleTTL: 24 * time.Hour}
}

// SetTTL mengganti masa cache. Nilai nol berarti tetap bawaan.
func (s *Service) SetTTL(list, detail, stale time.Duration) {
	s.listTTL = cmp.Or(list, s.listTTL)
	s.detailTTL = cmp.Or(detail, s.detailTTL)
	s.staleTTL = cmp.Or(stale, s.staleTTL)
}

var (
	reHeading  = regexp.MustCompile(`(?m)^#{1,6}\s*`)
	reLink     = regexp.MustCompile(`\[([^\]]+)\]\([^)]*\)`)
	reEmphasis = regexp.MustCompile(`[*_` + "`" + `]+`)
	reDisclaim = regexp.MustCompile(`(?m)^\s*\*?Informasi ini bersifat umum.*$`)
)

// PlainText mengubah badan markdown menjadi teks polos dan memangkas baris penyangkalan (disclaimer).
func PlainText(md string) string {
	s := reDisclaim.ReplaceAllString(md, "")
	s = reHeading.ReplaceAllString(s, "")
	s = reLink.ReplaceAllString(s, "$1")
	s = reEmphasis.ReplaceAllString(s, "")
	lines := strings.Split(s, "\n")
	out := lines[:0]
	for _, l := range lines {
		out = append(out, strings.TrimSpace(l))
	}
	return strings.TrimSpace(strings.Join(out, "\n"))
}

func (s *Service) clip(text string) (string, bool) {
	if utf8.RuneCountInString(text) <= s.MaxChars {
		return text, false
	}
	return string([]rune(text)[:s.MaxChars]), true
}

// ErrNotReady dikembalikan saat sumber materi tidak bisa menjawab.
var ErrNotReady = errors.New("sumber materi belum tersedia")

// HealthTopics mendaftar topik. Sumber yang gagal menghasilkan daftar kosong dan dilaporkan tidak tersedia.
func (s *Service) HealthTopics(ctx context.Context) (items []Item, unavailable bool) {
	v, stale, err := s.cache.get(ctx, "health-topics", s.listTTL, s.staleTTL, func() (any, error) {
		topics, err := s.Src.HealthTopics(ctx)
		if err != nil {
			return nil, err
		}
		out := make([]Item, 0, len(topics))
		for _, t := range topics {
			out = append(out, Item{Ref: "health-topic:" + t.ID, Title: t.Title, Summary: t.Summary, Category: t.Category, ReadMin: t.ReadMin})
		}
		return out, nil
	})
	if err != nil {
		return []Item{}, true
	}
	_ = stale
	return v.([]Item), false
}

// HealthTopicMaterial mengembalikan satu topik sebagai materi kuis.
func (s *Service) HealthTopicMaterial(ctx context.Context, id string) (Material, error) {
	v, _, err := s.cache.get(ctx, "health-topic:"+id, s.detailTTL, s.staleTTL, func() (any, error) {
		t, err := s.Src.HealthTopic(ctx, id)
		if err != nil {
			return nil, err
		}
		text, truncated := s.clip(PlainText(t.BodyMD))
		return Material{SourceRef: "health-topic:" + t.ID, Title: t.Title, Text: text, Truncated: truncated}, nil
	})
	if err != nil {
		if errors.Is(err, source.ErrNotFound) {
			return Material{}, httpx.Errf(http.StatusNotFound, "not_found", "Topik tidak ditemukan")
		}
		return Material{}, httpx.Errf(http.StatusServiceUnavailable, "upstream_unavailable", "Katalog kesehatan belum tersedia")
	}
	return v.(Material), nil
}

// SearchDestinations mencari destinasi untuk pemilih cerita.
func (s *Service) SearchDestinations(ctx context.Context, q string) (items []Item, unavailable bool) {
	key := "destinations:" + strings.ToLower(q)
	v, _, err := s.cache.get(ctx, key, s.listTTL, s.staleTTL, func() (any, error) {
		dests, err := s.Src.SearchDestinations(ctx, q)
		if err != nil {
			return nil, err
		}
		out := make([]Item, 0, len(dests))
		for _, d := range dests {
			out = append(out, Item{Ref: "destination:" + d.ID, Title: d.Name, Region: d.Region})
		}
		return out, nil
	})
	if err != nil {
		return []Item{}, true
	}
	return v.([]Item), false
}

// DestinationMaterial menggabungkan semua cerita sebuah destinasi menjadi satu teks.
func (s *Service) DestinationMaterial(ctx context.Context, id string) (Material, error) {
	v, _, err := s.cache.get(ctx, "destination:"+id, s.detailTTL, s.staleTTL, func() (any, error) {
		d, stories, err := s.Src.DestinationStories(ctx, id)
		if err != nil {
			return nil, err
		}
		if len(stories) == 0 {
			return nil, source.ErrNotFound
		}
		parts := make([]string, 0, len(stories))
		for _, st := range stories {
			parts = append(parts, st.Body)
		}
		text, truncated := s.clip(strings.Join(parts, "\n\n"))
		return Material{SourceRef: "destination:" + id, Title: d.Name, Text: text, Truncated: truncated}, nil
	})
	if err != nil {
		if errors.Is(err, source.ErrNotFound) {
			return Material{}, httpx.Errf(http.StatusNotFound, "not_found", "Destinasi belum memiliki cerita")
		}
		return Material{}, httpx.Errf(http.StatusServiceUnavailable, "upstream_unavailable", "Cerita destinasi belum tersedia")
	}
	return v.(Material), nil
}

// ValidQuery memeriksa panjang kata kunci yang dipakai pencarian destinasi.
func ValidQuery(q string) bool {
	n := utf8.RuneCountInString(strings.TrimSpace(q))
	return n >= 2 && n <= 100
}

// cache adalah cache TTL kecil. Entri yang lewat masa segarnya diambil ulang, dan entri lama
// tetap disajikan bila pengambilan ulang gagal dan entri itu masih dalam jendela basi.
// cacheMaxEntries membatasi jumlah entri supaya kata kunci pencarian yang berbeda-beda
// tidak menumbuhkan memori tanpa batas.
const cacheMaxEntries = 512

type cache struct {
	mu  sync.Mutex
	m   map[string]entry
	max int
	sf  singleflight.Group // permintaan serentak dengan kunci sama hanya memanggil upstream sekali
}

type entry struct {
	val                    any
	freshUntil, staleUntil time.Time
}

func newCache() *cache { return &cache{m: map[string]entry{}, max: cacheMaxEntries} }

func (c *cache) get(ctx context.Context, key string, fresh, stale time.Duration, load func() (any, error)) (any, bool, error) {
	_ = ctx
	c.mu.Lock()
	e, ok := c.m[key]
	c.mu.Unlock()
	now := time.Now()
	if ok && now.Before(e.freshUntil) {
		return e.val, false, nil
	}
	v, err, _ := c.sf.Do(key, func() (any, error) {
		val, err := load()
		if err != nil {
			return nil, err
		}
		at := time.Now()
		c.put(key, entry{val: val, freshUntil: at.Add(fresh), staleUntil: at.Add(stale)})
		return val, nil
	})
	if err != nil {
		if ok && now.Before(e.staleUntil) && !errors.Is(err, source.ErrNotFound) {
			return e.val, true, nil
		}
		return nil, false, err
	}
	return v, false, nil
}

// put menyimpan entri. Saat penuh, entri yang sudah lewat masa basinya dibuang dulu,
// lalu entri sembarang sampai jumlahnya di bawah batas.
func (c *cache) put(key string, e entry) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if _, ok := c.m[key]; !ok && len(c.m) >= c.max {
		now := time.Now()
		for k, old := range c.m {
			if now.After(old.staleUntil) {
				delete(c.m, k)
			}
		}
		for k := range c.m {
			if len(c.m) < c.max {
				break
			}
			delete(c.m, k)
		}
	}
	c.m[key] = e
}

// Unescape diekspor untuk handler yang membaca nilai path.
func Unescape(s string) string {
	u, err := url.PathUnescape(s)
	if err != nil {
		return s
	}
	return u
}
