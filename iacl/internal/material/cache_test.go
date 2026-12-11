package material

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestCacheMenggabungPermintaanSerentak(t *testing.T) {
	c := newCache()
	var calls atomic.Int32
	load := func() (any, error) {
		calls.Add(1)
		time.Sleep(50 * time.Millisecond)
		return "isi", nil
	}
	var wg sync.WaitGroup
	for range 10 {
		wg.Go(func() {
			if _, _, err := c.get(context.Background(), "kunci", time.Minute, time.Hour, load); err != nil {
				t.Error(err)
			}
		})
	}
	wg.Wait()
	if n := calls.Load(); n != 1 {
		t.Fatalf("upstream dipanggil %d kali, harus 1", n)
	}
}

func TestCacheBerbatasJumlahEntri(t *testing.T) {
	c := &cache{m: map[string]entry{}, max: 3}
	for i := range 20 {
		key := string(rune('a' + i))
		if _, _, err := c.get(context.Background(), key, time.Minute, time.Hour, func() (any, error) { return i, nil }); err != nil {
			t.Fatal(err)
		}
	}
	if len(c.m) > 3 {
		t.Fatalf("jumlah entri %d melewati batas 3", len(c.m))
	}
}

func TestCacheMenyajikanBasiSaatUpstreamGagal(t *testing.T) {
	c := newCache()
	if _, _, err := c.get(context.Background(), "k", 0, time.Hour, func() (any, error) { return "lama", nil }); err != nil {
		t.Fatal(err)
	}
	v, stale, err := c.get(context.Background(), "k", 0, time.Hour, func() (any, error) { return nil, errors.New("gagal") })
	if err != nil || !stale || v != "lama" {
		t.Fatalf("harus menyajikan basi: v=%v stale=%v err=%v", v, stale, err)
	}
	_, _, err = c.get(context.Background(), "nf", 0, time.Hour, func() (any, error) { return nil, errors.New("x") })
	if err == nil {
		t.Fatal("kunci tanpa entri harus mengembalikan galat")
	}
}
