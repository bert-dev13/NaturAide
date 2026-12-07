import pool from "../src/lib/db";

async function main() {
  console.log("Checking natureaide_db table health...");

  const [tables]: any = await pool.query("SHOW TABLES");
  const names = tables.map((r: any) => Object.values(r)[0]);
  console.log(`Tables listed: ${names.length}`);
  console.log("Has users in SHOW TABLES:", names.includes("users"));

  try {
    const [status]: any = await pool.query("SHOW TABLE STATUS LIKE 'users'");
    console.log("users STATUS:", status?.[0] || null);
  } catch (e: any) {
    console.error("SHOW TABLE STATUS failed:", e.message);
  }

  try {
    await pool.query("CHECK TABLE users");
  } catch (e: any) {
    console.error("CHECK TABLE users:", e.message, e.errno);
  }

  try {
    const [rows]: any = await pool.query("SELECT COUNT(*) AS n FROM users");
    console.log("users COUNT ok:", rows);
  } catch (e: any) {
    console.error("SELECT users failed:", e.message, "errno=", e.errno);
  }

  // Detect other broken tables (errno 1932)
  const broken: string[] = [];
  for (const name of names) {
    try {
      await pool.query(`SELECT 1 FROM \`${name}\` LIMIT 1`);
    } catch (e: any) {
      if (e.errno === 1932 || String(e.message || "").includes("doesn't exist in engine")) {
        broken.push(String(name));
      }
    }
  }
  console.log("Broken engine tables:", broken);

  await pool.end();
}

main().catch(async (e) => {
  console.error(e);
  try {
    await pool.end();
  } catch {}
  process.exit(1);
});
