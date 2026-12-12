package service

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"os"
	"path/filepath"

	"github.com/ZenenContreras/CVZ/backend/internal/model"
)

// shortcut: 2 MB por foto, subir el tope si las fotos del almacén no caben.
const maxImage = 2 << 20

func imageExt(head []byte) string {
	if len(head) >= 3 && head[0] == 0xFF && head[1] == 0xD8 && head[2] == 0xFF {
		return "jpg"
	}
	if len(head) >= 8 && bytes.Equal(head[:8], []byte{0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A}) {
		return "png"
	}
	if len(head) >= 12 && bytes.Equal(head[:4], []byte("RIFF")) && bytes.Equal(head[8:12], []byte("WEBP")) {
		return "webp"
	}
	return ""
}

func (s *Admin) SaveImage(ctx context.Context, id int64, r io.Reader) (string, error) {
	if id < 1 {
		return "", model.ErrNotFound
	}
	if s.images == "" {
		return "", &model.StatusError{Status: 500, Msg: "Error interno."}
	}
	buf, err := io.ReadAll(io.LimitReader(r, maxImage+1))
	if err != nil {
		return "", err
	}
	if len(buf) > maxImage {
		return "", &model.StatusError{Status: 413, Msg: "La imagen pesa más de 2 MB."}
	}
	ext := imageExt(buf)
	if ext == "" {
		return "", &model.StatusError{Status: 400, Msg: "La imagen tiene que ser JPEG, PNG o WebP."}
	}
	if err := os.MkdirAll(s.images, 0o755); err != nil {
		return "", err
	}
	name := fmt.Sprintf("%d.%s", id, ext)
	final := filepath.Join(s.images, name)
	tmp, err := os.CreateTemp(s.images, "upload-*")
	if err != nil {
		return "", err
	}
	tmpName := tmp.Name()
	if _, err := tmp.Write(buf); err != nil {
		tmp.Close()
		os.Remove(tmpName)
		return "", err
	}
	if err := tmp.Close(); err != nil {
		os.Remove(tmpName)
		return "", err
	}
	if err := os.Rename(tmpName, final); err != nil {
		os.Remove(tmpName)
		return "", err
	}
	for _, other := range []string{"jpg", "png", "webp"} {
		if other == ext {
			continue
		}
		os.Remove(filepath.Join(s.images, fmt.Sprintf("%d.%s", id, other)))
	}
	public := "/imagenes/" + name
	if err := s.store.SetProductImage(ctx, id, public); err != nil {
		os.Remove(final)
		return "", err
	}
	return public, nil
}
