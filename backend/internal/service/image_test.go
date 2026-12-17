package service

import (
	"bytes"
	"image"
	"image/color"
	"image/png"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"

	xwebp "golang.org/x/image/webp"
)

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

func TestNormalizeImageSquareWebP(t *testing.T) {
	src := image.NewNRGBA(image.Rect(0, 0, 8, 4))
	src.Set(0, 0, color.RGBA{R: 255, A: 255})
	var buf bytes.Buffer
	if err := png.Encode(&buf, src); err != nil {
		t.Fatal(err)
	}
	out, ready, err := NormalizeImage(buf.Bytes())
	if err != nil || ready {
		t.Fatal(err, ready)
	}
	if imageExt(out) != "webp" {
		t.Fatal(imageExt(out))
	}
	img, err := xwebp.Decode(bytes.NewReader(out))
	if err != nil {
		t.Fatal(err)
	}
	b := img.Bounds()
	if b.Dx() != b.Dy() || b.Dx() != 4 {
		t.Fatalf("%v", b)
	}

	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "10.jpg"), []byte("old"), 0o644); err != nil {
		t.Fatal(err)
	}
	public, final, err := (&Admin{images: dir}).writeImageFile("10", bytes.NewReader(buf.Bytes()))
	if err != nil {
		t.Fatal(err)
	}
	const prefix = "/imagenes/10.webp?v="
	if !strings.HasPrefix(public, prefix) || final != filepath.Join(dir, "10.webp") {
		t.Fatalf("%s %s", public, final)
	}
	if _, err := strconv.ParseInt(strings.TrimPrefix(public, prefix), 10, 64); err != nil {
		t.Fatal(public)
	}
	if _, err := os.Stat(filepath.Join(dir, "10.jpg")); !os.IsNotExist(err) {
		t.Fatal("jpg")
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
