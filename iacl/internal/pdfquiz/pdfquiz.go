// Package pdfquiz menangani POST /quizzes/from-pdf: PDF diubah menjadi teks oleh konverter,
// lalu hanya teksnya yang dikirim ke core. Isi PDF dan teksnya tidak dicatat dan tidak disimpan.
package pdfquiz

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/ask4gaje/kriwils-il/internal/httpx"
)

const (
	maxPDF   = 5 << 20
	maxBody  = maxPDF + 64<<10
	minChars = 50
)

// Handler mengorkestrasi verifikasi akun, konversi, dan pembuatan kuis.
type Handler struct {
	core      string // tanpa akhiran /api/v1
	converter string
	maxChars  int
	client    *http.Client
	slots     chan struct{} // dua konversi bersamaan
	sign      httpx.CoreSigner
}

// New membuat Handler.
func New(coreBase, converterURL string, maxChars int) *Handler {
	return &Handler{
		core: strings.TrimRight(coreBase, "/"), converter: converterURL, maxChars: maxChars,
		client: &http.Client{Timeout: 25 * time.Second}, slots: make(chan struct{}, 2),
	}
}

// SetTimeout mengganti batas waktu panggilan ke konverter dan core.
func (h *Handler) SetTimeout(d time.Duration) {
	if d > 0 {
		h.client.Timeout = d
	}
}

// SetCoreSigner menandatangani kunci klien pada panggilan ke core. Konverter tidak ditandatangani.
func (h *Handler) SetCoreSigner(s httpx.CoreSigner) { h.sign = s }

var (
	errTooLarge   = httpx.Errf(http.StatusRequestEntityTooLarge, "payload_too_large", "PDF paling besar 5 MB")
	errUnreadable = httpx.Errf(http.StatusUnprocessableEntity, "pdf_unreadable", "PDF tidak berisi teks yang dapat dibaca")
	errDown       = httpx.Errf(http.StatusServiceUnavailable, "upstream_unavailable", "Layanan kuis tidak tersedia")
)

func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	// Unggahan lambat butuh tenggat lebih panjang daripada bawaan server. Galat diabaikan: recorder uji tidak mendukung.
	rc := http.NewResponseController(w)
	_ = rc.SetReadDeadline(time.Now().Add(60 * time.Second))
	_ = rc.SetWriteDeadline(time.Now().Add(100 * time.Second))

	auth := r.Header.Get("Authorization")
	if auth == "" {
		httpx.WriteError(w, httpx.Errf(http.StatusUnauthorized, "unauthorized", "Masuk dulu untuk membuat kuis"))
		return
	}
	// Token diverifikasi lebih dulu supaya orang tanpa akun tidak bisa memakai konverter.
	status, body, err := h.call(r.Context(), r, http.MethodGet, h.core+"/api/v1/me", auth, "", nil)
	if err != nil {
		httpx.WriteError(w, errDown)
		return
	}
	if status != http.StatusOK {
		writeRaw(w, status, body)
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, maxBody)
	// maxMemory sebesar batas badan, jadi tidak ada berkas sementara (kontainer read_only).
	if err := r.ParseMultipartForm(maxBody); err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			httpx.WriteError(w, errTooLarge)
			return
		}
		httpx.WriteError(w, httpx.Errf(http.StatusBadRequest, "invalid_request", "Permintaan harus multipart/form-data"))
		return
	}
	file, _, err := r.FormFile("file")
	if err != nil {
		httpx.WriteError(w, httpx.Errf(http.StatusBadRequest, "invalid_request", "Berkas PDF wajib",
			httpx.Detail{Field: "file", Issue: "wajib diisi"}))
		return
	}
	defer func() { _ = file.Close() }()
	pdf, err := io.ReadAll(io.LimitReader(file, maxPDF+1))
	if err != nil || len(pdf) > maxPDF {
		httpx.WriteError(w, errTooLarge)
		return
	}
	if !bytes.HasPrefix(pdf, []byte("%PDF-")) {
		httpx.WriteError(w, errUnreadable)
		return
	}
	count, err := strconv.Atoi(r.FormValue("question_count"))
	if err != nil {
		httpx.WriteError(w, httpx.Errf(http.StatusBadRequest, "invalid_request", "Jumlah soal tidak valid",
			httpx.Detail{Field: "question_count", Issue: "harus bilangan bulat"}))
		return
	}

	text, convErr := h.convert(r.Context(), pdf)
	if convErr != nil {
		httpx.WriteError(w, convErr)
		return
	}
	truncated := utf8.RuneCountInString(text) > h.maxChars
	if truncated {
		text = string([]rune(text)[:h.maxChars])
	}

	quiz := map[string]any{"title": r.FormValue("title"), "material": text, "question_count": count, "difficulty": r.FormValue("difficulty")}
	if v := r.FormValue("visibility"); v != "" {
		quiz["visibility"] = v
	}
	payload, err := json.Marshal(quiz)
	if err != nil {
		httpx.WriteError(w, err)
		return
	}
	status, body, err = h.call(r.Context(), r, http.MethodPost, h.core+"/api/v1/quizzes", auth, "application/json", payload)
	if err != nil {
		httpx.WriteError(w, errDown)
		return
	}
	var out map[string]any
	if status < 300 && json.Unmarshal(body, &out) == nil && out != nil {
		out["truncated"] = truncated
		httpx.WriteJSON(w, status, out)
		return
	}
	writeRaw(w, status, body)
}

func (h *Handler) convert(ctx context.Context, pdf []byte) (string, error) {
	select {
	case h.slots <- struct{}{}:
		defer func() { <-h.slots }()
	case <-ctx.Done():
		return "", errDown
	}
	status, body, err := h.call(ctx, nil, http.MethodPost, h.converter, "", "application/pdf", pdf)
	switch {
	case err != nil || status >= http.StatusInternalServerError:
		return "", errDown
	case status != http.StatusOK:
		return "", errUnreadable
	}
	text := strings.TrimSpace(strings.ToValidUTF8(string(body), ""))
	if utf8.RuneCountInString(text) < minChars {
		return "", errUnreadable
	}
	return text, nil
}

// call memanggil url. Bila in tidak nil, panggilan dianggap ke core dan kunci klien dari in ditandatangani.
func (h *Handler) call(ctx context.Context, in *http.Request, method, url, auth, contentType string, body []byte) (int, []byte, error) {
	req, err := http.NewRequestWithContext(ctx, method, url, bytes.NewReader(body))
	if err != nil {
		return 0, nil, err
	}
	if id := httpx.RequestIDFrom(ctx); id != "" {
		req.Header.Set("X-Request-ID", id)
	}
	if auth != "" {
		req.Header.Set("Authorization", auth)
	}
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}
	if in != nil {
		h.sign.Sign(req, in)
	}
	resp, err := h.client.Do(req) //nolint:gosec // alamat berasal dari konfigurasi, bukan dari pengguna
	if err != nil {
		return 0, nil, err
	}
	defer func() { _ = resp.Body.Close() }()
	b, err := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	return resp.StatusCode, b, err
}

func writeRaw(w http.ResponseWriter, status int, body []byte) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.WriteHeader(status)
	_, _ = w.Write(body) //nolint:gosec // badan JSON dari core milik sendiri
}
