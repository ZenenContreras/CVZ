package service

import "testing"

func TestLikePattern(t *testing.T) {
	if got := LikePattern(""); got != "" {
		t.Fatalf("vacío: %q", got)
	}
	if got := LikePattern(`100%`); got != `%100\%%` {
		t.Fatalf("porcentaje: %q", got)
	}
	if got := LikePattern(`a_b`); got != `%a\_b%` {
		t.Fatalf("guion bajo: %q", got)
	}
}

func TestLikePatterns(t *testing.T) {
	if got := LikePatterns(""); len(got) != 0 {
		t.Fatalf("vacío: %q", got)
	}
	got := LikePatterns("Colores eterna")
	if len(got) != 2 || got[0] != `%Colores%` || got[1] != `%eterna%` {
		t.Fatalf("palabras: %q", got)
	}
}

func TestNormalizeQuery(t *testing.T) {
	got, err := NormalizeQuery("  martillo  ")
	if err != nil || got != "martillo" {
		t.Fatalf("got %q %v", got, err)
	}
	if _, err := NormalizeQuery(stringsOf(81)); err == nil {
		t.Fatal("debía rechazar 81 caracteres")
	}
}

func stringsOf(n int) string {
	b := make([]byte, n)
	for i := range b {
		b[i] = 'a'
	}
	return string(b)
}
