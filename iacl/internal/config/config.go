// Package config memuat pengaturan layanan integrasi dari environment variable.
package config

import (
	"encoding/base64"
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"
)

// Config menyimpan seluruh pengaturan lapisan integrasi yang dibaca dari environment variable.
type Config struct {
	HTTPAddr         string
	CoreBaseURL      string // Core Education, tanpa akhiran /api/v1
	HealthBaseURL    string // sudah termasuk /api/v1
	HealthAPIKey     string
	TourismBaseURL   string // sudah termasuk /api/v1
	TourismAPIKey    string
	MaterialMaxChars int
	ConverterURL     string // konverter PDF di jaringan internal

	RatePublicPerMin    int    // permintaan per IP per menit
	RateUserPerMin      int    // permintaan per token pengguna per menit
	RateIPCeilingPerMin int    // langit-langit permintaan per IP per menit untuk semua pemanggil ber-Authorization
	MaxInFlight         int    // permintaan bersamaan sebelum 503
	TrustedProxies      string // CIDR proksi yang boleh menentukan IP klien lewat CF-Connecting-IP
	CoreHMACKey         []byte // rahasia penandatanganan kunci klien ke core, nil berarti fitur mati

	// Nilai kosong (0) memakai bawaan di tempat pemakaiannya.
	UpstreamTimeout time.Duration
	CoreTimeout     time.Duration
	PDFTimeout      time.Duration
	CacheListTTL    time.Duration
	CacheDetailTTL  time.Duration
	CacheStaleTTL   time.Duration
}

// Load membaca dan memvalidasi seluruh pengaturan dari environment variable.
func Load() (Config, error) {
	c := Config{
		HTTPAddr:            get("HTTP_ADDR", ":8080"),
		CoreBaseURL:         strings.TrimRight(get("CORE_BASE_URL", ""), "/"),
		HealthBaseURL:       strings.TrimRight(get("UPSTREAM_HEALTH_BASE_URL", ""), "/"),
		HealthAPIKey:        os.Getenv("UPSTREAM_HEALTH_API_KEY"),
		TourismBaseURL:      strings.TrimRight(get("UPSTREAM_TOURISM_BASE_URL", ""), "/"),
		TourismAPIKey:       os.Getenv("UPSTREAM_TOURISM_API_KEY"),
		MaterialMaxChars:    50000,
		ConverterURL:        get("CONVERTER_URL", "http://converter:8090"),
		RatePublicPerMin:    240,
		RateUserPerMin:      240,
		RateIPCeilingPerMin: 1200,
		MaxInFlight:         64,
		TrustedProxies:      get("TRUSTED_PROXY_CIDRS", "127.0.0.0/8,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16"),
	}
	if v, err := strconv.Atoi(get("MATERIAL_MAX_CHARS", "50000")); err == nil && v > 0 {
		c.MaterialMaxChars = v
	}
	for key, dst := range map[string]*int{"RATE_PUBLIC_PER_MIN": &c.RatePublicPerMin, "RATE_USER_PER_MIN": &c.RateUserPerMin, "RATE_IP_CEILING_PER_MIN": &c.RateIPCeilingPerMin, "MAX_IN_FLIGHT": &c.MaxInFlight} {
		if v := os.Getenv(key); v != "" {
			n, err := strconv.Atoi(v)
			if err != nil || n <= 0 {
				return c, fmt.Errorf("%s harus bilangan bulat positif", key)
			}
			*dst = n
		}
	}
	for key, dst := range map[string]*time.Duration{
		"UPSTREAM_TIMEOUT": &c.UpstreamTimeout, "CORE_TIMEOUT": &c.CoreTimeout, "PDF_TIMEOUT": &c.PDFTimeout,
		"CACHE_LIST_TTL": &c.CacheListTTL, "CACHE_DETAIL_TTL": &c.CacheDetailTTL, "CACHE_STALE_TTL": &c.CacheStaleTTL,
	} {
		if v := os.Getenv(key); v != "" {
			d, err := time.ParseDuration(v)
			if err != nil || d <= 0 {
				return c, fmt.Errorf("%s harus durasi positif", key)
			}
			*dst = d
		}
	}
	if v := os.Getenv("IL_CORE_HMAC_KEY"); v != "" {
		k, err := base64.StdEncoding.DecodeString(v)
		if err != nil || len(k) != 32 {
			return c, fmt.Errorf("IL_CORE_HMAC_KEY harus base64 standar dari 32 byte")
		}
		c.CoreHMACKey = k
	}
	if c.CoreBaseURL == "" || c.HealthBaseURL == "" || c.TourismBaseURL == "" {
		return c, fmt.Errorf("CORE_BASE_URL, UPSTREAM_HEALTH_BASE_URL, dan UPSTREAM_TOURISM_BASE_URL wajib diisi")
	}
	return c, nil
}

func get(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}
