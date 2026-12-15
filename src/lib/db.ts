// SQLite database: one file on disk (DATABASE_PATH, default ./data/warung.db).
// Created on first use. Server-side only.

import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

const g = globalThis as unknown as { __warungDb?: Database.Database };

function open(): Database.Database {
  const path = resolve(process.env.DATABASE_PATH || "./data/warung.db");
  mkdirSync(dirname(path), { recursive: true });

  const db = new Database(path);
  db.pragma("journal_mode = WAL"); // safe concurrent reads while writing
  db.pragma("busy_timeout = 5000");

  db.exec(`
    CREATE TABLE IF NOT EXISTS sales (
      id              TEXT PRIMARY KEY,
      shop_name       TEXT NOT NULL,
      idr             INTEGER NOT NULL,
      shannons        TEXT NOT NULL,
      description     TEXT NOT NULL,
      invoice_address TEXT NOT NULL,
      payment_hash    TEXT NOT NULL UNIQUE,
      status          TEXT NOT NULL CHECK (status IN ('pending','paid','expired','cancelled')),
      mode            TEXT NOT NULL CHECK (mode IN ('mock','rpc')),
      created_at      TEXT NOT NULL,
      expires_at      TEXT NOT NULL,
      paid_at         TEXT
    );
    CREATE INDEX IF NOT EXISTS sales_created_at ON sales (created_at);
  `);
  return db;
}

// Reuse one connection across hot reloads in dev.
export function db(): Database.Database {
  return (g.__warungDb ??= open());
}
