const assert = require("node:assert/strict"),
  k = require("katex");
module.exports = function render({ read, maths, license }) {
  let nf = 0;
  function fmt(s) {
    if ((s.match(/\$/g) || []).length % 2) throw Error(s);
    return s
      .split("$")
      .map((x, i) =>
        i % 2
          ? (nf++,
            `<span class="math">${k.renderToString(x.replace(/@([a-zA-Z])/g, "\\mathbf{$1}"), { strict: "error" })}</span>`)
          : x.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"),
      )
      .join("");
  }
  const pages = [];
  let pg, card;
  for (const raw of read("review.txt").split(/\r?\n/)) {
    if (!raw.trim()) continue;
    const k = raw[0],
      parts = raw.slice(1).split("|");
    if (k === "#") {
      pg = { meta: parts, qs: [], note: null };
      pages.push(pg);
    } else if (k === "?") {
      card = { heading: parts, body: [] };
      pg.qs.push(card);
    } else if (k === "!") pg.note = parts;
    else card.body.push([k, ...parts]);
  }
  const ids = pages.flatMap((s) => s.qs.map((c) => c.heading[0])).filter((i) => /^\d+-\d+$/.test(i));
  assert.deepEqual(ids, [
    "0-8",
    "0-9",
    "0-10",
    "2-1",
    "2-3",
    "6-1",
    "6-5",
    "6-19",
    "7-1",
    "7-2",
    "7-3",
    "7-4",
  ]);
  function body(rows) {
    let out = "",
      tab = false,
      matrix = false;
    for (const [key, a, b, c, d] of rows) {
      if (tab && key !== "~") {
        out += "</div>";
        tab = false;
      }
      if (matrix && key !== "%") {
        out += "</div>";
        matrix = false;
      }
      if (key === ">") out += `<p>${fmt(a)}</p>`;
      if (key === ":") out += `<div class="line"><b>${fmt(a)}</b><div>${fmt(b)}</div></div>`;
      if (key === "=") out += `<div class="eq">${fmt(a)}</div>`;
      if (key === "~") {
        if (!tab) {
          out += '<div class="wave">';
          tab = true;
        }
        out += `<div class="waverow"><b>${fmt(a)}</b><div>${fmt(b)}</div><div>${fmt(c)}</div></div>`;
      }
      if (key === "%") {
        if (!matrix) {
          out += `<div class="matrix"><div class="mtop"><b>定律</b><b>A　微分形式</b><b>B　积分形式</b></div>`;
          matrix = true;
        }
        out += `<div class="mr"><b>${a}</b><div class="a">${fmt(b)}</div><div class="b">${fmt(c)}</div><p>${fmt(d)}</p></div>`;
      }
    }
    if (tab || matrix) out += "</div>";
    return out;
  }
  const titles = ["预篇", "静电与时变场", "麦氏方程", "两法演算", "波的定义", "场的关系"];
  const loc = [
    "0-8 · 0-9 · 0-10",
    "2-1 · 2-3 · 6-1 · 6-5",
    "6-19 · A 与 B",
    "6-19 · 推导与例题",
    "7-1 · 7-2",
    "7-3 · 7-4",
  ];
  const num = (x) => String(x).padStart(2, "0");
  const chapters = pages
    .map(({ meta: [ch, h, k, desc], qs, note }, i) => {
      let items = qs
        .map(
          ({ heading: [id, q, cue], body: rows }, j) =>
            `<article data-q="${id}"><button class="question" aria-expanded="true" aria-controls="answer${i}-${j}"><span class="id">${id}</span><span>${q}</span><i aria-hidden="true"></i></button><div class="answer" id="answer${i}-${j}"><div class="hint">${cue}</div>${body(rows)}</div></article>`,
        )
        .join("");
      return `<section class="paper p${i + 1}" id="page${i + 1}">
<header><div><span class="lmark"></span>工程电磁场　 /　 简答题背诵提纲</div><span>${ch}</span></header>
<div class="caption"><h1>${h}</h1><div>${loc[i]}</div></div>
<div class="lead"><b>${k}</b><span>${fmt(desc)}</span></div>
<div class="content">${items}</div>
${note ? `<div class="recap"><b>${note[0]}</b><div>${fmt(note[1])}</div></div>` : ""}
<footer><div>${titles.map((s, j) => `<a href="#page${j + 1}" class="${i === j ? "sel" : ""}">${s}</a>`).join("")}</div> <span>${num(i + 1)}　/　06</span></footer>
</section>`;
    })
    .join("");
  console.log("Formula count", nf, "pages", pages.length);
  const actions = `<div class="web"><div class="wrap"><div class="wh"><strong>工程电磁场</strong><span>12 道简答　 /　 附推导</span></div>
<div class="control"><button id="hideall">遮住答案</button><button id="showall">展开全部</button><button id="print">打印提纲</button></div>
<p>点题目可展开或收起答案。6-19 可分别默写 A、B 两组方程，推导和算例供补充练习。</p>
<nav>${titles.map((s, i) => `<a href="#page${i + 1}">${s}</a>`).join("")}</nav></div></div>`;
  const script = `const $$=x=>Array.from(document.querySelectorAll(x));
function fit(){
 if(matchMedia('print').matches)return;
 $$('[class="math"]').forEach(el=>el.style.removeProperty('--mf'));
 const over=$$('[class="math"]').filter(el=>el.clientWidth>0&&el.clientWidth+1<el.scrollWidth).map(el=>[el,Math.max(.91,1.075*el.clientWidth/el.scrollWidth)]);
 over.forEach(([el,f])=>el.style.setProperty('--mf',f+'em'));
}
window.addEventListener('resize',fit);document.fonts.ready.then(fit);
function fold(btn,on){btn.setAttribute('aria-expanded',String(on));btn.closest('article').classList.toggle('folded',!on);if(on){cancelAnimationFrame(window._tick);window._tick=requestAnimationFrame(fit)}}
function all(on){$$('.question').forEach(btn=>fold(btn,on));$$('.lead,.recap').forEach(el=>el.classList.toggle('folded',!on))}
$$('.question').forEach(btn=>btn.onclick=()=>fold(btn,btn.getAttribute('aria-expanded')!=='true'));
document.querySelector('#hideall').onclick=()=>all(false);
document.querySelector('#showall').onclick=()=>all(true);
document.querySelector('#print').onclick=()=>window.print();
`;
  const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#0b5460"><title>工程电磁场 · 简答背诵与麦克斯韦方程组</title><style>/*${license}*/${maths}\n${read("review.css")}</style></head><body>${actions}<main>${chapters}</main><script>${script}</script></body></html>`;

  return html;
};
