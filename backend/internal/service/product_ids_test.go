package service

import (
	"strconv"
	"strings"
	"testing"

	"github.com/ZenenContreras/CVZ/backend/internal/model"
)

func TestParseProductIDs(t *testing.T) {
	ids, err := ParseProductIDs("1, 2,2, 3")
	if err != nil {
		t.Fatal(err)
	}
	if len(ids) != 3 || ids[0] != 1 || ids[1] != 2 || ids[2] != 3 {
		t.Fatalf("got %#v", ids)
	}

	many := make([]string, 51)
	for i := range many {
		many[i] = strconv.Itoa(i + 1)
	}
	cases := []struct {
		raw string
		msg string
	}{
		{"", "Indica al menos un producto."},
		{"  ,  ", "Indica al menos un producto."},
		{"0", "Los identificadores no son válidos."},
		{"-1", "Los identificadores no son válidos."},
		{"a", "Los identificadores no son válidos."},
		{strings.Join(many, ","), "Demasiados productos."},
	}
	for _, tc := range cases {
		_, err := ParseProductIDs(tc.raw)
		se, ok := err.(*model.StatusError)
		if !ok || se.Msg != tc.msg {
			t.Fatalf("%q: got %v, want %q", tc.raw, err, tc.msg)
		}
	}
}
