-- schema do World Draw. Idempotente: roda em banco novo ou ja existente (npm run migrate).
-- obs: o migrate separa os comandos por ponto e virgula, entao nao use esse caractere dentro de um comando nem em comentarios.

-- ---------- users ----------
CREATE TABLE IF NOT EXISTS users
(
    id            SERIAL PRIMARY KEY,
    username      TEXT NOT NULL UNIQUE,
    name          TEXT,
    email         TEXT UNIQUE,
    password_hash TEXT NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- bancos antigos: colunas que vieram depois
ALTER TABLE users ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON users (email);
ALTER TABLE users ALTER COLUMN username SET NOT NULL;

-- regras (name/email ficam opcionais p/ contas antigas, mas o cadastro novo exige os dois)
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_username_formato;
ALTER TABLE users ADD CONSTRAINT users_username_formato CHECK (username ~ '^[a-z0-9_.-]{3,30}$');
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_name_tamanho;
ALTER TABLE users ADD CONSTRAINT users_name_tamanho CHECK (name IS NULL OR char_length(name) BETWEEN 1 AND 80);
-- email sempre minusculo: o UNIQUE vira case-insensitive na pratica
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_email_formato;
ALTER TABLE users ADD CONSTRAINT users_email_formato CHECK (email IS NULL OR (email = lower(email) AND char_length(email) <= 254 AND email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'));

-- ---------- drawings ----------
CREATE TABLE IF NOT EXISTS drawings
(
    id         SERIAL PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title      TEXT NOT NULL DEFAULT 'Sem título',
    width      INTEGER NOT NULL DEFAULT 1000,
    height     INTEGER NOT NULL DEFAULT 1400,
    items      JSONB NOT NULL DEFAULT '[]'::jsonb,
    thumbnail  TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS drawings_user_updated_idx ON drawings (user_id, updated_at DESC);

-- padroes iguais aos do editor (1000x1400)
ALTER TABLE drawings ALTER COLUMN width SET DEFAULT 1000;
ALTER TABLE drawings ALTER COLUMN height SET DEFAULT 1400;

-- regras (mesmos limites validados em lib/desenho.js)
ALTER TABLE drawings DROP CONSTRAINT IF EXISTS drawings_title_tamanho;
ALTER TABLE drawings ADD CONSTRAINT drawings_title_tamanho CHECK (char_length(title) BETWEEN 1 AND 100);
ALTER TABLE drawings DROP CONSTRAINT IF EXISTS drawings_tamanho_valido;
ALTER TABLE drawings ADD CONSTRAINT drawings_tamanho_valido CHECK (width BETWEEN 1 AND 20000 AND height BETWEEN 1 AND 20000);
ALTER TABLE drawings DROP CONSTRAINT IF EXISTS drawings_items_lista;
ALTER TABLE drawings ADD CONSTRAINT drawings_items_lista CHECK (jsonb_typeof(items) = 'array');
ALTER TABLE drawings DROP CONSTRAINT IF EXISTS drawings_thumbnail_formato;
ALTER TABLE drawings ADD CONSTRAINT drawings_thumbnail_formato CHECK (thumbnail IS NULL OR thumbnail LIKE 'data:image/%');
ALTER TABLE drawings DROP CONSTRAINT IF EXISTS drawings_datas_ordem;
ALTER TABLE drawings ADD CONSTRAINT drawings_datas_ordem CHECK (updated_at >= created_at);
