-- D1 schema. The import job rebuilds the data tables weekly (see scripts/import/).
-- Applied once with: npm run db:init (local) or npm run db:init:remote

-- INAPI trademarks (applications and registrations since 2009, from datos.gob.cl).
CREATE TABLE IF NOT EXISTS marks (
  id INTEGER PRIMARY KEY,
  app_no TEXT,          -- application number (N° solicitud)
  reg_no TEXT,          -- registration number, empty while pending
  name TEXT NOT NULL,   -- the sign as filed
  classes TEXT,         -- Nice classes, space separated: "30 43"
  status TEXT,          -- Registrada, En Trámite, Denegada, Caducado...
  owner TEXT,           -- applicant(s)
  filed TEXT,           -- filing date, YYYY-MM-DD
  expires TEXT,         -- expiry date, YYYY-MM-DD
  sign_type TEXT        -- Denominativa, Mixta, Figurativa...
);
-- Search keys (phonetic words) for each mark; rowid = marks.id. Stores only the index.
CREATE VIRTUAL TABLE IF NOT EXISTS marks_fts USING fts5(keys, content='', tokenize='unicode61');

-- SII legal-person taxpayers (razón social + activity codes).
CREATE TABLE IF NOT EXISTS companies (
  id INTEGER PRIMARY KEY,
  rut TEXT,             -- "76123456-7"
  name TEXT NOT NULL,   -- razón social
  activities TEXT,      -- 6-digit SII activity codes, space separated
  active INTEGER,       -- 1 unless the SII records a término de giro
  started TEXT          -- start of activities, YYYY-MM-DD
);
CREATE VIRTUAL TABLE IF NOT EXISTS companies_fts USING fts5(keys, content='', tokenize='unicode61');

-- Import bookkeeping: when each source was last loaded and how many rows.
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
