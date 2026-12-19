package service

import (
	"strings"
	"unicode/utf8"

	"github.com/ZenenContreras/CVZ/backend/internal/model"
)

func NormalizeQuery(raw string) (string, error) {
	raw = strings.TrimSpace(raw)
	if utf8.RuneCountInString(raw) > 80 {
		return "", &model.StatusError{Status: 400, Msg: "La búsqueda es demasiado larga."}
	}
	return raw, nil
}

func LikePattern(query string) string {
	if query == "" {
		return ""
	}
	var b strings.Builder
	b.WriteByte('%')
	for _, r := range query {
		if r == '%' || r == '_' || r == '\\' {
			b.WriteByte('\\')
		}
		b.WriteRune(r)
	}
	b.WriteByte('%')
	return b.String()
}

func LikePatterns(query string) []string {
	if query == "" {
		return []string{}
	}
	words := strings.Fields(query)
	out := make([]string, 0, len(words))
	for _, word := range words {
		out = append(out, LikePattern(word))
	}
	return out
}
