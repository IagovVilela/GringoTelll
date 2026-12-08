/**
 * Migrates legacy enum `category` columns to the Category model + categoryId.
 * Safe to run multiple times (idempotent).
 */
import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

const DB_PATH = "prisma/dev.db";

const CATEGORY_SEEDS = [
  { slug: "HEALTH", name: "Saúde", nameEn: "Health", sortOrder: 0 },
  { slug: "BUREAUCRACY", name: "Burocracia", nameEn: "Bureaucracy", sortOrder: 1 },
  { slug: "FOOD", name: "Gastronomia", nameEn: "Food & Dining", sortOrder: 2 },
  { slug: "MOBILITY", name: "Mobilidade", nameEn: "Getting Around", sortOrder: 3 },
  { slug: "WORK", name: "Trabalho", nameEn: "Work & Rights", sortOrder: 4 },
  { slug: "EDUCATION", name: "Educação", nameEn: "Education", sortOrder: 5 },
];

function cuid() {
  const t = Date.now().toString(36);
  const r = randomBytes(8).toString("hex");
  return `c${t}${r}`.slice(0, 25);
}

function tableExists(db, name) {
  const row = db
    .prepare(
      "SELECT 1 FROM sqlite_master WHERE type='table' AND name = ? LIMIT 1",
    )
    .get(name);
  return Boolean(row);
}

function columnExists(db, table, column) {
  const cols = db.prepare(`PRAGMA table_info("${table}")`).all();
  return cols.some((c) => c.name === column);
}

function now() {
  return new Date().toISOString();
}

const db = new DatabaseSync(DB_PATH);

if (!tableExists(db, "Category")) {
  console.log("Creating Category table…");
  db.exec(`
    CREATE TABLE "Category" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "slug" TEXT NOT NULL,
      "name" TEXT NOT NULL,
      "nameEn" TEXT NOT NULL,
      "isActive" BOOLEAN NOT NULL DEFAULT true,
      "sortOrder" INTEGER NOT NULL DEFAULT 0,
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" DATETIME NOT NULL
    );
    CREATE UNIQUE INDEX "Category_slug_key" ON "Category"("slug");
    CREATE INDEX "Category_isActive_idx" ON "Category"("isActive");
    CREATE INDEX "Category_sortOrder_idx" ON "Category"("sortOrder");
  `);
}

const slugToId = new Map();
const existing = db.prepare('SELECT id, slug FROM "Category"').all();
for (const row of existing) {
  slugToId.set(row.slug, row.id);
}

const insertCategory = db.prepare(`
  INSERT INTO "Category" ("id", "slug", "name", "nameEn", "isActive", "sortOrder", "createdAt", "updatedAt")
  VALUES (?, ?, ?, ?, 1, ?, ?, ?)
`);

const ts = now();
for (const cat of CATEGORY_SEEDS) {
  if (slugToId.has(cat.slug)) continue;
  const id = cuid();
  insertCategory.run(id, cat.slug, cat.name, cat.nameEn, cat.sortOrder, ts, ts);
  slugToId.set(cat.slug, id);
  console.log(`Inserted category ${cat.slug}`);
}

function migrateTable(table) {
  if (!columnExists(db, table, "categoryId")) {
    console.log(`Adding ${table}.categoryId…`);
    db.exec(`ALTER TABLE "${table}" ADD COLUMN "categoryId" TEXT`);
  }

  if (columnExists(db, table, "category")) {
    const rows = db.prepare(`SELECT id, category FROM "${table}"`).all();
    const update = db.prepare(
      `UPDATE "${table}" SET "categoryId" = ? WHERE id = ?`,
    );
    for (const row of rows) {
      const categoryId = slugToId.get(row.category);
      if (!categoryId) {
        throw new Error(
          `Unknown category "${row.category}" on ${table} id=${row.id}`,
        );
      }
      if (!row.categoryId) {
        update.run(categoryId, row.id);
      }
    }
    console.log(`Mapped ${table}.category → categoryId`);
  }
}

migrateTable("Service");
migrateTable("Playbook");

function dropLegacyCategoryColumn(table) {
  if (!columnExists(db, table, "category")) return;
  console.log(`Dropping legacy ${table}.category column…`);
  db.exec(`DROP INDEX IF EXISTS "${table}_category_idx"`);
  db.exec(`ALTER TABLE "${table}" DROP COLUMN "category"`);
}

dropLegacyCategoryColumn("Service");
dropLegacyCategoryColumn("Playbook");

console.log("Migration complete. Run: npx prisma db push && npx prisma generate");
