import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";

export async function browserSuite(base) {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    headless: true,
  });
  await mkdir("tmp", { recursive: true });
  const errors = [];
  try {
    async function open(width = 1440, height = 900) {
      const page = await browser.newPage({ viewport: { width, height } });
      page.setDefaultTimeout(9000);
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(base);
      await page.getByText("Welcome back").waitFor();
      return page;
    }
    async function snap(p, name) {
      await p.screenshot({ path: "tmp/" + name + ".png", fullPage: true });
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
        "Overflow on " + name,
      );
    }
    const button = (p, name) => p.getByRole("button", { name, exact: true });
    const p = await open();
    await snap(p, "login");
    await p.setViewportSize({ width: 1366, height: 768 });
    await snap(p, "laptop-login");
    await p.getByLabel("Email address").fill("bilal@shifacare.example");
    await p.locator("#password").fill("Demo123!");
    await button(p, "Sign in").click();
    await p.getByText("My appointments").waitFor();
    await snap(p, "patient");
    await p.setViewportSize({ width: 1440, height: 900 });
    const a = await open(1280, 800);
    await a.getByText("Reception admin").click();
    await a.locator("tbody").getByText("Bilal Hassan").waitFor();
    await snap(a, "reception");
    await p
      .getByLabel("Message the assistant")
      .fill("Parson busy hoon Friday kar do");
    await button(p, "Send message").click();
    await button(p, "Confirm").waitFor();
    await snap(p, "proposal");
    await p.reload();
    await button(p, "Confirm").click();
    await p.locator(".answer.success").waitFor();
    await a.locator(".history article").waitFor();
    assert.match(
      await a.locator(".history article").innerText(),
      /Rescheduled/,
    );
    await a.getByLabel("Filter by doctor").selectOption("nadia");
    assert.equal(await a.locator("tbody tr").count(), 1);
    await a.getByLabel("Filter by date").fill("2026-12-17");
    await a.getByText("No appointments match these filters.").waitFor();
    await a.getByText("Clear filters").click();
    const h = await open(390, 844);
    await snap(h, "phone-login");
    await h.getByText("Hira Siddiqui").click();
    await h.getByText("No upcoming appointments").waitFor();
    await snap(h, "phone-patient");
    await button(h, "Browse slots").click();
    await h.locator("dialog input").fill("2026-12-18");
    await button(h, "Check available slots").click();
    await h.locator(".options button").first().waitFor();
    await snap(h, "phone-slots");
    assert.doesNotMatch(await h.locator(".options").innerText(), /at 11:00/);
    await h.locator(".options button").first().click();
    await button(h, "Confirm").click();
    await h.locator(".visit").waitFor();
    await button(h, "Reschedule").click();
    await h.locator("dialog input").fill("2026-12-21");
    await button(h, "Check available slots").click();
    await h.locator(".options button").first().click();
    await button(h, "Confirm").waitFor();
    assert.match(
      await h.locator(".proposal").last().innerText(),
      /Reschedule appointment/,
    );
    await snap(h, "phone-move");
    await h
      .locator(".proposal")
      .last()
      .getByText("Cancel", { exact: true })
      .click();
    await h.getByText(/No changes made/).waitFor();
    await button(h, "Sign out").click();
    await h.getByText("Welcome back").waitFor();
    await a.setViewportSize({ width: 360, height: 800 });
    await snap(a, "phone-reception");
    await button(a, "Reset demo data").click();
    await a
      .locator("dialog")
      .getByText("Reset demo data", { exact: true })
      .click();
    await a.getByText(/Demo reset complete/).waitFor();
    assert.equal(await a.locator("tbody tr").count(), 3);
    assert.deepEqual(errors, []);
    console.log(
      "PASS Chrome desktop and mobile, session restore, cross-device refresh, filters, manual booking/rescheduling, logout and reset",
    );
  } catch (e) {
    for (const [i, c] of browser.contexts().entries())
      await c
        .pages()[0]
        ?.screenshot({ path: "tmp/failure" + i + ".png", fullPage: true });
    throw e;
  } finally {
    await browser.close();
  }
}
