import fs from "fs";
import path from "path";
import { spawnSync } from "child_process";
import mysql from "mysql2/promise";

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

function isInnoDbEngineError(err: any): boolean {
  const errno = err?.errno;
  const code = String(err?.code || "");
  const msg = String(err?.sqlMessage || err?.message || "");
  return (
    errno === 1932 ||
    code === "ER_NO_SUCH_TABLE_IN_ENGINE" ||
    msg.includes("doesn't exist in engine") ||
    msg.includes("Tablespace is missing") ||
    errno === 1812
  );
}

function runSubscript(scriptRelPath: string) {
  const npxCmd = process.platform === "win32" ? "npx.cmd" : "npx";
  const result = spawnSync(npxCmd, ["tsx", scriptRelPath], {
    cwd: process.cwd(),
    stdio: "inherit",
    shell: true,
  });
  if (result.status !== 0) {
    throw new Error(`Script ${scriptRelPath} exited with code ${result.status}`);
  }
}

async function repairDatabase() {
  const host = process.env.DB_HOST || "localhost";
  const port = process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 3306;
  const user = process.env.DB_USER || "root";
  const password = process.env.DB_PASSWORD ?? "";
  const dbName = process.env.DB_NAME || "natureaide_db";

  // 1. Ensure database exists
  const adminConn = await mysql.createConnection({ host, port, user, password });
  await adminConn.query(
    `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
  );
  await adminConn.end();

  // 2. Connect to target database and scan all tables
  const conn = await mysql.createConnection({ host, port, user, password, database: dbName });
  const brokenTables: string[] = [];

  try {
    const [tables]: any = await conn.query("SHOW TABLES");
    for (const row of tables) {
      const tbl = Object.values(row)[0] as string;
      try {
        await conn.query(`SELECT 1 FROM \`${tbl}\` LIMIT 1`);
      } catch (err: any) {
        if (isInnoDbEngineError(err)) {
          brokenTables.push(tbl);
        }
      }
    }

    if (brokenTables.length > 0) {
      console.log(
        `[REPAIR] Detected ${brokenTables.length} corrupted InnoDB table(s) (errno 1932): ${brokenTables.join(", ")}`
      );
      await conn.query("SET FOREIGN_KEY_CHECKS = 0");
      for (const tbl of brokenTables) {
        console.log(`[REPAIR] Dropping orphaned table metadata: ${tbl}`);
        await conn.query(`DROP TABLE IF EXISTS \`${tbl}\``);
      }
      // Reset schema_migrations so all idempotent migrations recreate every dropped table
      await conn.query("DROP TABLE IF EXISTS `schema_migrations`");
      await conn.query("SET FOREIGN_KEY_CHECKS = 1");
      console.log("[REPAIR] Cleared broken InnoDB metadata. Re-running migrations...");
    } else {
      console.log(`[OK] InnoDB table health check passed (${tables.length} tables verified).`);
    }
  } finally {
    await conn.end();
  }

  // 3. Re-run migrations if any tables were repaired
  if (brokenTables.length > 0) {
    runSubscript("scripts/migrate.ts");
  }

  // 4. Verify users table exists and has accounts; seed if empty
  const verifyConn = await mysql.createConnection({ host, port, user, password, database: dbName });
  let needsSeed = false;
  try {
    const [userRows]: any = await verifyConn.query("SELECT COUNT(*) AS cnt FROM `users`");
    if (Number(userRows?.[0]?.cnt || 0) === 0) {
      needsSeed = true;
    }
  } catch {
    needsSeed = true;
  } finally {
    await verifyConn.end();
  }

  if (needsSeed) {
    console.log("[REPAIR] Users table is empty or missing. Running baseline seed (scripts/init-db.ts)...");
    runSubscript("scripts/init-db.ts");
    // Re-run migrations to ensure any extra columns added by migrations exist on seeded tables
    runSubscript("scripts/migrate.ts");
    console.log("[REPAIR] Database fully repaired and seeded.");
  }
}

repairDatabase().catch((err) => {
  console.error("[REPAIR] Failed:", err?.message || err);
  process.exit(1);
});
