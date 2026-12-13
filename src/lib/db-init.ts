import mysql from "mysql2/promise";
import type { Migration } from "./migration-helpers";

import { migration as m001 } from "../../migrations/001_shared_core_users";
import { migration as m002 } from "../../migrations/002_shared_herbal_products_references";
import { migration as m003 } from "../../migrations/003_shared_knowledge_visibility";
import { migration as m004 } from "../../migrations/004_community_plants_guides";
import { migration as m005 } from "../../migrations/005_community_screenings_chat";
import { migration as m006 } from "../../migrations/006_community_traditional_preparations";
import { migration as m007 } from "../../migrations/007_researcher_projects_stages";
import { migration as m008 } from "../../migrations/008_researcher_compounds_insilico_docking";
import { migration as m009 } from "../../migrations/009_researcher_formulation_safety";
import { migration as m010 } from "../../migrations/010_researcher_evidence_cache";
import { migration as m011 } from "../../migrations/011_researcher_dossier_integration";
import { migration as m012 } from "../../migrations/012_reviewer_profiles_credentials";
import { migration as m013 } from "../../migrations/013_reviewer_areas_assignments";
import { migration as m014 } from "../../migrations/014_reviewer_decisions_revisions";
import { migration as m015a } from "../../migrations/015_researcher_v2_section1_tables";
import { migration as m015b } from "../../migrations/015_shared_plants_v2_botanical_columns";
import { migration as m016a } from "../../migrations/016_plant_compounds_catalog";
import { migration as m016b } from "../../migrations/016_shared_verified_botanical_registry_expansion";
import { migration as m017a } from "../../migrations/017_research_dossiers_executive_summary";
import { migration as m017b } from "../../migrations/017_researcher_literature_references_compat_columns";
import { migration as m018 } from "../../migrations/018_shared_sync_verified_plant_photos";
import { migration as m019 } from "../../migrations/019_researcher_v2_plant_data_and_compounds_columns";
import { migration as m020 } from "../../migrations/020_researcher_phytochemical_evidence_and_sambong_expansion";
import { migration as m021 } from "../../migrations/021_community_herbal_products_and_guides_tables";
import { migration as m022 } from "../../migrations/022_community_saved_products_and_reg_history";
import { migration as m023 } from "../../migrations/023_community_preparation_references_compat_columns";
import { migration as m024 } from "../../migrations/024_community_herbal_products_schema_compat";
import { migration as m025 } from "../../migrations/025_community_restore_product_and_plant_images";
import { migration as m026 } from "../../migrations/026_community_ai_product_images_remaining_12";
import { migration as m027 } from "../../migrations/027_community_restore_traditional_preparations";
import { migration as m028 } from "../../migrations/028_community_chat_conversations_and_messages_compat";
import { migration as m029 } from "../../migrations/029_community_products_audit_dedup_and_multiplant";
import { migration as m030 } from "../../migrations/030_researcher_docking_runs_worker_columns";
import { migration as m031 } from "../../migrations/031_researcher_formulation_matrix_columns";
import { migration as m032 } from "../../migrations/032_researcher_batch_analyses_columns";
import { migration as m033 } from "../../migrations/033_researcher_insilico_results_columns";
import { migration as m034 } from "../../migrations/034_researcher_literature_references_matrix_columns";
import { migration as m035 } from "../../migrations/035_researcher_completions_columns";
import { migration as m036 } from "../../migrations/036_reviewer_status_columns_compat";
import { migration as m037 } from "../../migrations/037_assistant_conversations_project_columns";
import { migration as m038 } from "../../migrations/038_researcher_batch_composition_snapshot";
import { migration as m039 } from "../../migrations/039_research_completion_status_compat";
import { migration as m040 } from "../../migrations/040_reconcile_knowledge_integration_columns";
import { migration as m041 } from "../../migrations/041_reviewer_checklist_and_ai_summaries";
import { migration as m042 } from "../../migrations/042_reviewer_ai_briefs";
import { migration as m043 } from "../../migrations/043_submission_scoped_step_approvals";

// Ordered strictly by migration dependency sequence (001 -> 043).
// Note: 001_shared_core_users and 004_community_plants_guides run before dependent FK tables.
// Built lazily inside a function to avoid circular-import TDZ errors when a migration
// transitively imports src/lib/db -> src/lib/db-init (e.g., via phytochemical-catalog).
function getOrderedMigrations(): Migration[] {
  return [
    m001,
    m002,
    m003,
    m004,
    m005,
    m006,
    m007,
    m008,
    m009,
    m010,
    m011,
    m012,
    m013,
    m014,
    m015a,
    m015b,
    m016a,
    m016b,
    m017a,
    m017b,
    m018,
    m019,
    m020,
    m021,
    m022,
    m023,
    m024,
    m025,
    m026,
    m027,
    m028,
    m029,
    m030,
    m031,
    m032,
    m033,
    m034,
    m035,
    m036,
    m037,
    m038,
    m039,
    m040,
    m041,
    m042,
    m043,
  ];
}

declare global {
  var mysqlDbInitialized: boolean | undefined;
  var mysqlDbInitPromise: Promise<void> | undefined;
}

export interface DbConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}

export function getDbConfig(): DbConfig {
  const host = (process.env.DB_HOST || process.env.MYSQLHOST || "127.0.0.1").trim();
  const rawPort = process.env.DB_PORT || process.env.MYSQLPORT || "3306";
  const parsedPort = parseInt(rawPort, 10);
  const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 3306;
  const user = (process.env.DB_USER || process.env.MYSQLUSER || "root").trim();
  const password = process.env.DB_PASSWORD ?? process.env.MYSQLPASSWORD ?? "";
  const database = (
    process.env.DB_NAME ||
    process.env.MYSQLDATABASE ||
    "natureaide_db"
  ).trim();

  return { host, port, user, password, database };
}

function assertSafeDatabaseName(dbName: string): string {
  if (!/^[A-Za-z0-9_]+$/.test(dbName)) {
    throw new Error(
      `Invalid database name configured ("${dbName}"). Only letters, numbers, and underscores are allowed.`
    );
  }
  return dbName;
}

function safeErrorMeta(err: unknown): {
  code?: string;
  errno?: number;
  sqlState?: string;
  message: string;
} {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code || "")
      : undefined;
  const errno =
    typeof err === "object" && err !== null && "errno" in err
      ? Number((err as { errno?: unknown }).errno)
      : undefined;
  const sqlState =
    typeof err === "object" && err !== null && "sqlState" in err
      ? String((err as { sqlState?: unknown }).sqlState || "")
      : undefined;
  const message = err instanceof Error ? err.message : String(err);
  return {
    code: code || undefined,
    errno: Number.isFinite(errno) ? errno : undefined,
    sqlState: sqlState || undefined,
    message,
  };
}

/**
 * Safely ensures the configured MySQL database exists and all project migrations
 * have been applied. Non-destructive, idempotent, and safe for both Railway MySQL
 * and local XAMPP environments.
 */
export async function ensureDatabaseReady(): Promise<void> {
  if (global.mysqlDbInitialized) {
    return;
  }

  if (global.mysqlDbInitPromise) {
    return global.mysqlDbInitPromise;
  }

  global.mysqlDbInitPromise = (async () => {
    const config = getDbConfig();
    const safeDbName = assertSafeDatabaseName(config.database);

    // Step 1: Connect at server level (without selecting a database) and create DB if missing.
    let serverConn: mysql.Connection | null = null;
    try {
      serverConn = await mysql.createConnection({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
        connectTimeout: 10000,
      });

      await serverConn.query(
        `CREATE DATABASE IF NOT EXISTS \`${safeDbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
      console.info("[db-init] Ensured database exists", {
        host: config.host,
        port: config.port,
        database: safeDbName,
      });
    } catch (err) {
      const meta = safeErrorMeta(err);
      // If the user lacks global CREATE DATABASE privilege but the database already exists,
      // log a safe warning and proceed to connect directly to the target database.
      if (meta.code === "ER_DBACCESS_DENIED_ERROR" || meta.code === "ER_ACCESS_DENIED_ERROR") {
        console.warn("[db-init] Could not run CREATE DATABASE (permission check); attempting direct DB connection", {
          host: config.host,
          port: config.port,
          database: safeDbName,
          code: meta.code,
        });
      } else {
        console.error("[db-init] Failed while ensuring database exists", {
          host: config.host,
          port: config.port,
          database: safeDbName,
          ...meta,
        });
        throw err;
      }
    } finally {
      if (serverConn) {
        try {
          await serverConn.end();
        } catch {
          // ignore close error
        }
      }
    }

    // Step 2: Connect to the target database and apply any pending migrations safely.
    let dbConn: mysql.Connection | null = null;
    try {
      dbConn = await mysql.createConnection({
        host: config.host,
        port: config.port,
        user: config.user,
        password: config.password,
        database: safeDbName,
        connectTimeout: 10000,
      });

      await dbConn.query(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
          id VARCHAR(191) NOT NULL PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          domain ENUM('community', 'researcher', 'reviewer', 'shared') NOT NULL,
          batch INT NOT NULL,
          execution_time_ms INT NOT NULL,
          executed_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);

      const [appliedRows] = await dbConn.query("SELECT id FROM schema_migrations");
      const appliedIds = new Set<string>(
        Array.isArray(appliedRows)
          ? (appliedRows as Array<{ id?: string }>).map((r) => String(r.id || ""))
          : []
      );

      const pending = getOrderedMigrations().filter((m) => !appliedIds.has(m.id));
      if (pending.length === 0) {
        global.mysqlDbInitialized = true;
        return;
      }

      const [batchRows] = await dbConn.query(
        "SELECT COALESCE(MAX(batch), 0) + 1 AS nextBatch FROM schema_migrations"
      );
      const nextBatch =
        Array.isArray(batchRows) && batchRows.length > 0
          ? Number((batchRows[0] as { nextBatch?: number }).nextBatch || 1)
          : 1;

      console.info("[db-init] Applying pending migrations", {
        database: safeDbName,
        pendingCount: pending.length,
        batch: nextBatch,
      });

      for (const mig of pending) {
        const startTime = Date.now();
        try {
          await mig.up(dbConn);
          const elapsed = Date.now() - startTime;

          await dbConn.query(
            `INSERT IGNORE INTO schema_migrations (id, name, domain, batch, execution_time_ms, executed_at)
             VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP(3))`,
            [mig.id, mig.name, mig.domain, nextBatch, elapsed]
          );

          console.info("[db-init] Migration applied", {
            id: mig.id,
            elapsedMs: elapsed,
          });
        } catch (migErr) {
          console.error("[db-init] Migration failed", {
            id: mig.id,
            name: mig.name,
            database: safeDbName,
            ...safeErrorMeta(migErr),
          });
          throw migErr;
        }
      }

      console.info("[db-init] Database initialization complete", {
        database: safeDbName,
        appliedCount: pending.length,
      });
      global.mysqlDbInitialized = true;
    } catch (err) {
      console.error("[db-init] Database initialization failed", {
        host: config.host,
        port: config.port,
        database: safeDbName,
        ...safeErrorMeta(err),
      });
      throw err;
    } finally {
      if (dbConn) {
        try {
          await dbConn.end();
        } catch {
          // ignore close error
        }
      }
    }
  })();

  try {
    await global.mysqlDbInitPromise;
  } catch (err) {
    // Allow subsequent requests to retry initialization if a transient error occurred.
    global.mysqlDbInitPromise = undefined;
    throw err;
  }
}

export function isDatabaseOrTableMissingError(err: unknown): boolean {
  const meta = safeErrorMeta(err);
  return (
    meta.code === "ER_BAD_DB_ERROR" ||
    meta.errno === 1049 ||
    meta.message.includes("Unknown database") ||
    meta.code === "ER_NO_SUCH_TABLE" ||
    meta.errno === 1146
  );
}
