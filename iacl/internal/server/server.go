// Package server merangkai rute publik: daftar izin passthrough eksplisit ke core Education,
// dan operasi orkestrasi sumber materi.
package server

import (
	"cmp"
	"net/http"
	"net/http/httputil"
	"net/url"
	"time"

	"github.com/ask4gaje/kriwils-il/api/openapi"
	"github.com/ask4gaje/kriwils-il/internal/httpx"
	"github.com/ask4gaje/kriwils-il/internal/material"
)

// Routes membangun handler HTTP. Pola mux adalah daftar izinnya: selain itu 404.
// sig menandatangani kunci klien pada setiap permintaan proksi ke core.
func Routes(coreBase string, m *material.Service, fromPDF http.Handler, sig httpx.CoreSigner, coreTimeout ...time.Duration) (http.Handler, error) {
	target, err := url.Parse(coreBase)
	if err != nil {
		return nil, err
	}
	proxy := &httputil.ReverseProxy{
		Rewrite: func(pr *httputil.ProxyRequest) {
			pr.SetURL(target)
			pr.SetXForwarded()
			sig.Sign(pr.Out, pr.In)
		},
		FlushInterval: -1,
		Transport: &http.Transport{
			ResponseHeaderTimeout: cmp.Or(append(coreTimeout, 8*time.Second)...),
			MaxIdleConnsPerHost:   16,
			IdleConnTimeout:       90 * time.Second,
		},
		ErrorHandler: func(w http.ResponseWriter, _ *http.Request, _ error) {
			httpx.WriteError(w, httpx.Errf(http.StatusServiceUnavailable, "upstream_unavailable", "Layanan kuis tidak tersedia"))
		},
	}

	mux := http.NewServeMux()
	openapi.Mount(mux)
	for _, p := range []string{
		"POST /api/v1/auth/register", "POST /api/v1/auth/login", "POST /api/v1/auth/refresh", "POST /api/v1/auth/logout",
		"GET /api/v1/me", "DELETE /api/v1/me",
		"POST /api/v1/quizzes", "GET /api/v1/quizzes", "GET /api/v1/quizzes/{id}", "PATCH /api/v1/quizzes/{id}",
		"DELETE /api/v1/quizzes/{id}", "GET /api/v1/quizzes/{id}/questions", "GET /api/v1/quizzes/{id}/stats",
		"GET /api/v1/me/quizzes", "GET /api/v1/join/{code}",
		"POST /api/v1/attempts", "POST /api/v1/attempts/{id}/submit",
		"GET /api/v1/health",
	} {
		mux.Handle(p, proxy)
	}

	mux.Handle("POST /api/v1/quizzes/from-pdf", fromPDF)
	h := &handlers{m: m}
	mux.HandleFunc("GET /api/v1/material-sources/health-topics", h.healthTopics)
	mux.HandleFunc("GET /api/v1/material-sources/health-topics/{id}", h.healthTopic)
	mux.HandleFunc("GET /api/v1/material-sources/destination-stories", h.destinations)
	mux.HandleFunc("GET /api/v1/material-sources/destination-stories/{id}", h.destinationStory)
	return httpx.CaptureRoute(mux), nil
}

type handlers struct{ m *material.Service }

func (h *handlers) healthTopics(w http.ResponseWriter, r *http.Request) {
	items, unavailable := h.m.HealthTopics(r.Context())
	meta := httpx.Meta{RequestID: requestID(r)}
	if unavailable {
		meta.Partial = true
		meta.Unavailable = []string{"health"}
	}
	httpx.WriteData(w, http.StatusOK, map[string]any{"items": items}, meta)
}

func (h *handlers) healthTopic(w http.ResponseWriter, r *http.Request) {
	m, err := h.m.HealthTopicMaterial(r.Context(), r.PathValue("id"))
	if err != nil {
		httpx.WriteError(w, err)
		return
	}
	httpx.WriteData(w, http.StatusOK, map[string]any{"material": m}, httpx.Meta{RequestID: requestID(r)})
}

func (h *handlers) destinations(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query().Get("q")
	if !material.ValidQuery(q) {
		httpx.WriteError(w, httpx.Errf(http.StatusBadRequest, "invalid_request", "Parameter q tidak valid",
			httpx.Detail{Field: "q", Issue: "harus 2 sampai 100 karakter"}))
		return
	}
	items, unavailable := h.m.SearchDestinations(r.Context(), q)
	meta := httpx.Meta{RequestID: requestID(r)}
	if unavailable {
		meta.Partial = true
		meta.Unavailable = []string{"tourism"}
	}
	httpx.WriteData(w, http.StatusOK, map[string]any{"items": items}, meta)
}

func (h *handlers) destinationStory(w http.ResponseWriter, r *http.Request) {
	m, err := h.m.DestinationMaterial(r.Context(), r.PathValue("id"))
	if err != nil {
		httpx.WriteError(w, err)
		return
	}
	httpx.WriteData(w, http.StatusOK, map[string]any{"material": m}, httpx.Meta{RequestID: requestID(r)})
}

func requestID(r *http.Request) string { return r.Header.Get("X-Request-ID") }
