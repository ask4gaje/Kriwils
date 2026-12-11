package httpx

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"net"
	"net/http"
	"net/netip"
)

const (
	headerClientKey    = "X-Client-Key"
	headerClientKeySig = "X-Client-Key-Sig"
)

// ClientKey mengembalikan kunci klien nyata: IPv4 apa adanya, IPv6 dipotong ke /64 supaya
// satu pelanggan dengan banyak alamat tidak mendapat banyak jatah.
func ClientKey(r *http.Request, trusted []*net.IPNet) string {
	raw := ClientIP(r, trusted)
	addr, err := netip.ParseAddr(raw)
	if err != nil {
		return raw
	}
	if addr.Is4In6() {
		addr = addr.Unmap()
	}
	if addr.Is4() {
		return addr.String()
	}
	p, err := addr.Prefix(64)
	if err != nil {
		return raw
	}
	return p.Masked().Addr().String()
}

// SignClientKey menghitung base64url tanpa padding dari HMAC-SHA256(secret, key).
func SignClientKey(secret []byte, key string) string {
	m := hmac.New(sha256.New, secret)
	m.Write([]byte(key))
	return base64.RawURLEncoding.EncodeToString(m.Sum(nil))
}

// CoreSigner menandatangani kunci klien pada setiap permintaan keluar ke core konteks sendiri.
// Tanpa rahasia, header kunci dibuang supaya klien tidak bisa menyelipkannya lewat proksi.
// shortcut: tanpa timestamp, pemutaran ulang hanya mengulang kunci klien yang sama dan lewat TLS, naikkan bila perlu.
type CoreSigner struct {
	Secret  []byte
	Trusted []*net.IPNet
}

// Sign menulis X-Client-Key dan X-Client-Key-Sig ke permintaan keluar out, berdasarkan permintaan masuk in.
func (s CoreSigner) Sign(out, in *http.Request) {
	out.Header.Del(headerClientKey)
	out.Header.Del(headerClientKeySig)
	if len(s.Secret) == 0 {
		return
	}
	key := ClientKey(in, s.Trusted)
	out.Header.Set(headerClientKey, key)
	out.Header.Set(headerClientKeySig, SignClientKey(s.Secret, key))
}
