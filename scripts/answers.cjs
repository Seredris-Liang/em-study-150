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
  for (const raw of read("answers.txt").split(/\r?\n/)) {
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
  const ids = pages.flatMap((p) => p.qs.map((c) => c.heading[0]));
  assert.deepEqual(ids, [
    "A",
    "B",
    "0-8",
    "0-9",
    "0-10",
    "2-1",
    "2-3",
    "6-1",
    "6-5",
    "7-1",
    "7-2",
    "7-3",
    "7-4",
  ]);
  const titles = ["6-19 两种答法", "预篇 · 第 2 章", "第 6、7 章"];
  let chapters = pages
    .map(({ meta: [topic, ch, hint], qs, note }, i) => {
      let items = qs
        .map(({ heading: [id, q], body: rows }, j) => {
          let n = 0;
          let lines = rows
            .map(([tag, a, b, c], r) => {
              if (tag === "%")
                return `<div class="law"><div class="lawname"><span>（${++n}）</span>${a}</div><div class="formula">${fmt(b)}</div><div class="mean">${fmt(c)}</div></div>`;
              if (tag === "=") return `<div class="eq">${fmt(a)}</div>`;
              let t = fmt(a).replace(/^(（\d）|相同点　|不同点　)/, "<strong>$1</strong>");
              return `<p>${t}</p>`;
            })
            .join("");
          if (!i) assert.equal(n, 4);
          let noteText = !i && j === 1 ? `<p class="explain">${fmt(note[0])}</p>` : "";
          return `<article data-q="${id}"><button class="question" aria-expanded="true" aria-controls="answer${i}-${j}"><span class="id">${id}</span><span>${q}</span><i aria-hidden="true"></i></button><div class="answer" id="answer${i}-${j}"><b class="ans">答</b><div class="lines">${lines}${noteText}</div></div></article>`;
        })
        .join("");
      return `<section class="paper p${i + 1}" id="page${i + 1}">
<header><div><span class="lmark"></span>工程电磁场　 /　 考场简答</div><span>${i ? ch : "习题 6-19"}</span></header>
<div class="caption"><h1>${topic}</h1><div>${hint}</div></div>
<div class="content">${items}</div>
<footer><div>${i ? "工程电磁场　 /　 简答题参考答案" : "习题 6-19　 /　 麦克斯韦方程组及其物理意义"}</div><span>${i ? "0" + i + "　/　02" : "01　/　01"}</span></footer>
</section>`;
    })
    .join("");
  const actions = `<div class="web"><div class="wrap"><div class="wh"><strong>工程电磁场 · 考场简答</strong><span>12 道简答题</span></div>
<div class="control"><button id="hideall">遮住答案</button><button id="showall">展开全部</button><button id="print">打印答案</button></div>
<p>点击题目可单独展开或收起答案。6-19 的两种问法可分别默写。</p>
<nav>${titles.map((s, i) => `<a href="#page${i + 1}">${s}</a>`).join("")}</nav></div></div>`;
  console.log(nf, ids);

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
  const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#0b5460"><title>工程电磁场 · 考场简答</title><style>/*${license}*/${maths}\n${read("answers.css")}</style></head><body>${actions}<main>${chapters}</main><script>${script}</script></body></html>`;

  return html;
};
