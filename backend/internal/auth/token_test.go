package auth

import (
	"testing"
	"time"
)

func TestTokenRoundTrip(t *testing.T) {
	exp := time.Now().Add(time.Hour)
	token, err := Sign("Ana", RoleStaff, "secret", exp)
	if err != nil {
		t.Fatal(err)
	}
	got, err := Parse(token, "secret", time.Now())
	if err != nil {
		t.Fatal(err)
	}
	if got.Username != "Ana" || got.Role != RoleStaff {
		t.Fatalf("%+v", got)
	}
	if _, err := Parse(token, "otra", time.Now()); err == nil {
		t.Fatal("otra clave debía fallar")
	}
	if _, err := Parse(token, "secret", exp.Add(time.Second)); err == nil {
		t.Fatal("vencido debía fallar")
	}
}
