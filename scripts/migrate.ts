import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";
import mysql, { PoolConnection } from "mysql2/promise";
import { Migration } from "../src/lib/migration-helpers";

// 1. Load environment variables from .env.local and .env
function loadEnv() {
  const envFiles = [".env.local", ".env"];
  for (const file of envFiles) {
    const fullPath = path.resolve(process.cwd(), file);
    if (!fs.existsSync(fullPath)) continue;
    const content = fs.readFileSync(fullPath, "utf-8");
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx !== -1) {
        const key = trimmed.slice(0, eqIdx).trim();
        let val = trimmed.slice(eqIdx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (process.env[key] === undefined) {
          process.env[key] = val;
        }
      }
    }
  }
}

loadEnv();

const DOMAIN_DISPLAY_NAMES: Record<string, string> = {
  community: "Community",
  researcher: "Researcher",
  reviewer: "Professional Reviewer",
  shared: "Shared"
};

async function getMigrationsList(): Promise<{ file: string; migration: Migration }[]> {
  const migrationsDir = path.resolve(__dirname, "../migrations");
  if (!fs.existsSync(migrationsDir)) {
    return [];
  }

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => (f.endsWith(".ts") || f.endsWith(".js")) && !f.endsWith(".d.ts"))
    .sort();

  const migrations: { file: string; migration: Migration }[] = [];
  for (const file of files) {
    const filePath = path.join(migrationsDir, file);
    // Dynamic import
    const mod = await import(pathToFileURL(filePath).href);
    const mig: Migration = mod.migration || mod.default;
    if (!mig || !mig.id || !mig.up) {
      throw new Error(`Migration file "${file}" does not export a valid Migration object.`);
    }
    migrations.push({ file, migration: mig });
  }

  return migrations;
}

async function ensureDatabaseExists() {
  const host = (process.env.DB_HOST || process.env.MYSQLHOST || "localhost").trim();
  const port = parseInt(process.env.DB_PORT || process.env.MYSQLPORT || "3306", 10) || 3306;
  const dbName = (process.env.DB_NAME || process.env.MYSQLDATABASE || "natureaide_db").trim();
  if (!/^[A-Za-z0-9_]+$/.test(dbName)) {
    throw new Error(`Invalid database name: "${dbName}"`);
  }
  let adminConn: mysql.Connection | null = null;
  try {
    adminConn = await mysql.createConnection({
      host,
      port,
      user: (process.env.DB_USER || process.env.MYSQLUSER || "root").trim(),
      password: process.env.DB_PASSWORD ?? process.env.MYSQLPASSWORD ?? "",
    });
    await adminConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
    );
  } catch (err: any) {
    console.warn(`[db-migrate] Could not ensure database '${dbName}' on ${host}:${port}:`, err?.code || err?.message);
  } finally {
    if (adminConn) {
      await adminConn.end();
    }
  }
}

async function ensureMigrationTable(conn: PoolConnection) {
  await conn.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id VARCHAR(191) NOT NULL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      domain ENUM('community', 'researcher', 'reviewer', 'shared') NOT NULL,
      batch INT NOT NULL,
      execution_time_ms INT NOT NULL,
      executed_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
}

async function runStatus() {
  await ensureDatabaseExists();
  const pool = mysql.createPool({
    host: (process.env.DB_HOST || process.env.MYSQLHOST || "localhost").trim(),
    port: parseInt(process.env.DB_PORT || process.env.MYSQLPORT || "3306", 10) || 3306,
    user: (process.env.DB_USER || process.env.MYSQLUSER || "root").trim(),
    password: process.env.DB_PASSWORD ?? process.env.MYSQLPASSWORD ?? "",
    database: (process.env.DB_NAME || process.env.MYSQLDATABASE || "natureaide_db").trim(),
    waitForConnections: true,
    connectionLimit: 5
  });

  const conn = await pool.getConnection();
  try {
    await ensureMigrationTable(conn);
    const [rows]: any = await conn.query("SELECT * FROM schema_migrations ORDER BY id ASC");
    const appliedMap = new Map<string, any>();
    for (const r of rows) {
      appliedMap.set(r.id, r);
    }

    const allMigrations = await getMigrationsList();

    console.log("\n=======================================================");
    console.log("             NATUREAIDE DATABASE MIGRATIONS");
    console.log("=======================================================\n");

    for (const { migration } of allMigrations) {
      const applied = appliedMap.get(migration.id);
      const domainName = DOMAIN_DISPLAY_NAMES[migration.domain] || migration.domain;
      if (applied) {
        console.log(`[APPLIED] [${domainName}] ${migration.id} - ${migration.name} (Batch ${applied.batch}, ${applied.execution_time_ms}ms)`);
      } else {
        console.log(`[PENDING] [${domainName}] ${migration.id} - ${migration.name}`);
      }
    }

    const pendingCount = allMigrations.filter((m) => !appliedMap.has(m.migration.id)).length;
    console.log(`\nTotal migrations: ${allMigrations.length} | Applied: ${appliedMap.size} | Pending: ${pendingCount}\n`);
  } finally {
    conn.release();
    await pool.end();
  }
}

async function cleanupCorruptedInnoDbTables(conn: PoolConnection): Promise<number> {
  const [tables]: any = await conn.query("SHOW TABLES");
  const broken: string[] = [];
  for (const row of tables) {
    const tbl = Object.values(row)[0] as string;
    try {
      await conn.query(`SELECT 1 FROM \`${tbl}\` LIMIT 1`);
    } catch (err: any) {
      const msg = String(err?.sqlMessage || err?.message || "");
      if (
        err?.errno === 1932 ||
        err?.errno === 1812 ||
        err?.code === "ER_NO_SUCH_TABLE_IN_ENGINE" ||
        msg.includes("doesn't exist in engine") ||
        msg.includes("Tablespace is missing")
      ) {
        broken.push(tbl);
      }
    }
  }
  if (broken.length > 0) {
    console.log(`[REPAIR] Detected ${broken.length} corrupted InnoDB table(s) (errno 1932). Dropping orphaned metadata...`);
    await conn.query("SET FOREIGN_KEY_CHECKS = 0");
    for (const tbl of broken) {
      await conn.query(`DROP TABLE IF EXISTS \`${tbl}\``);
    }
    await conn.query("DROP TABLE IF EXISTS `schema_migrations`");
    await conn.query("SET FOREIGN_KEY_CHECKS = 1");
  }
  return broken.length;
}

async function runMigrate() {
  await ensureDatabaseExists();
  const pool = mysql.createPool({
    host: (process.env.DB_HOST || process.env.MYSQLHOST || "localhost").trim(),
    port: parseInt(process.env.DB_PORT || process.env.MYSQLPORT || "3306", 10) || 3306,
    user: (process.env.DB_USER || process.env.MYSQLUSER || "root").trim(),
    password: process.env.DB_PASSWORD ?? process.env.MYSQLPASSWORD ?? "",
    database: (process.env.DB_NAME || process.env.MYSQLDATABASE || "natureaide_db").trim(),
    waitForConnections: true,
    connectionLimit: 5
  });

  const conn = await pool.getConnection();

  try {
    await cleanupCorruptedInnoDbTables(conn);
    await ensureMigrationTable(conn);

    const [rows]: any = await conn.query("SELECT id FROM schema_migrations");
    const appliedIds = new Set<string>(rows.map((r: any) => r.id));

    const [batchRows]: any = await conn.query("SELECT COALESCE(MAX(batch), 0) + 1 AS nextBatch FROM schema_migrations");
    const nextBatch: number = batchRows[0]?.nextBatch || 1;

    const allMigrations = await getMigrationsList();
    const pendingMigrations = allMigrations.filter((m) => !appliedIds.has(m.migration.id));

    console.log("DATABASE MIGRATIONS\n");

    let totalAppliedInThisRun = 0;

    if (pendingMigrations.length === 0) {
      console.log("[OK] All migrations are already up to date.\n");
    } else {
      for (const item of pendingMigrations) {
        const { migration } = item;
        const domainDisplay = DOMAIN_DISPLAY_NAMES[migration.domain] || migration.domain;
        console.log(`[..] [${domainDisplay}] Applying ${migration.id} - ${migration.name}`);
        const startTime = Date.now();

        try {
          await migration.up(conn);
          const elapsed = Date.now() - startTime;

          await conn.query(
            `INSERT IGNORE INTO schema_migrations (id, name, domain, batch, execution_time_ms, executed_at)
             VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP(3))`,
            [migration.id, migration.name, migration.domain, nextBatch, elapsed]
          );

          appliedIds.add(migration.id);
          totalAppliedInThisRun++;
          console.log(`[OK] Migration completed (${elapsed}ms)`);
        } catch (err: any) {
          console.error(`\n[ERROR] Migration failed: ${migration.id} (${migration.name})`);
          console.error(err?.message || err);
          throw err;
        }
      }
      console.log(`\nApplied ${totalAppliedInThisRun} migration(s).\n`);
    }

    console.log("[OK] NatureAide database schema is fully up to date.");
  } finally {
    conn.release();
    await pool.end();
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--status")) {
    await runStatus();
  } else {
    await runMigrate();
  }
}

main()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error("Migration runner terminated with error:", err);
    process.exit(1);
  });
