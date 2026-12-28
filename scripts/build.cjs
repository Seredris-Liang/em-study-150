const { readFileSync, writeFileSync, mkdirSync } = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const katex = require("katex");
process.chdir(path.join(__dirname, ".."));

const read = (file) => readFileSync(file, "utf8").replace(/\r\n/g, "\n");
const src = (file) => read("src/" + file);
mkdirSync("dist", { recursive: true });
const output = (file, data) => writeFileSync(path.join("dist", file), data);
const bank = JSON.parse(src("questions.json"));
const chapters = JSON.parse(src("topics.json"));
assert.equal(bank.length, 150);
assert.equal(new Set(bank.map((r) => r.q)).size, 150, "题目重复");
assert.deepEqual(
  [0, 1, 2].map((t) => bank.filter((r) => r.t === t).length),
  [60, 60, 30],
);
assert.equal(chapters.length, 8);
for (const r of bank) {
  assert(r.q && r.ref && r.e.length);
  if (r.t === 0) assert(r.o.length === 4 && Number.isInteger(r.a) && r.a >= 0 && r.a < 4);
  if (r.t === 1) assert(r.a);
}
function checkMath(value) {
  if (typeof value === "string") {
    const parts = value.split("$");
    assert(parts.length % 2 === 1, "公式分隔符不匹配");
    parts.forEach((x, i) => {
      if (i % 2) katex.renderToString(x.replace(/@([a-zA-Z])/g, "\\mathbf{$1}"), { strict: "error" });
    });
  } else if (value && typeof value === "object") Object.values(value).forEach(checkMath);
}
checkMath([bank, chapters]);

// 将字体、样式和公式渲染引擎内嵌，单个 HTML 文件即可离线使用。
const dist = path.dirname(require.resolve("katex"));
const license = read(path.join(dist, "../LICENSE"));
const mathCSS = read(path.join(dist, "katex.min.css")).replace(
  /src:url\((fonts\/[^)]+\.woff2)\)[^}]+/g,
  (_, file) =>
    "src:url(data:font/woff2;base64," +
    readFileSync(path.join(dist, file)).toString("base64") +
    ') format("woff2")',
);
const notice = "/*\n" + license + "*/\n";
const json = (x) => JSON.stringify(x).replaceAll("<", "\\u003c");
function quiz(standalone) {
  const data = {
    CSS: notice + mathCSS + "\n" + src("view.css"),
    KATEX: notice + read(path.join(dist, "katex.min.js")),
    BANK: json(bank),
    NOTES: json(chapters),
    OFFLINE: String(standalone),
    CLIENT: src("client.js"),
  };
  return src("view.html").replace(/__([A-Z]+)__/g, (_, key) => {
    assert(Object.hasOwn(data, key), key);
    return data[key];
  });
}
output("index.html", quiz(false));
output("em-offline.html", quiz(true));
for (const name of ["answers", "review"]) {
  const render = require("./" + name + ".cjs");
  const html = render({ read: (file) => src("recall/" + file), maths: mathCSS, license });
  output(name + ".html", html);
}
const files = ["index.html", "em-offline.html", "answers.html", "review.html", "guide.pdf"];
const worker = src("sw.js");
const version = createHash("sha256").update(worker);
for (const file of files) version.update(readFileSync(path.join("dist", file)));
output("sw.js", worker.replace("__VERSION__", version.digest("hex").slice(0, 12)));
console.log("已构建 150 道练习、8 个专题、两份简答页和离线缓存脚本。");
