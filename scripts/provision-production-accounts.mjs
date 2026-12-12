#!/usr/bin/env node
/**
 * NaturAide Production Account Provisioning Script
 *
 * Safely provisions the dedicated Researcher and Reviewer accounts in the
 * configured MySQL database (Railway production or local) with:
 *   - Interactive hidden-input password prompts (never hardcoded or via CLI args)
 *   - bcryptjs hashing (cost 10, identical to src/app/api/auth/register/route.ts)
 *   - Transactional inserts into users, user_profiles, and reviewer_profiles
 *   - Duplicate-email checks (never overwrites or resets existing accounts)
 *
 * Usage (Railway production via SSH):
 *   railway ssh --service NaturAide -- node scripts/provision-production-accounts.mjs
 */

import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";
import process from "node:process";

const ACCOUNTS = [
  {
    label: "Researcher",
    email: "researcher@naturaide.com",
    role: "RESEARCHER",
    status: "ACTIVE",
    name: "NaturAide Researcher",
    firstName: "NaturAide",
    lastName: "Researcher",
    createReviewerProfile: false,
  },
  {
    label: "Reviewer",
    email: "reviewer@naturaide.com",
    role: "REVIEWER",
    status: "ACTIVE",
    name: "NaturAide Reviewer",
    firstName: "NaturAide",
    lastName: "Reviewer",
    createReviewerProfile: true,
  },
];

function getDbConfig() {
  const host = (process.env.DB_HOST || process.env.MYSQLHOST || "").trim();
  const rawPort = process.env.DB_PORT || process.env.MYSQLPORT || "3306";
  const port = Number.parseInt(rawPort, 10) || 3306;
  const user = (process.env.DB_USER || process.env.MYSQLUSER || "").trim();
  const password = process.env.DB_PASSWORD ?? process.env.MYSQLPASSWORD ?? "";
  const database = (process.env.DB_NAME || process.env.MYSQLDATABASE || "").trim();

  if (host && user && database) {
    return { host, port, user, password, database };
  }

  const url = (process.env.MYSQL_URL || process.env.DATABASE_URL || "").trim();
  if (url) {
    return { uri: url };
  }

  throw new Error(
    "Database environment variables (DB_HOST/DB_USER/DB_NAME or MYSQL_URL) are not configured."
  );
}

/**
 * Prompts for a password with hidden terminal input (no echo).
 */
function promptHidden(promptText) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(
        new Error(
          "Interactive TTY is required for hidden password input. Run directly in an interactive terminal."
        )
      );
      return;
    }

    process.stdout.write(promptText);
    const stdin = process.stdin;
    const wasRaw = Boolean(stdin.isRaw);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");

    let value = "";

    const cleanup = () => {
      stdin.removeListener("data", onData);
      stdin.setRawMode(wasRaw);
      stdin.pause();
    };

    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\u0003") {
          // Ctrl+C
          cleanup();
          process.stdout.write("\nAborted.\n");
          process.exit(130);
        } else if (ch === "\r" || ch === "\n") {
          cleanup();
          process.stdout.write("\n");
          resolve(value);
          return;
        } else if (ch === "\u007f" || ch === "\b") {
          if (value.length > 0) {
            value = value.slice(0, -1);
          }
        } else if (ch >= " ") {
          value += ch;
        }
      }
    };

    stdin.on("data", onData);
  });
}

async function promptConfirmedPassword(account) {
  while (true) {
    const first = await promptHidden(
      `Enter password for ${account.label} (${account.email}): `
    );
    if (first.length < 8) {
      process.stdout.write("Password must be at least 8 characters. Please try again.\n");
      continue;
    }
    const second = await promptHidden(
      `Confirm password for ${account.label} (${account.email}): `
    );
    if (first !== second) {
      process.stdout.write("Passwords do not match. Please try again.\n");
      continue;
    }
    return first;
  }
}

async function main() {
  if (process.argv.length > 2) {
    console.error(
      "Error: Do not pass passwords or arguments on the command line. Run without arguments."
    );
    process.exit(1);
  }

  const dbConfig = getDbConfig();
  const conn =
    "uri" in dbConfig
      ? await mysql.createConnection(dbConfig.uri)
      : await mysql.createConnection(dbConfig);

  const results = [];

  try {
    for (const account of ACCOUNTS) {
      const normalizedEmail = account.email.trim().toLowerCase();

      // Pre-check duplicate before prompting for password
      const [existingRows] = await conn.query(
        "SELECT id, email, role, status FROM users WHERE LOWER(email) = ? LIMIT 1",
        [normalizedEmail]
      );
      if (Array.isArray(existingRows) && existingRows.length > 0) {
        const existing = existingRows[0];
        results.push({
          Email: existing.email,
          "Assigned Role": existing.role,
          "Account Status": existing.status,
          "Creation Result": "SKIPPED (already exists — preserved)",
        });
        continue;
      }

      const plainPassword = await promptConfirmedPassword(account);
      const hashedPassword = await bcrypt.hash(plainPassword, 10);

      await conn.beginTransaction();
      try {
        // Re-check inside transaction to prevent race conditions
        const [txExisting] = await conn.query(
          "SELECT id, email, role, status FROM users WHERE LOWER(email) = ? LIMIT 1 FOR UPDATE",
          [normalizedEmail]
        );
        if (Array.isArray(txExisting) && txExisting.length > 0) {
          await conn.rollback();
          const existing = txExisting[0];
          results.push({
            Email: existing.email,
            "Assigned Role": existing.role,
            "Account Status": existing.status,
            "Creation Result": "SKIPPED (already exists — preserved)",
          });
          continue;
        }

        const [insertUser] = await conn.query(
          `INSERT INTO users (email, password, role, name, status, createdAt, updatedAt)
           VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3))`,
          [normalizedEmail, hashedPassword, account.role, account.name, account.status]
        );
        const userId = Number(insertUser.insertId);

        await conn.query(
          `INSERT INTO user_profiles (userId, firstName, lastName, createdAt, updatedAt)
           VALUES (?, ?, ?, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3))`,
          [userId, account.firstName, account.lastName]
        );

        if (account.createReviewerProfile) {
          const [rpTable] = await conn.query(
            `SELECT COUNT(*) AS cnt FROM information_schema.TABLES
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'reviewer_profiles'`
          );
          if (Number(rpTable?.[0]?.cnt || 0) > 0) {
            await conn.query(
              `INSERT INTO reviewer_profiles (
                 userId, specialty, professionalTitle, institution, areasOfExpertise,
                 verificationStatus, verifiedAt, createdAt, updatedAt
               ) VALUES (?, ?, ?, ?, ?, 'VERIFIED', CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3))`,
              [
                userId,
                "PHARMACIST",
                "Clinical Pharmacist & Herbal Medicine Evaluator",
                "Philippine Pharmacopeia Commission / National Herb Research Center",
                JSON.stringify([
                  "Pharmacology",
                  "Botanical Safety",
                  "Herbal Formulation Review",
                ]),
              ]
            );
          }
        }

        await conn.commit();
        results.push({
          Email: normalizedEmail,
          "Assigned Role": account.role,
          "Account Status": account.status,
          "Creation Result": "CREATED",
        });
      } catch (txErr) {
        await conn.rollback();
        throw txErr;
      }
    }

    console.log("\nAccount Provisioning Summary:");
    console.table(results);
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error("Provisioning failed:", err instanceof Error ? err.message : "Unknown error");
  process.exit(1);
});
