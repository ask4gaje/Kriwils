package httpx

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestSignClientKeyKonsistenDenganVektorTetap(t *testing.T) {
	// Vektor ini sama dengan uji di core, supaya IL dan core menghitung tanda tangan yang sama.
	got := SignClientKey(make([]byte, 32), "203.0.113.9")
	if got != "rrqJOT0nylWRlxOdOuSw_-pNpY-yVJwjnjtMf1rDxFA" {
		t.Fatalf("tanda tangan tidak sesuai vektor tetap: %q", got)
	}
}

func TestClientKeyIPv6DipotongKe64(t *testing.T) {
	r := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/", nil)
	r.RemoteAddr = "[2001:db8:1:2:3:4:5:6]:443"
	if got := ClientKey(r, nil); got != "2001:db8:1:2::" {
		t.Fatalf("IPv6 harus dipotong ke /64, dapat %q", got)
	}
}

func TestClientKeyIPv4ApaAdanya(t *testing.T) {
	trusted, _ := ParseCIDRs("10.0.0.0/8")
	r := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/", nil)
	r.RemoteAddr = "10.1.2.3:5555"
	r.Header.Set("CF-Connecting-IP", "203.0.113.9")
	if got := ClientKey(r, trusted); got != "203.0.113.9" {
		t.Fatalf("IPv4 dari proksi tepercaya harus apa adanya, dapat %q", got)
	}
}

func TestCoreSignerMenulisKunciBertandatangan(t *testing.T) {
	secret := make([]byte, 32)
	in := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/", nil)
	in.RemoteAddr = "203.0.113.9:4000"
	in.Header.Set("X-Client-Key", "palsu")
	in.Header.Set("X-Client-Key-Sig", "palsu")

	out := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/", nil)
	out.Header = in.Header.Clone()
	CoreSigner{Secret: secret}.Sign(out, in)
	if out.Header.Get("X-Client-Key") != "203.0.113.9" ||
		out.Header.Get("X-Client-Key-Sig") != "rrqJOT0nylWRlxOdOuSw_-pNpY-yVJwjnjtMf1rDxFA" {
		t.Fatalf("kunci klien atau tanda tangan salah: %v", out.Header)
	}

	off := httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/", nil)
	off.Header = in.Header.Clone()
	CoreSigner{}.Sign(off, in)
	if off.Header.Get("X-Client-Key") != "" || off.Header.Get("X-Client-Key-Sig") != "" {
		t.Fatalf("tanpa rahasia, header kunci harus dibuang: %v", off.Header)
	}
}
