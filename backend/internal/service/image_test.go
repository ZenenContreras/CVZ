package service

import "testing"

func TestImageExt(t *testing.T) {
	if imageExt([]byte{0xFF, 0xD8, 0xFF, 0x00}) != "jpg" {
		t.Fatal("jpeg")
	}
	if imageExt([]byte{0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A}) != "png" {
		t.Fatal("png")
	}
	webp := append([]byte("RIFF"), 0, 0, 0, 0)
	webp = append(webp, []byte("WEBP")...)
	if imageExt(webp) != "webp" {
		t.Fatal("webp")
	}
	if imageExt([]byte("GIF89a")) != "" {
		t.Fatal("gif should be rejected")
	}
}

func TestLikePatternEscapes(t *testing.T) {
	if got := LikePattern(`100%_a`); got != `%100\%\_a%` {
		t.Fatalf("%q", got)
	}
	if LikePattern("") != "" {
		t.Fatal("empty")
	}
}

func TestCleanCode(t *testing.T) {
	got, err := cleanCode("  00123 ")
	if err != nil || got != "00123" {
		t.Fatalf("%q %v", got, err)
	}
	if _, err := cleanCode("linea\n"); err == nil {
		t.Fatal("newline should fail")
	}
}
