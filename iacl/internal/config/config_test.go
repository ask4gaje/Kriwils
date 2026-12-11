package config

import (
	"bytes"
	"testing"
)

func TestLoadIlCoreHMACKey(t *testing.T) {
	setBase(t)
	t.Setenv("IL_CORE_HMAC_KEY", "AQID")
	if _, err := Load(); err == nil {
		t.Fatal("kunci selain 32 byte harus ditolak")
	}
	t.Setenv("IL_CORE_HMAC_KEY", "")
	c, err := Load()
	if err != nil || c.CoreHMACKey != nil {
		t.Fatalf("kosong harus mematikan fitur: %v, %v", err, c.CoreHMACKey)
	}
	t.Setenv("IL_CORE_HMAC_KEY", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")
	c, err = Load()
	if err != nil || !bytes.Equal(c.CoreHMACKey, make([]byte, 32)) {
		t.Fatalf("kunci 32 byte harus diterima: %v", err)
	}
}

func setBase(t *testing.T) {
	t.Helper()
	t.Setenv("CORE_BASE_URL", "http://core")
	t.Setenv("UPSTREAM_HEALTH_BASE_URL", "http://health")
	t.Setenv("UPSTREAM_TOURISM_BASE_URL", "http://tourism")
}
