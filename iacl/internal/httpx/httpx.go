// Package httpx berisi format galat dan format respons yang dipakai lapisan integrasi.
package httpx

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
)

// Detail menunjuk satu kolom masukan yang bermasalah.
type Detail struct {
	Field string `json:"field,omitempty"`
	Issue string `json:"issue"`
}

// Error adalah galat yang dipetakan ke satu respons HTTP.
type Error struct {
	Status  int
	Code    string
	Message string
	Details []Detail
}

func (e *Error) Error() string { return e.Code + ": " + e.Message }

// Errf membuat Error baru dengan status, kode, pesan, dan detail yang diberikan.
func Errf(status int, code, msg string, details ...Detail) *Error {
	return &Error{Status: status, Code: code, Message: msg, Details: details}
}

// WriteError menulis format galat baku. Galat tak dikenal menjadi 500 generik.
func WriteError(w http.ResponseWriter, err error) {
	var e *Error
	if !errors.As(err, &e) {
		slog.Error("unhandled error", "err", err.Error())
		e = Errf(http.StatusInternalServerError, "internal", "Terjadi kesalahan di server")
	}
	inner := map[string]any{"code": e.Code, "message": e.Message}
	if len(e.Details) > 0 {
		inner["details"] = e.Details
	}
	WriteJSON(w, e.Status, map[string]any{"error": inner})
}

// Meta menjelaskan hasil yang parsial atau basi.
type Meta struct {
	Partial     bool     `json:"partial"`
	Unavailable []string `json:"unavailable"`
	Stale       bool     `json:"stale"`
	RequestID   string   `json:"request_id,omitempty"`
}

// WriteData menulis respons hasil orkestrasi dengan format data dan meta.
func WriteData(w http.ResponseWriter, status int, data any, meta Meta) {
	if meta.Unavailable == nil {
		meta.Unavailable = []string{}
	}
	WriteJSON(w, status, map[string]any{"data": data, "meta": meta})
}

// CORS mengizinkan pemanggilan lintas origin. Aplikasi mobile sungguhan tidak
// terkena aturan CORS sama sekali (itu murni batasan browser), tapi mengizinkannya
// di sini membuat IL juga bisa diuji langsung dari pratinjau web dan dari
// perkakas browser lain tanpa membedakan jalur produksi.
func CORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type, X-API-Key, X-Request-ID")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

// WriteJSON menulis v sebagai JSON dengan status yang diberikan.
func WriteJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
