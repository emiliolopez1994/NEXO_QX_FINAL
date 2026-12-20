-- Esquema de Nexo QX para PostgreSQL 14 o superior.
CREATE TABLE IF NOT EXISTS "requests" (
  "id" TEXT PRIMARY KEY,
  "clinic" TEXT NOT NULL,
  "date" TEXT NOT NULL,
  "time" TEXT NOT NULL,
  "procedure" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "total" TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS "bookings" (
  "id" TEXT PRIMARY KEY,
  "center" TEXT NOT NULL,
  "room" TEXT NOT NULL,
  "date" TEXT NOT NULL,
  "start" TEXT NOT NULL,
  "minutes" TEXT NOT NULL,
  "procedure" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "total" TEXT NOT NULL,
  "breakdown" TEXT NOT NULL,
  "doctor" TEXT NOT NULL,
  "seed" TEXT NOT NULL DEFAULT '0'
);
CREATE TABLE IF NOT EXISTS "occupied" (
  "key" TEXT PRIMARY KEY,
  "booking" TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS "notices" (
  "id" TEXT PRIMARY KEY,
  "center" TEXT NOT NULL,
  "booking" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "created" TEXT NOT NULL,
  "seen" TEXT NOT NULL DEFAULT '0'
);
CREATE TABLE IF NOT EXISTS "settings" (
  "id" TEXT PRIMARY KEY,
  "value" TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS bookings_date_idx ON bookings(date);
CREATE INDEX IF NOT EXISTS occupied_booking_idx ON occupied(booking);
CREATE TABLE IF NOT EXISTS admin_users(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,name TEXT NOT NULL,password_hash TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'superuser',active BOOLEAN NOT NULL DEFAULT TRUE);
CREATE TABLE IF NOT EXISTS admin_sessions(token_hash TEXT PRIMARY KEY,admin_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,expires_at TIMESTAMPTZ NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON admin_sessions(expires_at);

ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS clinic_id TEXT;
ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS visible_tabs TEXT[];
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS owner_id TEXT REFERENCES admin_users(id);
ALTER TABLE notices ADD COLUMN IF NOT EXISTS recipient_id TEXT REFERENCES admin_users(id);
ALTER TABLE notices ADD COLUMN IF NOT EXISTS routed BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE IF NOT EXISTS notice_inbox (
  notice_id TEXT NOT NULL REFERENCES notices(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  read_at TIMESTAMPTZ,
  PRIMARY KEY (user_id, notice_id)
);
-- Earlier versions stored one shared read flag. Individual reads begin here.
WITH legacy AS (
  UPDATE notices SET routed=TRUE WHERE NOT routed RETURNING *
)
INSERT INTO notice_inbox(user_id,notice_id)
SELECT u.id,n.id FROM legacy n
LEFT JOIN bookings b ON b.id=n.booking
JOIN admin_users u ON u.active AND (
  (u.role='superuser' AND n.recipient_id IS NULL)
  OR (u.role='doctor' AND (u.id=n.recipient_id OR
      (u.id=b.owner_id AND n.recipient_id IS NULL AND n.message ~ '^(Nueva reserva|Reserva modificada|Cancelación):')))
  OR (u.role='clinic' AND u.clinic_id=n.center AND n.recipient_id IS NULL AND n.message ~ '^(Nueva reserva|Reserva modificada|Cancelación):')
)
ON CONFLICT DO NOTHING;
