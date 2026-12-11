package httpx

import (
	"compress/gzip"
	"io"
	"net/http"
	"strings"
	"sync"
)

// compressMin adalah ambang gzip: respons di atas 1 KiB saja yang dikompresi.
const compressMin = 1 << 10

var gzipPool = sync.Pool{New: func() any { return gzip.NewWriter(io.Discard) }}

// Compress memampatkan respons dengan gzip bila klien menerimanya dan badan melewati 1 KiB.
// Respons yang sudah ber-Content-Encoding (misalnya dari core lewat proksi), 204, dan 304
// dilewatkan apa adanya supaya tidak dikompresi dua kali.
func Compress(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Add("Vary", "Accept-Encoding")
		cw := &compressWriter{
			ResponseWriter: w,
			gzipOK:         strings.Contains(strings.ToLower(r.Header.Get("Accept-Encoding")), "gzip"),
		}
		defer cw.close()
		next.ServeHTTP(cw, r)
	})
}

// compressWriter menahan badan sampai jelas di atas atau di bawah ambang 1 KiB.
type compressWriter struct {
	http.ResponseWriter
	gzipOK bool
	status int    // 0 berarti belum ditetapkan oleh handler
	buf    []byte // badan yang ditahan sebelum keputusan
	sent   bool   // header sudah dikirim ke penulis asli
	gz     *gzip.Writer
}

// Unwrap membuat http.ResponseController tetap bisa mengatur tenggat baca dan tulis.
func (cw *compressWriter) Unwrap() http.ResponseWriter { return cw.ResponseWriter }

func (cw *compressWriter) WriteHeader(code int) {
	if code >= 100 && code < 200 { // informasi sementara, belum final
		cw.ResponseWriter.WriteHeader(code)
		return
	}
	if cw.status != 0 {
		return
	}
	cw.status = code
	if code == http.StatusNoContent || code == http.StatusNotModified || !cw.gzipOK || cw.Header().Get("Content-Encoding") != "" {
		_ = cw.sendPlain() // galat tulis ke klien tidak bisa dilaporkan dari WriteHeader
	}
}

func (cw *compressWriter) Write(b []byte) (int, error) {
	if cw.gz != nil {
		return cw.gz.Write(b)
	}
	if cw.sent {
		return cw.ResponseWriter.Write(b)
	}
	cw.buf = append(cw.buf, b...)
	if !cw.gzipOK || cw.Header().Get("Content-Encoding") != "" {
		if err := cw.sendPlain(); err != nil {
			return 0, err
		}
		return len(b), nil
	}
	if len(cw.buf) > compressMin {
		if err := cw.startGzip(); err != nil {
			return 0, err
		}
	}
	return len(b), nil
}

// Flush menyiram data yang sudah diputuskan. Badan yang masih ditahan menunggu keputusan.
func (cw *compressWriter) Flush() {
	if cw.gz != nil {
		_ = cw.gz.Flush()
	}
	if cw.sent {
		_ = http.NewResponseController(cw.ResponseWriter).Flush()
	}
}

// sendPlain mengirim header dan badan yang ditahan tanpa kompresi.
func (cw *compressWriter) sendPlain() error {
	if cw.sent {
		return nil
	}
	cw.sent = true
	if cw.status == 0 {
		cw.status = http.StatusOK
	}
	cw.ResponseWriter.WriteHeader(cw.status)
	if len(cw.buf) == 0 {
		return nil
	}
	_, err := cw.ResponseWriter.Write(cw.buf)
	cw.buf = nil
	return err
}

// startGzip mengirim header ber-gzip lalu menulis badan yang ditahan ke penulis gzip.
func (cw *compressWriter) startGzip() error {
	cw.Header().Set("Content-Encoding", "gzip")
	cw.Header().Del("Content-Length") // panjang badan asli tidak berlaku untuk badan terkompresi
	if cw.status == 0 {
		cw.status = http.StatusOK
	}
	cw.ResponseWriter.WriteHeader(cw.status)
	cw.sent = true
	cw.gz = gzipPool.Get().(*gzip.Writer)
	cw.gz.Reset(cw.ResponseWriter)
	_, err := cw.gz.Write(cw.buf)
	cw.buf = nil
	return err
}

// close menutup penulis gzip dan mengembalikannya ke kolam, atau mengirim badan kecil apa adanya.
func (cw *compressWriter) close() {
	if cw.gz != nil {
		_ = cw.gz.Close()
		cw.gz.Reset(io.Discard)
		gzipPool.Put(cw.gz)
		cw.gz = nil
		return
	}
	_ = cw.sendPlain()
}
