package repository

import (
	"context"
	"errors"
	"time"

	"github.com/ZenenContreras/CVZ/backend/internal/model"
	"github.com/ZenenContreras/CVZ/backend/internal/service"
	"github.com/jackc/pgx/v5"
)

func (r *Catalog) StaffByUsername(ctx context.Context, username string) (service.StaffLogin, error) {
	var row service.StaffLogin
	err := r.pool.QueryRow(ctx, `
		SELECT id, username, password_hash
		FROM staff
		WHERE username = $1
	`, username).Scan(&row.ID, &row.Username, &row.PasswordHash)
	if errors.Is(err, pgx.ErrNoRows) {
		return service.StaffLogin{}, model.ErrNotFound
	}
	return row, err
}

func (r *Catalog) ListStaff(ctx context.Context) ([]service.StaffAccount, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT id, username, created_at
		FROM staff
		ORDER BY username, id
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []service.StaffAccount{}
	for rows.Next() {
		var row service.StaffAccount
		if err := rows.Scan(&row.ID, &row.Username, &row.CreatedAt); err != nil {
			return nil, err
		}
		out = append(out, row)
	}
	return out, rows.Err()
}

func (r *Catalog) InsertStaff(ctx context.Context, username, hash string) (service.StaffAccount, error) {
	var row service.StaffAccount
	err := r.pool.QueryRow(ctx, `
		INSERT INTO staff (username, password_hash)
		VALUES ($1, $2)
		RETURNING id, username, created_at
	`, username, hash).Scan(&row.ID, &row.Username, &row.CreatedAt)
	return row, err
}

func (r *Catalog) UpdateStaffPassword(ctx context.Context, id int64, hash string) error {
	tag, err := r.pool.Exec(ctx, `UPDATE staff SET password_hash = $2 WHERE id = $1`, id, hash)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return model.ErrNotFound
	}
	return nil
}

func (r *Catalog) DeleteStaff(ctx context.Context, id int64) error {
	tag, err := r.pool.Exec(ctx, `DELETE FROM staff WHERE id = $1`, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return model.ErrNotFound
	}
	return nil
}

func (r *Catalog) InsertAudit(ctx context.Context, row service.AuditRow) error {
	_, err := r.pool.Exec(ctx, `
		INSERT INTO audit_log (actor, role, action, entity, entity_id, label)
		VALUES ($1, $2, $3, $4, $5, $6)
	`, row.Actor, row.Role, row.Action, row.Entity, row.EntityID, row.Label)
	return err
}

func (r *Catalog) ListAudit(ctx context.Context, limit, offset int) ([]service.AuditEntry, int, error) {
	var total int
	if err := r.pool.QueryRow(ctx, `SELECT count(*) FROM audit_log`).Scan(&total); err != nil {
		return nil, 0, err
	}
	rows, err := r.pool.Query(ctx, `
		SELECT id, actor, role, action, entity, entity_id, label, created_at
		FROM audit_log
		ORDER BY created_at DESC, id DESC
		LIMIT $1 OFFSET $2
	`, limit, offset)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()
	out := []service.AuditEntry{}
	for rows.Next() {
		var row service.AuditEntry
		if err := rows.Scan(&row.ID, &row.Actor, &row.Role, &row.Action, &row.Entity, &row.EntityID, &row.Label, &row.CreatedAt); err != nil {
			return nil, 0, err
		}
		out = append(out, row)
	}
	return out, total, rows.Err()
}

func (r *Catalog) RecordVisit(ctx context.Context, visitor string) error {
	// shortcut: borrar visitas de más de 90 días en cada hit; si el tráfico crece, moverlo a un cron.
	if _, err := r.pool.Exec(ctx, `
		DELETE FROM daily_visitors
		WHERE day < (timezone('America/Bogota', now()))::date - 90
	`); err != nil {
		return err
	}
	if _, err := r.pool.Exec(ctx, `
		DELETE FROM daily_views
		WHERE day < (timezone('America/Bogota', now()))::date - 90
	`); err != nil {
		return err
	}
	if _, err := r.pool.Exec(ctx, `
		INSERT INTO daily_views (day, views)
		VALUES ((timezone('America/Bogota', now()))::date, 1)
		ON CONFLICT (day) DO UPDATE SET views = daily_views.views + 1
	`); err != nil {
		return err
	}
	_, err := r.pool.Exec(ctx, `
		INSERT INTO daily_visitors (day, visitor)
		VALUES ((timezone('America/Bogota', now()))::date, $1)
		ON CONFLICT DO NOTHING
	`, visitor)
	return err
}

func (r *Catalog) UpsertCart(ctx context.Context, visitor string, items int, total int64) error {
	_, err := r.pool.Exec(ctx, `
		INSERT INTO cart_snapshots (visitor, items, total, updated_at)
		VALUES ($1, $2, $3, now())
		ON CONFLICT (visitor) DO UPDATE
		SET items = EXCLUDED.items, total = EXCLUDED.total, updated_at = now()
	`, visitor, items, total)
	return err
}

func (r *Catalog) SaveWhatsAppOrder(ctx context.Context, rec service.SavedOrder) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	var id int64
	if err := tx.QueryRow(ctx, `
		INSERT INTO wa_orders (total, payment, fulfillment, visitor)
		VALUES ($1, $2, $3, $4)
		RETURNING id
	`, rec.Total, rec.Payment, rec.Fulfillment, rec.Visitor).Scan(&id); err != nil {
		return err
	}
	for _, line := range rec.Lines {
		if _, err := tx.Exec(ctx, `
			INSERT INTO wa_order_lines (order_id, product_id, name, qty, unit_price)
			VALUES ($1, $2, $3, $4, $5)
		`, id, line.ProductID, line.Name, line.Qty, line.UnitPrice); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}

func (r *Catalog) Stats(ctx context.Context) (service.Stats, error) {
	var today time.Time
	if err := r.pool.QueryRow(ctx, `SELECT (timezone('America/Bogota', now()))::date`).Scan(&today); err != nil {
		return service.Stats{}, err
	}
	ends := today.Format("2006-01-02")
	windows := []struct {
		label string
		start string
	}{
		{"Hoy", ends},
		{"7 días", today.AddDate(0, 0, -6).Format("2006-01-02")},
		{"30 días", today.AddDate(0, 0, -29).Format("2006-01-02")},
	}
	out := service.Stats{Windows: make([]service.StatsWindow, 0, len(windows))}
	for _, w := range windows {
		win, err := r.statsWindow(ctx, w.label, w.start, ends)
		if err != nil {
			return service.Stats{}, err
		}
		out.Windows = append(out.Windows, win)
	}
	return out, nil
}

func (r *Catalog) statsWindow(ctx context.Context, label, start, end string) (service.StatsWindow, error) {
	win := service.StatsWindow{Label: label, TopProducts: []service.TopProduct{}}
	if err := r.pool.QueryRow(ctx, `
		SELECT COALESCE(SUM(views), 0)
		FROM daily_views
		WHERE day >= $1::date AND day <= $2::date
	`, start, end).Scan(&win.Views); err != nil {
		return win, err
	}
	if err := r.pool.QueryRow(ctx, `
		SELECT COUNT(DISTINCT visitor)
		FROM daily_visitors
		WHERE day >= $1::date AND day <= $2::date
	`, start, end).Scan(&win.Visitors); err != nil {
		return win, err
	}
	if err := r.pool.QueryRow(ctx, `
		SELECT COUNT(*)
		FROM cart_snapshots
		WHERE items > 0
		  AND updated_at >= ($1::date::timestamp AT TIME ZONE 'America/Bogota')
		  AND updated_at < (($2::date + 1)::timestamp AT TIME ZONE 'America/Bogota')
	`, start, end).Scan(&win.Carts); err != nil {
		return win, err
	}
	if err := r.pool.QueryRow(ctx, `
		SELECT COUNT(*)
		FROM cart_snapshots c
		WHERE c.items > 0
		  AND c.updated_at >= ($1::date::timestamp AT TIME ZONE 'America/Bogota')
		  AND c.updated_at < (($2::date + 1)::timestamp AT TIME ZONE 'America/Bogota')
		  AND NOT EXISTS (
		    SELECT 1 FROM wa_orders o
		    WHERE o.visitor = c.visitor
		      AND o.visitor <> ''
		      AND o.created_at >= ($1::date::timestamp AT TIME ZONE 'America/Bogota')
		      AND o.created_at < (($2::date + 1)::timestamp AT TIME ZONE 'America/Bogota')
		  )
	`, start, end).Scan(&win.CartsWithoutOrder); err != nil {
		return win, err
	}
	if err := r.pool.QueryRow(ctx, `
		SELECT COUNT(*),
		       COALESCE(SUM(total), 0),
		       COUNT(*) FILTER (WHERE payment = 'cash'),
		       COUNT(*) FILTER (WHERE payment = 'transfer'),
		       COUNT(*) FILTER (WHERE fulfillment = 'pickup'),
		       COUNT(*) FILTER (WHERE fulfillment = 'delivery')
		FROM wa_orders
		WHERE created_at >= ($1::date::timestamp AT TIME ZONE 'America/Bogota')
		  AND created_at < (($2::date + 1)::timestamp AT TIME ZONE 'America/Bogota')
	`, start, end).Scan(&win.Orders, &win.OrdersTotal, &win.Cash, &win.Transfer, &win.Pickup, &win.Delivery); err != nil {
		return win, err
	}
	if win.Orders > 0 {
		win.OrdersAverage = win.OrdersTotal / int64(win.Orders)
	}
	rows, err := r.pool.Query(ctx, `
		SELECT MAX(l.name), SUM(l.qty)::int, SUM(l.qty * l.unit_price)
		FROM wa_order_lines l
		JOIN wa_orders o ON o.id = l.order_id
		WHERE o.created_at >= ($1::date::timestamp AT TIME ZONE 'America/Bogota')
		  AND o.created_at < (($2::date + 1)::timestamp AT TIME ZONE 'America/Bogota')
		GROUP BY l.product_id
		ORDER BY SUM(l.qty) DESC, l.product_id
		LIMIT 8
	`, start, end)
	if err != nil {
		return win, err
	}
	defer rows.Close()
	for rows.Next() {
		var item service.TopProduct
		if err := rows.Scan(&item.Name, &item.Qty, &item.Total); err != nil {
			return win, err
		}
		win.TopProducts = append(win.TopProducts, item)
	}
	return win, rows.Err()
}
