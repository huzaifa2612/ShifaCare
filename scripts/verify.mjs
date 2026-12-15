// Read-only dashboard smoke test. Login cookies exist only for the duration of each test.
import assert from "node:assert/strict";
const url = new URL(process.argv[2] || "http://localhost:3000");
if (
  url.protocol !== "https:" &&
  !["localhost", "127.0.0.1"].includes(url.hostname)
)
  throw Error("Use an HTTPS production URL");
const base = url.origin;
const landing = await fetch(base, { redirect: "manual" });
assert.equal(
  landing.status,
  200,
  "The public landing page is blocked or redirects",
);
assert.match(await landing.text(), /ShifaCare/);
for (const id of ["bilal", "usama", "rabia", "hira", "reception"]) {
  const session = (body, cookie = "") =>
    fetch(base + "/api/session", {
      method: "POST",
      headers: { "content-type": "application/json", origin: base, cookie },
      body: JSON.stringify(body),
      redirect: "manual",
    });
  const login = await session({
    action: "login",
    email: id + "@shifacare.example",
    password: "Demo123!",
  });
  assert.equal(login.status, 200, "Login failed for " + id);
  const cookie = login.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie);
  try {
    const data = await (
      await fetch(base + "/api/dashboard", {
        headers: { cookie },
        redirect: "manual",
      })
    ).json();
    assert.equal(data.user.id, id);
    assert.equal(data.doctors.length, 3);
    assert.equal(data.user.role, id === "reception" ? "reception" : "patient");
    console.log("PASS", id, "dashboard", data.today, data.time);
  } finally {
    assert.equal((await session({ action: "logout" }, cookie)).status, 200);
  }
}
