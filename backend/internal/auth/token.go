package auth

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"errors"
	"strconv"
	"strings"
	"time"
)

const (
	RoleOwner = "owner"
	RoleStaff = "staff"
)

type Actor struct {
	Username string
	Role     string
}

type actorKey struct{}

func WithActor(ctx context.Context, a Actor) context.Context {
	return context.WithValue(ctx, actorKey{}, a)
}

func From(ctx context.Context) (Actor, bool) {
	a, ok := ctx.Value(actorKey{}).(Actor)
	return a, ok && a.Username != "" && (a.Role == RoleOwner || a.Role == RoleStaff)
}

func Sign(user, role, secret string, exp time.Time) (string, error) {
	if secret == "" || user == "" || (role != RoleOwner && role != RoleStaff) {
		return "", errors.New("token")
	}
	payload := base64.RawURLEncoding.EncodeToString([]byte(user)) + "." + role + "." + strconv.FormatInt(exp.Unix(), 10)
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(payload))
	return payload + "." + base64.RawURLEncoding.EncodeToString(mac.Sum(nil)), nil
}

func Parse(token, secret string, now time.Time) (Actor, error) {
	if secret == "" {
		return Actor{}, errors.New("token")
	}
	parts := strings.Split(token, ".")
	if len(parts) != 4 || (parts[1] != RoleOwner && parts[1] != RoleStaff) {
		return Actor{}, errors.New("token")
	}
	payload := parts[0] + "." + parts[1] + "." + parts[2]
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(payload))
	got, err := base64.RawURLEncoding.DecodeString(parts[3])
	if err != nil {
		return Actor{}, errors.New("token")
	}
	want := mac.Sum(nil)
	if len(got) != len(want) || subtle.ConstantTimeCompare(got, want) != 1 {
		return Actor{}, errors.New("token")
	}
	exp, err := strconv.ParseInt(parts[2], 10, 64)
	if err != nil || now.Unix() > exp {
		return Actor{}, errors.New("token")
	}
	user, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil || len(user) == 0 {
		return Actor{}, errors.New("token")
	}
	return Actor{Username: string(user), Role: parts[1]}, nil
}
