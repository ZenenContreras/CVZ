CREATE TABLE staff (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username text NOT NULL UNIQUE CHECK (username <> ''),
    password_hash text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE audit_log (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    actor text NOT NULL,
    role text NOT NULL,
    action text NOT NULL,
    entity text NOT NULL,
    entity_id bigint,
    label text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX audit_log_created_at_idx ON audit_log (created_at DESC);

CREATE TABLE daily_views (
    day date PRIMARY KEY,
    views integer NOT NULL CHECK (views >= 0)
);

CREATE TABLE daily_visitors (
    day date NOT NULL,
    visitor text NOT NULL,
    PRIMARY KEY (day, visitor)
);

CREATE TABLE cart_snapshots (
    visitor text PRIMARY KEY,
    items integer NOT NULL CHECK (items >= 0),
    total bigint NOT NULL CHECK (total >= 0),
    updated_at timestamptz NOT NULL
);

CREATE TABLE wa_orders (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    total bigint NOT NULL CHECK (total >= 0),
    payment text NOT NULL,
    fulfillment text NOT NULL,
    visitor text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX wa_orders_created_at_idx ON wa_orders (created_at);

CREATE TABLE wa_order_lines (
    order_id bigint NOT NULL REFERENCES wa_orders (id),
    product_id bigint NOT NULL,
    name text NOT NULL,
    qty integer NOT NULL CHECK (qty > 0),
    unit_price bigint NOT NULL CHECK (unit_price >= 0)
);
