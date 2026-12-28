const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

const file = (name) => path.resolve(__dirname, "..", "dist", name);
const server = http.createServer((req, res) => {
  const name = req.url.slice(1) || "index.html";
  if (
    !["index.html", "em-offline.html", "answers.html", "review.html", "sw.js", "guide.pdf"].includes(
      name,
    )
  )
    return res.writeHead(404).end();
  res.setHeader(
    "Content-Type",
    name.endsWith("js")
      ? "text/javascript"
      : name.endsWith("pdf")
        ? "application/pdf"
        : "text/html;charset=utf-8",
  );
  fs.createReadStream(file(name)).pipe(res);
});

async function smoke() {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
    headless: true,
  });
  const issues = [];
  try {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const base = "http://127.0.0.1:" + server.address().port + "/";
    const cx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    cx.on("request", (r) => {
      if (/^https?:/.test(r.url()) && !r.url().startsWith(base))
        issues.push("External request " + r.url());
    });
    const p = await cx.newPage();
    p.setDefaultTimeout(12000);
    p.on("pageerror", (e) => issues.push(e.message));
    await p.goto(base);
    await p.waitForSelector("#cache.cached");
    await p.click('[data-nav="notes"]');
    assert.deepEqual(
      await p.locator(".study-links a").evaluateAll((as) => as.map((a) => a.getAttribute("href"))),
      ["answers.html", "review.html"],
    );
    await cx.setOffline(true);
    await p.reload();
    await p.waitForSelector("#question .stem");
    for (const [name, answers] of [
      ["answers.html", 13],
      ["review.html", 14],
    ]) {
      await p.goto(base + name);
      await p.click("#hideall");
      assert.equal(await p.locator(".answer:visible").count(), 0);
      await p.locator(".question").first().click();
      assert.equal(await p.locator(".answer:visible").count(), 1);
      await p.click("#showall");
      assert.equal(await p.locator(".answer:visible").count(), answers);
    }
    await p.goto(pathToFileURL(file("em-offline.html")).href);
    assert.equal(await p.locator("#share").isVisible(), false);
    await p.click("label.switch");
    assert.equal(await p.isChecked("#auto"), false);
    await p.click('[data-kind="1"]');
    await p.fill("textarea", "草稿");
    await p.reload();
    assert.equal(await p.locator("textarea").inputValue(), "草稿");
    const stats = await p.evaluate(() => {
      const seen = [],
        types = [0, 0, 0];
      while (state.round === 1 && seen.length < 151) {
        const id = state.here,
          r = BANK[id];
        seen.push(id);
        types[r.t]++;
        if (r.t === 0) document.querySelectorAll("#question [data-opt]")[r.a].click();
        else {
          document.querySelector("#show").click();
          document.querySelector(seen.length === 1 ? "#no" : "#yes").click();
        }
        if (!document.querySelector(".answer")) throw Error("Missing answer: " + id);
        document.querySelector("#next").click();
      }
      switchTo("review");
      const errors = document.querySelectorAll("#review details").length;
      document.querySelector("[data-remove]").click();
      switchTo("notes");
      const topics = document.querySelectorAll("[data-topic]");
      topics.forEach((t) => t.click());
      return {
        types,
        unique: new Set(seen).size,
        round: state.round,
        done: state.done.length,
        correct: state.prev.correct,
        wrong: errors,
        remaining: state.wrong.length,
        changed: state.queue.join() !== seen.join(),
        topics: topics.length,
      };
    });
    assert.deepEqual(stats, {
      types: [60, 60, 30],
      unique: 150,
      round: 2,
      done: 0,
      correct: 149,
      wrong: 1,
      remaining: 0,
      changed: true,
      topics: 8,
    });
    assert.deepEqual(issues, []);
    console.log("Offline smoke test passed", stats);
  } finally {
    server.close();
    await browser.close();
  }
}
smoke().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
