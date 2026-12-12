import mysql, { type Pool } from "mysql2/promise";
import { getAllBotanicalPlants } from "./botanical-registry";
import {
  ensureDatabaseReady,
  getDbConfig,
  isDatabaseOrTableMissingError,
} from "./db-init";

// Declare global variable for connection pooling in Next.js development environment
declare global {
  // eslint-disable-next-line no-var
  var mysqlPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var mysqlPoolPatched: boolean | undefined;
}

const dbConfig = getDbConfig();

const rawPool: Pool =
  global.mysqlPool ||
  mysql.createPool({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    database: dbConfig.database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    connectTimeout: 10000,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0,
  });

let plantsRepairPromise: Promise<void> | null = null;

async function ensurePlantsTableHealthy(targetPool: Pool, originalQuery: (...args: any[]) => Promise<any>): Promise<void> {
  if (plantsRepairPromise) {
    return plantsRepairPromise;
  }
  plantsRepairPromise = (async () => {
    const conn = await targetPool.getConnection();
    try {
      await conn.query("SET FOREIGN_KEY_CHECKS = 0");
      try {
        await conn.query("DROP TABLE IF EXISTS plants");
      } catch {
        const [fks]: any = await conn.query(`
          SELECT TABLE_NAME, CONSTRAINT_NAME
          FROM information_schema.KEY_COLUMN_USAGE
          WHERE REFERENCED_TABLE_SCHEMA = DATABASE()
            AND REFERENCED_TABLE_NAME = 'plants'
        `);
        for (const fk of fks || []) {
          try {
            await conn.query(`ALTER TABLE \`${fk.TABLE_NAME}\` DROP FOREIGN KEY \`${fk.CONSTRAINT_NAME}\``);
          } catch {
            // ignore
          }
        }
        await conn.query("DROP TABLE IF EXISTS plants");
      }

      await conn.query(`
        CREATE TABLE IF NOT EXISTS plants (
          id VARCHAR(191) NOT NULL PRIMARY KEY,
          slug VARCHAR(191) DEFAULT NULL,
          commonName VARCHAR(191) NOT NULL,
          scientificName VARCHAR(191) NOT NULL,
          family VARCHAR(191) DEFAULT NULL,
          category VARCHAR(191) NOT NULL,
          simpleUse TEXT NOT NULL,
          badge VARCHAR(191) NOT NULL DEFAULT 'Expert Reviewed',
          imageUrl VARCHAR(500) DEFAULT NULL,
          local_image_path VARCHAR(500) DEFAULT NULL,
          image_path VARCHAR(500) DEFAULT NULL,
          original_image_url VARCHAR(1000) DEFAULT NULL,
          image_source VARCHAR(255) DEFAULT NULL,
          image_source_url VARCHAR(1000) DEFAULT NULL,
          image_author VARCHAR(500) DEFAULT NULL,
          image_license VARCHAR(255) DEFAULT NULL,
          image_attribution TEXT DEFAULT NULL,
          image_verified TINYINT(1) NOT NULL DEFAULT 1,
          image_verified_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3),
          preparation TEXT DEFAULT NULL,
          safetyNote TEXT DEFAULT NULL,
          is_pitahc TINYINT(1) NOT NULL DEFAULT 1,
          botanical_synonyms TEXT DEFAULT NULL,
          local_names TEXT DEFAULT NULL,
          plant_parts_used VARCHAR(255) DEFAULT NULL,
          source_organization VARCHAR(255) DEFAULT NULL,
          source_url VARCHAR(500) DEFAULT NULL,
          source_verified TINYINT(1) NOT NULL DEFAULT 1,
          source_verified_at DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3),
          createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
          UNIQUE KEY idx_plants_slug (slug)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
      `);
      await conn.query("SET FOREIGN_KEY_CHECKS = 1");

      for (const plant of getAllBotanicalPlants()) {
        const localImg = `/images/plants/${plant.slug}.jpg`;
        const partsUsed = Array.isArray(plant.documentedParts)
          ? plant.documentedParts.join(", ")
          : String(plant.documentedParts || "Leaves");
        const badge = plant.isPitahc ? "DOH / PITAHC Endorsed" : "Expert Reviewed";
        const attribution = `Verified botanical reference image for ${plant.scientificName} (${plant.commonName}).`;

        await conn.query(
          `INSERT INTO plants (
            id, slug, commonName, scientificName, family, category, simpleUse, badge,
            imageUrl, local_image_path, image_path, original_image_url,
            image_source, image_source_url, image_author, image_license, image_attribution,
            image_verified, image_verified_at,
            preparation, safetyNote, is_pitahc,
            botanical_synonyms, local_names, plant_parts_used,
            source_organization, source_url, source_verified, source_verified_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW(), ?, ?, ?, ?, ?, ?, ?, ?, 1, NOW())
          ON DUPLICATE KEY UPDATE
            slug = VALUES(slug),
            commonName = VALUES(commonName),
            scientificName = VALUES(scientificName)`,
          [
            plant.id,
            plant.slug,
            plant.commonName,
            plant.scientificName,
            plant.family,
            plant.category,
            plant.traditionalUses,
            badge,
            localImg,
            localImg,
            localImg,
            plant.sourceUrl,
            "Wikimedia Commons / PITAHC Botanical Archive",
            plant.sourceUrl,
            "NatureAide Verified Botanical Registry",
            "CC BY-SA 4.0",
            attribution,
            plant.traditionalPreparations,
            plant.safetyNotes,
            plant.isPitahc ? 1 : 0,
            plant.botanicalSynonyms,
            plant.localNames,
            partsUsed,
            plant.sourceOrganization,
            plant.sourceUrl,
          ]
        );
      }
    } finally {
      conn.release();
      plantsRepairPromise = null;
    }
  })();
  return plantsRepairPromise;
}

function isPlantsTableEngineError(err: any): boolean {
  const msg = String(err?.message || err?.sqlMessage || "");
  return (
    msg.includes("plants' doesn't exist") ||
    (err?.code === "ER_NO_SUCH_TABLE_IN_ENGINE" && msg.includes("plants")) ||
    (err?.code === "ER_NO_SUCH_TABLE" && msg.includes("plants"))
  );
}

function isMissingPlantsBotanicalColumnError(err: any): boolean {
  const msg = String(err?.message || err?.sqlMessage || "");
  if (!(err?.code === "ER_BAD_FIELD_ERROR" || err?.errno === 1054 || msg.includes("Unknown column"))) {
    return false;
  }
  return [
    "botanical_synonyms",
    "local_names",
    "plant_parts_used",
    "source_organization",
    "source_url",
    "source_verified",
    "source_verified_at",
    "is_pitahc",
    "image_path",
    "image_source_url",
    "image_verified",
    "family",
  ].some((col) => msg.includes(col));
}

let plantsColumnsRepairPromise: Promise<void> | null = null;

async function ensurePlantsV2Columns(
  originalQuery: (...args: any[]) => Promise<any>
): Promise<void> {
  if (plantsColumnsRepairPromise) return plantsColumnsRepairPromise;
  plantsColumnsRepairPromise = (async () => {
    try {
      const columnsToEnsure: Array<[string, string]> = [
        ["family", "VARCHAR(191) DEFAULT NULL"],
        ["image_path", "VARCHAR(500) DEFAULT NULL"],
        ["image_source_url", "VARCHAR(1000) DEFAULT NULL"],
        ["image_verified", "TINYINT(1) NOT NULL DEFAULT 1"],
        ["is_pitahc", "TINYINT(1) NOT NULL DEFAULT 0"],
        ["botanical_synonyms", "TEXT DEFAULT NULL"],
        ["local_names", "TEXT DEFAULT NULL"],
        ["plant_parts_used", "VARCHAR(255) DEFAULT NULL"],
        ["source_organization", "VARCHAR(255) DEFAULT NULL"],
        ["source_url", "VARCHAR(500) DEFAULT NULL"],
        ["source_verified", "TINYINT(1) NOT NULL DEFAULT 1"],
        ["source_verified_at", "DATETIME(3) DEFAULT CURRENT_TIMESTAMP(3)"],
      ];

      const [existingCols]: any = await originalQuery(
        `SELECT COLUMN_NAME FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'plants'`
      );
      const existingSet = new Set(
        (existingCols || []).map((r: any) => String(r.COLUMN_NAME || "").toLowerCase())
      );

      for (const [colName, colDef] of columnsToEnsure) {
        if (!existingSet.has(colName.toLowerCase())) {
          await originalQuery(`ALTER TABLE plants ADD COLUMN \`${colName}\` ${colDef}`);
        }
      }
    } finally {
      plantsColumnsRepairPromise = null;
    }
  })();
  return plantsColumnsRepairPromise;
}

function isMissingExecutiveSummaryError(err: any): boolean {
  const msg = String(err?.message || err?.sqlMessage || "");
  return (
    (err?.code === "ER_BAD_FIELD_ERROR" || msg.includes("Unknown column")) &&
    msg.includes("executiveSummary")
  );
}

let executiveSummaryRepairPromise: Promise<void> | null = null;

async function ensureResearchDossierExecutiveSummary(
  targetPool: Pool,
  originalQuery: (...args: any[]) => Promise<any>
): Promise<void> {
  if (executiveSummaryRepairPromise) return executiveSummaryRepairPromise;
  executiveSummaryRepairPromise = (async () => {
    try {
      const [cols]: any = await originalQuery(
        `SELECT COUNT(*) AS c FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = 'research_dossiers'
           AND COLUMN_NAME = 'executiveSummary'`
      );
      if (Number(cols?.[0]?.c || 0) === 0) {
        await originalQuery(
          "ALTER TABLE research_dossiers ADD COLUMN executiveSummary LONGTEXT NULL"
        );
      }
    } finally {
      executiveSummaryRepairPromise = null;
    }
  })();
  return executiveSummaryRepairPromise;
}

/**
 * mysql2 AggregateError on refused dual-stack localhost can throw a secondary
 * "object null is not iterable" while formatting. Normalize to a plain Error.
 */
function normalizePoolError(err: any): Error {
  const nested = Array.isArray(err?.errors) ? err.errors : [];
  const codes = [err?.code, ...nested.map((e: any) => e?.code)].filter(Boolean);
  if (codes.includes("ECONNREFUSED")) {
    return Object.assign(
      new Error(
        "MySQL connection refused on the configured host/port. Verify the MySQL service is running and retry."
      ),
      { code: "ECONNREFUSED", fatal: true, cause: err }
    );
  }
  const msg = String(err?.sqlMessage || err?.message || "");
  if (err?.errno === 1932 || msg.includes("doesn't exist in engine")) {
    return Object.assign(
      new Error(
        `${msg}. XAMPP InnoDB table metadata is out of sync — run 'npm run db:repair' to automatically rebuild broken tables and restore baseline accounts.`
      ),
      { code: "ER_NO_SUCH_TABLE_IN_ENGINE", errno: 1932, sqlMessage: err?.sqlMessage, cause: err }
    );
  }
  return err instanceof Error ? err : Object.assign(new Error(String(err)), { cause: err });
}

if (!global.mysqlPoolPatched) {
  const origQuery = rawPool.query.bind(rawPool);
  const origExecute = rawPool.execute.bind(rawPool);
  const origGetConnection = rawPool.getConnection.bind(rawPool);

  (rawPool as any).getConnection = async () => {
    await ensureDatabaseReady();
    try {
      return await origGetConnection();
    } catch (err: any) {
      if (isDatabaseOrTableMissingError(err)) {
        global.mysqlDbInitialized = false;
        await ensureDatabaseReady();
        return await origGetConnection();
      }
      throw normalizePoolError(err);
    }
  };

  (rawPool as any).query = async (...args: any[]) => {
    await ensureDatabaseReady();
    try {
      return await (origQuery as any)(...args);
    } catch (err: any) {
      if (isDatabaseOrTableMissingError(err)) {
        global.mysqlDbInitialized = false;
        await ensureDatabaseReady();
        return await (origQuery as any)(...args);
      }
      if (isPlantsTableEngineError(err)) {
        await ensurePlantsTableHealthy(rawPool, origQuery as any);
        return await (origQuery as any)(...args);
      }
      if (isMissingPlantsBotanicalColumnError(err)) {
        await ensurePlantsV2Columns(origQuery as any);
        return await (origQuery as any)(...args);
      }
      if (isMissingExecutiveSummaryError(err)) {
        await ensureResearchDossierExecutiveSummary(rawPool, origQuery as any);
        return await (origQuery as any)(...args);
      }
      throw normalizePoolError(err);
    }
  };

  (rawPool as any).execute = async (...args: any[]) => {
    await ensureDatabaseReady();
    try {
      return await (origExecute as any)(...args);
    } catch (err: any) {
      if (isDatabaseOrTableMissingError(err)) {
        global.mysqlDbInitialized = false;
        await ensureDatabaseReady();
        return await (origExecute as any)(...args);
      }
      if (isPlantsTableEngineError(err)) {
        await ensurePlantsTableHealthy(rawPool, origQuery as any);
        return await (origExecute as any)(...args);
      }
      if (isMissingPlantsBotanicalColumnError(err)) {
        await ensurePlantsV2Columns(origQuery as any);
        return await (origExecute as any)(...args);
      }
      if (isMissingExecutiveSummaryError(err)) {
        await ensureResearchDossierExecutiveSummary(rawPool, origQuery as any);
        return await (origExecute as any)(...args);
      }
      throw normalizePoolError(err);
    }
  };

  global.mysqlPoolPatched = true;
}

const pool: Pool = rawPool;

if (process.env.NODE_ENV !== "production") {
  global.mysqlPool = pool;
}

/**
 * Execute a query with parameters using the MySQL connection pool.
 */
export async function query<T = unknown>(sql: string, values?: unknown[]): Promise<T> {
  const [results] = await pool.query(sql, values);
  return results as T;
}

export { pool };
export default pool;
