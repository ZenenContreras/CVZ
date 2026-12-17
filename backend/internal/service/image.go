package service

import (
	"bytes"
	"context"
	"fmt"
	"image"
	"image/draw"
	"image/jpeg"
	"image/png"
	"io"
	"os"
	"path/filepath"
	"strconv"
	"time"

	"github.com/ZenenContreras/CVZ/backend/internal/model"
	"github.com/chai2010/webp"
	xdraw "golang.org/x/image/draw"
	xwebp "golang.org/x/image/webp"
)

// shortcut: 2 MB por foto, subir el tope si las fotos del almacén no caben.
const maxImage = 2 << 20

// shortcut: 1200 px y calidad 80, subir el lado si la ficha se ve blanda.
const imageSide = 1200
const webpQuality float32 = 80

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
	public, final, err := s.writeImageFile(fmt.Sprintf("%d", id), r)
	if err != nil {
		return "", err
	}
	if err := s.store.SetProductImage(ctx, id, public); err != nil {
		os.Remove(final)
		return "", err
	}
	s.bumpProduct(ctx, id)
	if product, err := s.store.ProductByID(ctx, id); err == nil {
		s.note(ctx, "editó", "foto", id, labeled(product.Code, product.Name))
	}
	return public, nil
}

func (s *Admin) SaveVariantImage(ctx context.Context, productID, variantID int64, r io.Reader) (string, error) {
	if productID < 1 || variantID < 1 {
		return "", model.ErrNotFound
	}
	variant, err := s.store.VariantByID(ctx, productID, variantID)
	if err != nil {
		return "", err
	}
	public, final, err := s.writeImageFile(fmt.Sprintf("v%d", variantID), r)
	if err != nil {
		return "", err
	}
	if err := s.store.SetVariantImage(ctx, variantID, public); err != nil {
		os.Remove(final)
		return "", err
	}
	s.bumpProduct(ctx, productID)
	label := variant.Name
	if product, err := s.store.ProductByID(ctx, productID); err == nil {
		label = labeled(product.Code, variant.Name)
	}
	s.note(ctx, "editó", "foto", variantID, label)
	return public, nil
}

func (s *Admin) ClearProductImage(ctx context.Context, id int64) error {
	if id < 1 {
		return model.ErrNotFound
	}
	if err := s.store.SetProductImage(ctx, id, ""); err != nil {
		return err
	}
	s.removeImageStem(fmt.Sprintf("%d", id))
	s.bumpProduct(ctx, id)
	if product, err := s.store.ProductByID(ctx, id); err == nil {
		s.note(ctx, "editó", "foto", id, labeled(product.Code, product.Name))
	}
	return nil
}

func (s *Admin) ClearVariantImage(ctx context.Context, productID, variantID int64) error {
	if productID < 1 || variantID < 1 {
		return model.ErrNotFound
	}
	variant, err := s.store.VariantByID(ctx, productID, variantID)
	if err != nil {
		return err
	}
	if err := s.store.SetVariantImage(ctx, variantID, ""); err != nil {
		return err
	}
	s.removeImageStem(fmt.Sprintf("v%d", variantID))
	s.bumpProduct(ctx, productID)
	label := variant.Name
	if product, err := s.store.ProductByID(ctx, productID); err == nil {
		label = labeled(product.Code, variant.Name)
	}
	s.note(ctx, "editó", "foto", variantID, label)
	return nil
}

func (s *Admin) removeImageStem(stem string) {
	if s.images == "" {
		return
	}
	for _, ext := range []string{"jpg", "png", "webp"} {
		os.Remove(filepath.Join(s.images, stem+"."+ext))
	}
}

func (s *Admin) writeImageFile(stem string, r io.Reader) (public, final string, err error) {
	if s.images == "" {
		return "", "", &model.StatusError{Status: 500, Msg: "Error interno."}
	}
	buf, err := io.ReadAll(io.LimitReader(r, maxImage+1))
	if err != nil {
		return "", "", err
	}
	if len(buf) > maxImage {
		return "", "", &model.StatusError{Status: 413, Msg: "La imagen pesa más de 2 MB."}
	}
	out, _, err := NormalizeImage(buf)
	if err != nil {
		return "", "", err
	}
	public, final, err = WriteWebP(s.images, stem, out)
	if err != nil {
		return "", "", err
	}
	os.Remove(filepath.Join(s.images, stem+".jpg"))
	os.Remove(filepath.Join(s.images, stem+".png"))
	// El archivo sigue siendo uno; ?v= evita que el navegador sirva la foto anterior.
	return public + "?v=" + strconv.FormatInt(time.Now().UnixMilli(), 10), final, nil
}

// NormalizeImage recorta al centro a cuadrado y, si hace falta, codifica WebP.
// ready es true cuando buf ya es WebP cuadrado de a lo sumo imageSide.
func NormalizeImage(buf []byte) ([]byte, bool, error) {
	ext := imageExt(buf)
	if ext == "" {
		return nil, false, &model.StatusError{Status: 400, Msg: "La imagen tiene que ser JPEG, PNG o WebP."}
	}
	img, err := decodeImage(ext, buf)
	if err != nil {
		return nil, false, &model.StatusError{Status: 400, Msg: "La imagen tiene que ser JPEG, PNG o WebP."}
	}
	b := img.Bounds()
	if ext == "webp" && b.Dx() == b.Dy() && b.Dx() <= imageSide {
		return buf, true, nil
	}
	out, err := encodeWebP(fitSquare(img))
	if err != nil {
		return nil, false, err
	}
	return out, false, nil
}

func decodeImage(ext string, buf []byte) (image.Image, error) {
	r := bytes.NewReader(buf)
	switch ext {
	case "jpg":
		return jpeg.Decode(r)
	case "png":
		return png.Decode(r)
	case "webp":
		return xwebp.Decode(r)
	default:
		return nil, fmt.Errorf("formato")
	}
}

func fitSquare(src image.Image) image.Image {
	b := src.Bounds()
	w, h := b.Dx(), b.Dy()
	side := w
	if h < side {
		side = h
	}
	x0 := b.Min.X + (w-side)/2
	y0 := b.Min.Y + (h-side)/2
	square := src
	if side != w || side != h {
		crop := image.Rect(x0, y0, x0+side, y0+side)
		if s, ok := src.(interface {
			SubImage(image.Rectangle) image.Image
		}); ok {
			square = s.SubImage(crop)
		} else {
			dst := image.NewNRGBA(image.Rect(0, 0, side, side))
			draw.Draw(dst, dst.Bounds(), src, image.Point{X: x0, Y: y0}, draw.Src)
			square = dst
		}
	}
	sb := square.Bounds()
	if sb.Dx() <= imageSide {
		return square
	}
	dst := image.NewNRGBA(image.Rect(0, 0, imageSide, imageSide))
	xdraw.ApproxBiLinear.Scale(dst, dst.Bounds(), square, sb, draw.Src, nil)
	return dst
}

func encodeWebP(img image.Image) ([]byte, error) {
	var buf bytes.Buffer
	if err := webp.Encode(&buf, img, &webp.Options{Quality: webpQuality}); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

// WriteWebP guarda stem.webp. El que llama borra el jpg o png anterior.
func WriteWebP(dir, stem string, data []byte) (public, final string, err error) {
	if dir == "" {
		return "", "", &model.StatusError{Status: 500, Msg: "Error interno."}
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", "", err
	}
	name := stem + ".webp"
	final = filepath.Join(dir, name)
	tmp, err := os.CreateTemp(dir, "upload-*")
	if err != nil {
		return "", "", err
	}
	tmpName := tmp.Name()
	if _, err := tmp.Write(data); err != nil {
		tmp.Close()
		os.Remove(tmpName)
		return "", "", err
	}
	if err := tmp.Close(); err != nil {
		os.Remove(tmpName)
		return "", "", err
	}
	if err := os.Rename(tmpName, final); err != nil {
		os.Remove(tmpName)
		return "", "", err
	}
	return "/imagenes/" + name, final, nil
}
