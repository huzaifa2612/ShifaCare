import { readFile } from "node:fs/promises";
import { randomBytes, scryptSync } from "node:crypto";
import pg from "pg";
import { connectionOptions } from "../lib/connection.mjs";
import { pathToFileURL } from "node:url";
export async function install(connectionString) {
  if (!connectionString) throw Error("Missing DATABASE_URL");
  const client = new pg.Client(connectionOptions(connectionString));
  await client.connect();
  try {
    await client.query("begin");
    await client.query(
      await readFile(new URL("../db/001_clinic.sql", import.meta.url), "utf8"),
    );
    for (const [id, name] of Object.entries({
      bilal: "Bilal Hassan",
      usama: "Usama Tariq",
      rabia: "Rabia Anwar",
      hira: "Hira Siddiqui",
      reception: "Reception",
    })) {
      const salt = randomBytes(16).toString("hex");
      const hash =
        salt + ":" + scryptSync("Demo123!", salt, 64).toString("hex");
      await client.query("insert into shifa.users values($1,$2,$3,$4,$5)", [
        id,
        name,
        id + "@shifacare.example",
        hash,
        id === "reception" ? "reception" : "patient",
      ]);
    }
    await client.query(
      await readFile(new URL("../db/seed.sql", import.meta.url), "utf8"),
    );
    await client.query("commit");
    console.log("Installed new shifa schema, 5 logins and 3 visits.");
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    await client.end();
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (!process.env.DATABASE_URL) process.loadEnvFile(".env.local");
  try {
    await install(process.env.DATABASE_URL);
  } catch (e) {
    console.error(
      "Could not install the clinic schema. Verify the encoded connection URI, permissions and schema state.",
      /^[A-Z_0-9]+$/.test(e.code) ? e.code : "configuration error",
    );
    process.exitCode = 1;
  }
}
