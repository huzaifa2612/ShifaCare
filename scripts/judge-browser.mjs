import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
export async function checkUI(base, db) {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  await mkdir("tmp/judge", { recursive: true });
  const errors = [],
    violations = [];
  const btn = (p, name) => p.getByRole("button", { name, exact: true });
  async function open(width, height, mobile = false) {
    const p = await browser.newPage({
      viewport: { width, height },
      isMobile: mobile,
      hasTouch: mobile,
    });
    p.setDefaultTimeout(8500);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(base);
    await p.getByText("Welcome back").waitFor();
    await p.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    return p;
  }
  async function audit(p, label) {
    await p.screenshot({ path: "tmp/judge/" + label + ".png", fullPage: true });
    const stats = await p.evaluate(async () => {
      const report = await window.axe.run(document, {
        runOnly: {
          type: "tag",
          values: [
            "wcag2a",
            "wcag2aa",
            "wcag21a",
            "wcag21aa",
            "wcag22aa",
            "best-practice",
          ],
        },
      });
      return {
        width: window.innerWidth,
        scroll: document.documentElement.scrollWidth,
        bad: report.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          nodes: v.nodes.map((n) => ({
            selector: n.target.join(" "),
            failure: n.failureSummary,
          })),
        })),
      };
    });
    console.log(
      "UI",
      label,
      stats.width,
      stats.scroll,
      stats.bad.map((v) => v.id),
    );
    if (stats.bad.length) violations.push({ label, bad: stats.bad });
    assert.ok(stats.scroll <= stats.width, "Horizontal overflow in " + label);
  }
  async function hold(sql, act, until) {
    await db.query("BEGIN");
    try {
      await db.query(sql);
      await act();
      await until();
    } finally {
      await db.query("ROLLBACK");
    }
  }
  try {
    console.log("Chrome", browser.version());
    const p = await open(1280, 720),
      a = await open(375, 812, true);
    await audit(p, "login");
    await p.locator("#email").fill("usama@shifacare.example");
    await p.locator("#password").fill("wrong-password");
    await btn(p, "Show password").click();
    assert.equal(await p.locator("#password").getAttribute("type"), "text");
    await btn(p, "Hide password").click();
    await p.locator("#password").press("Enter");
    await p
      .getByRole("alert")
      .filter({ hasText: /Email or password is incorrect/ })
      .waitFor();
    await p.locator("#password").fill("Demo123!");
    await p.locator("#password").press("Enter");
    await p.locator(".visit").waitFor();
    await audit(p, "patient");
    await a.getByText("Reception admin").tap();
    await a.locator("tbody tr").first().waitFor();
    await audit(a, "reception-phone");
    await btn(a, "Refresh").tap();
    await btn(a, "Reset demo data").tap();
    await audit(a, "reset-dialog");
    await btn(a, "Keep data").tap();
    assert.equal(await a.locator("tbody tr").count(), 3);
    const input = p.getByLabel("Message the assistant");
    const send = async (t) => {
      await input.fill(t);
      await input.press("Enter");
    };
    await hold(
      "LOCK TABLE shifa.schedules IN ACCESS EXCLUSIVE MODE",
      () => send("Kal nahi aa sakta, jumma ko 5 baje shift kar do"),
      async () => {
        await p
          .locator(".stage")
          .filter({ hasText: /schedule/ })
          .waitFor({ timeout: 3500 });
        assert.ok(await input.isDisabled());
        await p.screenshot({ path: "tmp/judge/checking.png" });
        console.log("CHECKING", await p.locator(".stage").innerText());
      },
    );
    await btn(p, "Confirm").waitFor();
    assert.match(
      await p.locator(".proposal").innerText(),
      /Friday 18 December 2026 at 17:00/,
    );
    assert.match(
      await p.locator(".visit").innerText(),
      /Wednesday 16 December 2026/,
    );
    await audit(p, "review");
    let began = 0;
    let polls = 0;
    const slowDashboard = async (route) => {
      polls++;
      await new Promise((resolve) => setTimeout(resolve, 5500));
      await route.continue();
    };
    await a.route("**/api/dashboard", slowDashboard);
    await hold(
      "LOCK TABLE shifa.appointments IN SHARE MODE",
      () => btn(p, "Confirm").click(),
      async () => {
        await p
          .locator(".stage")
          .filter({ hasText: /Saving/ })
          .waitFor({ timeout: 3500 });
        assert.ok(await btn(p, "Confirm").isDisabled());
        await p.screenshot({ path: "tmp/judge/saving.png" });
        console.log("SAVING", await p.locator(".stage").innerText());
        began = Date.now();
      },
    );
    await p.locator(".answer.success").waitFor();
    await a
      .locator(".history article")
      .filter({ hasText: /Friday 18 December 2026 at 17:00/ })
      .waitFor({ timeout: 16000 });
    assert.equal(polls, 1, "Overlapping dashboard polls");
    await a.unroute("**/api/dashboard", slowDashboard);
    console.log("PASS single reception poll with 5500 ms network delay");
    assert.match(
      await a.locator("tr").filter({ hasText: "Usama Tariq" }).innerText(),
      /17:00/,
    );
    console.log("SYNC elapsed ms", Date.now() - began);
    await p.reload();
    await p.locator(".visit").filter({ hasText: "17:00" }).waitFor();
    const h = await open(320, 640, true);
    await audit(h, "small-login");
    await h.getByText("Hira Siddiqui").tap();
    await h.locator(".welcome").waitFor();
    await audit(h, "small-patient");
    await btn(h, "Browse slots").tap();
    await audit(h, "booking-dialog");
    await h.keyboard.press("Escape");
    await h.locator(".doctors button").filter({ hasText: "Kashif" }).tap();
    assert.equal(await h.locator("dialog select").inputValue(), "kashif");
    await btn(h, "Close").tap();
    await h
      .getByLabel("Message the assistant")
      .fill("Dentist appointment on Friday at 5pm please");
    await btn(h, "Send message").tap();
    await h.locator(".options button").first().waitFor();
    assert.match(
      await h.locator(".answer").last().innerText(),
      /already booked/,
    );
    await audit(h, "small-conflict");
    assert.ok(
      await h
        .locator(".answer")
        .last()
        .evaluate((el) => {
          const panel = el.closest(".log").getBoundingClientRect(),
            reply = el.getBoundingClientRect();
          return reply.top >= panel.top - 1 && reply.bottom <= panel.bottom + 1;
        }),
      "Conflict explanation must be visible without scrolling up",
    );
    await h.locator(".options button").first().tap();
    await btn(h, "Confirm").waitFor();
    await audit(h, "small-proposal");
    await btn(h, "Confirm").tap();
    await h.locator(".visit").waitFor();
    await h.locator(".visit").getByText("Cancel", { exact: true }).tap();
    await btn(h, "Confirm").waitFor();
    assert.match(
      await h.locator(".proposal").last().innerText(),
      /Cancel appointment/,
    );
    await btn(h, "Confirm").tap();
    await h.getByText("No upcoming appointments").waitFor();
    await audit(h, "small-cancelled");
    const history = h.getByRole("log", { name: "Appointment chat" });
    await history.focus();
    await history.press("Control+Home");
    await h.waitForFunction(
      () => document.querySelector(".log").scrollTop === 0,
    );
    assert.equal(
      await history.evaluate((el) => document.activeElement === el),
      true,
    );
    const q = await open(1024, 768);
    for (const [name, prompt, expect] of [
      ["Rabia Anwar", "Reschedule my appointment", /Which date/],
      [
        "Bilal Hassan",
        "Check dentist availability",
        /available time with Dr. Kashif/,
      ],
      [
        "Usama Tariq",
        "Kal ka time dikha dein",
        /available time with Dr. Nadia/,
      ],
    ]) {
      await q.getByText(name).click();
      await q.locator(".profile").filter({ hasText: name }).waitFor();
      const starter = btn(q, prompt);
      if (name === "Usama Tariq") {
        // This account already has chat history from the test above.
        await q
          .getByLabel("Message the assistant")
          .fill("Kal Dr. Nadia ke khali slots dikha dein");
        await btn(q, "Send message").click();
      } else await starter.click();
      await q.locator(".answer").last().filter({ hasText: expect }).waitFor();
      await btn(q, "Sign out").click();
      await q.getByText("Welcome back").waitFor();
    }
    console.log(
      "PASS remaining quick logins, starter prompts and account switching",
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS Chrome alternate keyboard, mobile touch, negative login, visibility, controls, conflict, confirm and cancel",
    );
  } catch (e) {
    for (const [i, c] of browser.contexts().entries())
      await c.pages()[0]?.screenshot({
        path: "tmp/judge/failure" + i + ".png",
        fullPage: true,
      });
    throw e;
  } finally {
    await writeFile("tmp/judge/axe.json", JSON.stringify(violations, null, 2));
    await browser.close();
  }
  assert.deepEqual(
    violations.map((v) => v.label),
    [],
    "Automated accessibility violations",
  );
}
