// Command il menjalankan lapisan integrasi Education di VPS.
package main

import (
	"cmp"
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/ask4gaje/kriwils-il/internal/config"
	"github.com/ask4gaje/kriwils-il/internal/httpx"
	"github.com/ask4gaje/kriwils-il/internal/material"
	"github.com/ask4gaje/kriwils-il/internal/pdfquiz"
	"github.com/ask4gaje/kriwils-il/internal/server"
	"github.com/ask4gaje/kriwils-il/internal/source"
)

func main() {
	if len(os.Args) < 2 {
		fmt.Fprintln(os.Stderr, "penggunaan: il serve | il healthcheck")
		os.Exit(2)
	}
	var err error
	switch os.Args[1] {
	case "serve":
		err = runServe()
	case "healthcheck":
		err = runHealthcheck()
	default:
		fmt.Fprintln(os.Stderr, "penggunaan: il serve | il healthcheck")
		os.Exit(2)
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, "galat:", err)
		os.Exit(1)
	}
}

func runHealthcheck() error {
	addr := os.Getenv("HTTP_ADDR")
	if addr == "" {
		addr = ":8080"
	}
	if strings.HasPrefix(addr, ":") {
		addr = "127.0.0.1" + addr
	}
	client := &http.Client{Timeout: 2 * time.Second}
	resp, err := client.Get("http://" + addr + "/api/v1/health") //nolint:gosec,noctx // target selalu alamat lokal milik proses sendiri
	if err != nil {
		return err
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("status %d", resp.StatusCode)
	}
	return nil
}

func runServe() error {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)).With("service", "kriwils-il"))
	cfg, err := config.Load()
	if err != nil {
		return err
	}
	return run(cfg)
}

func run(cfg config.Config) error {
	src := source.NewLive(cfg.HealthBaseURL, cfg.HealthAPIKey, cfg.TourismBaseURL, cfg.TourismAPIKey)
	src.Client.Timeout = cmp.Or(cfg.UpstreamTimeout, src.Client.Timeout)
	materials := material.New(src, cfg.MaterialMaxChars)
	materials.SetTTL(cfg.CacheListTTL, cfg.CacheDetailTTL, cfg.CacheStaleTTL)
	trusted, err := httpx.ParseCIDRs(cfg.TrustedProxies)
	if err != nil {
		return fmt.Errorf("TRUSTED_PROXY_CIDRS tidak valid: %w", err)
	}
	sig := httpx.CoreSigner{Secret: cfg.CoreHMACKey, Trusted: trusted}
	fromPDF := pdfquiz.New(cfg.CoreBaseURL, cfg.ConverterURL, cfg.MaterialMaxChars)
	fromPDF.SetTimeout(cfg.PDFTimeout)
	fromPDF.SetCoreSigner(sig)
	handler, err := server.Routes(cfg.CoreBaseURL, materials, fromPDF, sig, cfg.CoreTimeout)
	if err != nil {
		return err
	}
	// Urutan dari luar ke dalam: Recover, CORS, RequestID, AccessLog, batas bersamaan, kompresi,
	// lalu batas laju. Batas bersamaan berada di luar batas laju supaya beban berlebih ditolak
	// sebelum kerja apa pun; healthcheck selalu lolos keduanya.
	const health = "/api/v1/health"
	handler = httpx.RateLimit(httpx.NewLimiter(cfg.RateUserPerMin), httpx.NewLimiter(cfg.RatePublicPerMin),
		httpx.NewLimiter(cfg.RateIPCeilingPerMin), trusted, health)(handler)
	handler = httpx.Compress(handler)
	handler = httpx.LimitInFlight(cfg.MaxInFlight, health)(handler)
	handler = httpx.AccessLog(handler)
	handler = httpx.RequestID(handler)
	handler = httpx.CORS(handler)
	handler = httpx.Recover(handler)

	srv := &http.Server{
		Addr:              cfg.HTTPAddr,
		Handler:           handler,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    16 << 10,
	}
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	errc := make(chan error, 1)
	go func() { errc <- srv.ListenAndServe() }()
	slog.Info("integrasi berjalan", "addr", cfg.HTTPAddr)
	select {
	case err := <-errc:
		return err
	case <-ctx.Done():
	}
	shutdown, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	return srv.Shutdown(shutdown)
}
