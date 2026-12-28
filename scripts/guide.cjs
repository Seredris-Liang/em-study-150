const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  k = require("katex"),
  { pathToFileURL } = require("node:url"),
  { chromium } = require("playwright-core");
process.chdir(path.join(__dirname, ".."));
const sheets = require("../src/topics.json"),
  read = (f) => fs.readFileSync(f, "utf8"),
  write = fs.writeFileSync;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "em-guide-"));
const htmlPath = path.join(tmp, "guide.html");
const kd = "node_modules/katex/dist/",
  license = read("node_modules/katex/LICENSE");
const maths = read(kd + "katex.min.css").replace(
  /src:url\((fonts\/[^)]+\.woff2)\)[^}]+/g,
  (_, f) =>
    "src:url(data:font/woff2;base64," + fs.readFileSync(kd + f).toString("base64") + ') format("woff2")',
);
let nf = 0;
function fmt(s) {
  if ((s.match(/\$/g) || []).length % 2) throw Error(s);
  return s.replace(/\$([^$]+)\$/g, (_, x) => {
    nf++;
    return k.renderToString(x.replace(/@([a-zA-Z])/g, "\\mathbf{$1}"), { strict: "error" });
  });
}
let outline = sheets
  .map(
    (p, i) =>
      `<section class="paper p${i + 1}"><header><b>工程电磁场　 /　 期末复习提纲</b><span>${p.unit}</span></header><div class="hed"><h1>${p.name}</h1><p>${p.intro}</p></div><main>${p.parts.map(([t, a, b]) => (t === "h" ? `<h2>${a}</h2>` : t === "=" ? `<div class="eq">${fmt(a)}</div>` : `<div class="line ${t === "!" ? "note" : ""}"><b>${a}</b><div>${fmt(b)}</div></div>`)).join("")}</main><footer><span>${["场论基础", "静电场基本方程", "静电场应用", "恒定电场", "恒定磁场", "时变电磁场", "平面行波", "有耗媒质与反射"][i]}</span><b>0${i + 1}　/　08</b></footer></section>`,
  )
  .join("");
write(
  htmlPath,
  `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><title>工程电磁场期末复习提纲</title><style>${maths}
*{box-sizing:border-box}html,body{margin:0;color:#152e43;font-family:"Microsoft YaHei",sans-serif}
@page{size:A4;margin:0}body{print-color-adjust:exact;-webkit-print-color-adjust:exact}
.paper{width:210mm;height:296.6mm;padding:12mm 15mm 10mm;display:flex;flex-direction:column;break-after:page}
.paper:last-child{break-after:auto}header,footer{display:flex;justify-content:space-between;align-items:center;font-size:14px;color:#116760}
header{border-bottom:2px solid #176363;padding-bottom:11px}footer{font-size:13px;border-top:1px solid #b7ced2;padding-top:10px;color:#486373}
h1,h2,p{margin:0}.hed{padding:19px 0 5px}h1{font-size:28px;letter-spacing:.4px}.hed p{font-size:14.8px;color:#4a6171;margin-top:9px;line-height:1.7}
main{display:flex;flex-direction:column;justify-content:space-evenly;min-height:0;flex:1;padding-bottom:12px}main>*{flex:none}
h2{font-size:18px;border-bottom:1px solid #bed3d5;color:#0b5b57;padding:9px 0 7px}
.line{display:grid;grid-template-columns:7.3em auto;gap:10px;font-size:16px;line-height:1.72;padding:4px 0}
.line b{color:#116760}.p5 .line{grid-template-columns:8.15em auto}.note{background:#e9f5f3;margin-top:10px;border-left:3px solid #117a71;padding:12px 12px 12px 15px}.eq{font-size:17px;text-align:center;padding:6px 0}
.katex{font-size:1.08em;white-space:nowrap}.paper.tight .line{font-size:15.4px;line-height:1.64;padding-top:3px;padding-bottom:3px}.paper.tight .note{padding:10px 14px}
.paper.dense .line{font-size:15px;line-height:1.56}.paper.dense .eq{font-size:16px;padding:4px 0}
</style></head><body>${outline}</body></html>`,
);
async function pdf() {
  const b = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "msedge", headless: true });
  try {
    let p = await b.newPage();
    await p.emulateMedia({ media: "print" });
    await p.goto(pathToFileURL(htmlPath).href);
    await p.evaluate(() => document.fonts.ready);
    console.log(
      await p.evaluate(() =>
        [...document.querySelectorAll(".paper")].map((page) => {
          let margin = () =>
            page.querySelector("footer").getBoundingClientRect().top -
            page.querySelector("main").lastElementChild.getBoundingClientRect().bottom;
          for (const style of ["tight", "dense"]) if (margin() < 18) page.classList.add(style);
          return [
            page.className,
            Math.round(margin()),
            [...page.querySelectorAll("main div")].filter((e) => e.scrollWidth - e.clientWidth > 3)
              .length,
          ];
        }),
      ),
    );
    await p.pdf({ path: "dist/guide.pdf", printBackground: true, preferCSSPageSize: true });
  } finally {
    await b.close();
  }
}

pdf().finally(() => {
  fs.rmSync(htmlPath, { force: true });
  fs.rmdirSync(tmp);
});
