"use strict";
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)],
  N = BANK.length,
  ABC = "ABCD",
  types = ["单选题", "填空题", "问答题"],
  sizes = types.map((_, t) => BANK.filter((x) => x.t === t).length);
const key = "em-review:v2:150",
  home = location.origin + location.pathname,
  ids = BANK.map((_, i) => i);
let timer,
  ticker,
  pop,
  screen = "drill",
  activeSheet = 0,
  memoryOnly = false;
function shuffle(arr) {
  let a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function fresh(last, manual = false) {
  let queue = shuffle(ids);
  if (queue[0] === last?.here) [queue[0], queue[1]] = [queue[1], queue[0]];
  return {
    round: last ? last.round + (manual ? 0 : 1) : 1,
    queue,
    here: queue[0],
    done: [],
    correct: 0,
    wrong: last?.wrong || [],
    auto: last?.auto ?? true,
    mode: -1,
    prev: last?.prev || null,
    reply: null,
    draft: "",
    open: false,
  };
}
function restore() {
  try {
    let v = JSON.parse(localStorage.getItem(key));
    if (
      v &&
      v.done.length + v.queue.length === N &&
      new Set([...v.done, ...v.queue]).size === N &&
      [...v.done, ...v.queue].every((i) => BANK[i]) &&
      v.here === (v.reply ? v.done.at(-1) : v.queue[0]) &&
      v.wrong.every((i) => BANK[i])
    )
      return v;
  } catch {}
  return fresh();
}
let state = restore();
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    memoryOnly = true;
    $("#warning").hidden = false;
    $("#warning").textContent = "浏览器未允许本地存储。当前页面可以正常答题，关闭页面后进度可能丢失。";
  }
}
function toast(s) {
  const w = $("#toast");
  w.textContent = s;
  w.hidden = false;
  clearTimeout(pop);
  pop = setTimeout(() => (w.hidden = true), 3200);
}
function m(s) {
  const escape = (x) => x.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  return s
    .split("$")
    .map((x, i) =>
      i % 2
        ? `<span class="math">${katex.renderToString(x.replace(/@([a-zA-Z])/g, "\\mathbf{$1}"), { strict: "error", output: "htmlAndMathml" })}</span>`
        : escape(x).replaceAll("___", '<span class="blank"></span>'),
    )
    .join("");
}
function icon(s) {
  return `<svg class="icon" aria-hidden="true"><use href="#${s}"/></svg>`;
}
function stop() {
  clearTimeout(timer);
  clearInterval(ticker);
  let nxt = $("#next");
  if (nxt) nxt.textContent = state.queue.length ? "下一题" : "查看下一轮";
}
function begin() {
  stop();
  if (!state.auto || state.reply?.paused || screen !== "drill" || !state.reply || document.hidden)
    return;
  let time = state.reply.ok ? 5 : 9;
  const next = $("#next");
  if (!next) return;
  function tick() {
    next.textContent = `${state.queue.length ? "下一题" : "进入下一轮"} · ${time} 秒`;
  }
  tick();
  ticker = setInterval(() => {
    time--;
    if (time > 0) tick();
  }, 1000);
  timer = setTimeout(advance, time * 1000);
}
function remaining(t) {
  return state.queue.filter((i) => BANK[i].t === t).length;
}
function pick() {
  if (state.mode >= 0) {
    const j = state.queue.findIndex((i) => BANK[i].t === state.mode);
    if (j < 0) {
      state.mode = -1;
      toast("这个题型已完成，继续随机练习剩余题目");
    } else state.queue.unshift(...state.queue.splice(j, 1));
  }
  state.here = state.queue[0];
  state.open = false;
  state.reply = null;
  state.draft = "";
  save();
}
function advance() {
  stop();
  if (!state.reply) return;
  if (!state.queue.length) {
    const len = state.correct,
      num = state.round;
    state = fresh(state);
    state.prev = { correct: len, round: num };
    save();
    toast(`第 ${num} 轮已完成，答对 ${len} 题。新一轮已重新抽题`);
  } else pick();
  paint();
  window.scrollTo(0, 0);
}
function setMode(t) {
  let s = state;
  if (t === s.mode) return;
  s.mode = t;
  s.queue = shuffle(s.queue);
  if (!s.reply) {
    if (s.draft || s.open) {
      s.queue = s.queue.filter((n) => n !== s.here);
      s.queue.unshift(s.here);
      toast("已保留当前作答，下一题开始切换");
    } else pick();
  } else toast("下一题开始切换题型");
  save();
  paint();
  window.scrollTo(0, 0);
}
function grade(ok, sel = null) {
  if (state.reply || screen !== "drill") return;
  const n = state.queue.shift();
  state.done.push(n);
  state.reply = { ok, sel };
  state.open = true;
  if (ok) state.correct++;
  else if (!state.wrong.includes(n)) state.wrong.unshift(n);
  save();
  paint();
  if (innerWidth < 760) {
    const b = $(".result");
    if (b && b.getBoundingClientRect().bottom > innerHeight - 12) b.scrollIntoView({ block: "center" });
  }
}
function stats() {
  let count = state.done.length,
    pc = Math.floor((count * 100) / N),
    acc = count ? Math.round((100 * state.correct) / count) + "%" : "—";
  $("#badN").textContent = state.wrong.length;
  $("#eyebrow").textContent = `期末自测　 /　 第 ${state.round} 轮`;
  $("#title").textContent = state.mode < 0 ? "随机刷题" : types[state.mode] + "优先";
  $("#auto").checked = state.auto;
  $("#mobileprogress").innerHTML =
    `<span>本轮 ${count} / ${N}</span><progress value="${count}" max="${N}"></progress><span>正确率 ${acc}</span>`;
  const waves = Array.from(
    { length: 12 },
    (_, i) =>
      `<path d="M-5 ${108 + i * 3} C85 ${45 + i * 5} 170 ${140 - i * 4} 245 ${55 + i * 4} S 327 ${42 + i * 6} 369 ${18 + i * 6}" stroke="currentColor" fill="none" stroke-width="1"/>`,
  ).join("");
  $("#progress").innerHTML =
    `<svg viewBox="0 0 360 150" preserveAspectRatio="none" aria-hidden="true">${waves}</svg><div class="between"><b>本轮进度</b><span>${pc}%</span></div><div class="amount"><strong>${count}</strong> / ${N} 题</div><progress max="${N}" value="${count}"></progress><div class="numbers"><div>答对<b>${state.correct}</b></div><div>答错<b>${count - state.correct}</b></div><div>正确率<b>${acc}</b></div></div>`;
  $("#kinds").innerHTML = types
    .map((name, i) => {
      let left = remaining(i),
        cnt = sizes[i] - left;
      return `<button class="kind ${i === state.mode ? "sel" : ""}" data-kind="${i}" ${!left ? "disabled" : ""} aria-pressed="${i === state.mode}"><div class="between"><span>${name}</span><span>${cnt} / ${sizes[i]}</span></div><progress max="${sizes[i]}" value="${cnt}"></progress></button>`;
    })
    .join("");
  $$("[data-kind]").forEach((b) => (b.onclick = () => setMode(+b.dataset.kind)));
  $("#mix").disabled = state.mode === -1;
  $("#previous").innerHTML = state.prev
    ? `<div class="last">第 ${state.prev.round} 轮完成　·　答对 ${state.prev.correct} / ${N} 题</div>`
    : "";
}
function optionList(r, reply, review = false) {
  return `<div class="options">${r.o
    .map((x, i) => {
      const selected = reply?.sel === i,
        valid = (reply || review) && r.a === i;
      return `<button data-opt="${i}" ${reply || review ? "disabled" : ""} class="option ${valid ? "valid" : selected ? "invalid" : ""}"><i>${ABC[i]}</i><span>${m(x)}</span>${valid || selected ? icon(valid ? "check" : "x") : ""}</button>`;
    })
    .join("")}</div>`;
}
function details(r) {
  return `<div class="answer"><b>${r.t === 0 ? "正确答案　" + ABC[r.a] : r.t === 1 ? "参考答案" : "答题要点"}</b>${r.t === 1 ? `<div class="standard">${m(r.a)}</div>` : ""}${r.t === 2 ? `<ol>${r.e.map((v) => `<li>${m(v)}</li>`).join("")}</ol>` : `<p>${m(r.e[0])}</p>`}</div>`;
}
function paint() {
  stop();
  stats();
  const s = state,
    r = BANK[s.here],
    choice = r.t === 0,
    rep = s.reply;
  let btn = rep
    ? `<button class="primary" id="next">${s.queue.length ? "下一题" : "进入下一轮"}</button>`
    : s.open
      ? '<button class="secondary" id="no">还没掌握</button><button class="primary" id="yes">答对了</button>'
      : !choice
        ? '<button class="primary" id="show">核对答案</button>'
        : '<span class="hint">选择一项即可判题</span>';
  $("#question").innerHTML =
    `<div class="between topline"><div class="tag tag${r.t}">${types[r.t]}</div><span>${r.ref}</span></div>
${r.h ? `<h2 class="essay">${r.h}</h2>` : ""}<div class="stem">${m(r.q)}</div>
${choice ? optionList(r, rep) : `<textarea spellcheck="false" rows="${r.t === 1 ? 2 : 5}" aria-label="我的答案" placeholder="${r.t === 1 ? "可输入答案，多个空用逗号隔开" : "写下关键步骤，也可以先在纸上作答"}" ${s.open ? "readonly" : ""}></textarea><p class="hint">${s.open ? "请按公式和要点自评，等价表达也可算对。" : "支持心算或纸笔作答，核对后请自行评分。"}</p>`}
${rep ? `<div class="result ${rep.ok ? "correct" : "incorrect"}" role="status">${icon(rep.ok ? "check" : "x")}${rep.ok ? "回答正确" : "已加入错题本"}${!s.queue.length ? "　·　本轮完成，答对 " + s.correct + " 题" : ""}</div>` : ""}
${s.open ? details(r) : ""}
<div class="controls"><div>${!rep && !s.open && s.queue.length > 1 ? `<button class="text" id="later">${icon("shuffle")}稍后再做</button>` : rep && s.auto && !s.reply.paused ? '<button id="pause" class="text">暂停倒计时</button>' : ""}</div><div class="ctas">${btn}</div></div>`;
  const input = $("textarea");
  if (input) {
    input.value = s.draft;
    input.oninput = () => {
      state.draft = input.value;
      save();
    };
  }
  $$("#question [data-opt]").forEach(
    (b) => (b.onclick = () => grade(+b.dataset.opt === r.a, +b.dataset.opt)),
  );
  if ($("#show"))
    $("#show").onclick = () => {
      state.open = true;
      save();
      paint();
      if ($(".answer").getBoundingClientRect().bottom > innerHeight)
        $(".answer").scrollIntoView({ block: "start" });
    };
  if ($("#yes")) {
    $("#yes").onclick = () => grade(true);
    $("#no").onclick = () => grade(false);
  }
  if ($("#pause"))
    $("#pause").onclick = () => {
      stop();
      state.reply.paused = true;
      save();
      $("#pause").hidden = true;
    };
  if ($("#later"))
    $("#later").onclick = () => {
      if (s.draft && !confirm("暂时跳过会清空这道题的草稿，确定继续吗？")) return;
      if (s.mode >= 0 && remaining(s.mode) < 2) s.mode = -1;
      s.queue.push(s.queue.shift());
      pick();
      paint();
      window.scrollTo(0, 0);
    };
  if ($("#next")) $("#next").onclick = advance;
  begin();
}
function mistakes() {
  $("#review").innerHTML =
    `<div class="intro"><div><p class="minor">跨轮保留　 /　 共 ${state.wrong.length} 题</p><h1>错题本</h1></div><button class="secondary" id="return">继续刷题</button></div><p class="desc">点开题目核对解析，掌握后可移出。这里的操作不影响本轮进度。</p>` +
    (state.wrong.length
      ? state.wrong
          .map((n, j) => {
            let r = BANK[n];
            return `<details class="wrong"><summary><small>${types[r.t]}　${r.ref}</small><div>${m(r.h || r.q)}</div></summary>${r.h ? `<div class="stem">${m(r.q)}</div>` : ""}${r.t === 0 ? optionList(r, null, true) : ""}${details(r)}<button class="secondary" data-remove="${n}">已掌握，移出错题本</button></details>`;
          })
          .join("")
      : '<div class="empty"><h2>还没有错题</h2><p>选错的单选题和自评未掌握的题目会出现在这里。</p></div>');
  $("#return").onclick = () => switchTo("drill");
  $$("[data-remove]").forEach(
    (b) =>
      (b.onclick = () => {
        state.wrong = state.wrong.filter((i) => i !== +b.dataset.remove);
        save();
        $("#badN").textContent = state.wrong.length;
        if (state.wrong.length) b.closest("details").remove();
        else mistakes();
      }),
  );
}
function notes() {
  const c = CHAPTERS[activeSheet];
  $("#notes").innerHTML =
    `<div class="intro"><div><p class="minor">考前梳理　 /　 8 个专题</p><h1>复习提纲</h1></div>${STANDALONE ? '<button id="print" class="secondary">打印提纲</button>' : '<a class="secondary" href="guide.pdf" target="_blank" rel="noopener">打开 PDF</a>'}</div>
${STANDALONE ? "" : '<div class="study-links"><a href="answers.html" target="_blank" rel="noopener">12 题考场简答</a><a href="review.html" target="_blank" rel="noopener">简答背诵与推导</a></div>'}
<div class="notelayout"><div class="topics">${CHAPTERS.map((ch, i) => `<button data-topic="${i}" class="${i === activeSheet ? "sel" : ""}">${ch.unit.split(" · ")[0]}　${["基础对照", "静电场", "镜像与电容", "恒定电场", "恒定磁场", "麦氏方程", "能量与波", "衰减与反射"][i]}</button>`).join("")}</div>
<div class="read">${CHAPTERS.map((c, j) => `<article class="${j === activeSheet ? "chosen" : ""}"><p class="minor">${c.unit}</p><h2>${c.name}</h2><p class="desc">${c.intro}</p>${c.parts.map(([t, a, b]) => (t === "h" ? `<h3>${a}</h3>` : t === "=" ? `<div class="eq">${m(a)}</div>` : `<div class="point ${t === "!" ? "focus" : ""}"><b>${a}</b><div>${m(b)}</div></div>`)).join("")}</article>`).join("")}</div></div>`;
  $$("[data-topic]").forEach(
    (b) =>
      (b.onclick = () => {
        activeSheet = +b.dataset.topic;
        $$(".topics button").forEach((btn, i) => btn.classList.toggle("sel", i === activeSheet));
        $$(".read article").forEach((a, i) => a.classList.toggle("chosen", i === activeSheet));
        window.scrollTo(0, 0);
      }),
  );
  if ($("#print")) $("#print").onclick = () => window.print();
}
function switchTo(v) {
  stop();
  screen = v;
  $$("nav button").forEach((b) => {
    b.classList.toggle("active", b.dataset.nav === v);
    $("#" + b.dataset.nav).hidden = b.dataset.nav !== v;
  });
  if (v === "drill") paint();
  if (v === "review") mistakes();
  if (v === "notes") notes();
  window.scrollTo(0, 0);
}
$$("nav button").forEach((b) => (b.onclick = () => switchTo(b.dataset.nav)));
$("#auto").onchange = () => {
  state.auto = $("#auto").checked;
  save();
  paint();
};
$("#mix").onclick = () => setMode(-1);
$("#restart").onclick = () => {
  stop();
  if (confirm("清空本轮进度并重新随机排序？错题本会保留。")) {
    state = fresh(state, true);
    save();
    paint();
    window.scrollTo(0, 0);
  } else begin();
};
// 仅在已部署的网页分享当前路径，不携带查询参数、本机路径或答题记录。
const local =
  !/^https?:$/.test(location.protocol) ||
  ["localhost", "127.0.0.1", "[::1]", "0.0.0.0"].includes(location.hostname);
$("#share").hidden = STANDALONE || local;
$("#share").onclick = async () => {
  try {
    await navigator.clipboard.writeText(home);
    toast("链接已复制，分享时不包含答题记录");
  } catch {
    $("#address").value = home;
    $("#sharebox").showModal();
    $("#address").select();
  }
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
  else begin();
});
window.addEventListener("storage", (e) => {
  if (e.key === key && e.newValue) {
    state = restore();
    switchTo(screen);
  }
});
if (STANDALONE) {
  $("#offline").hidden = true;
  $("#storage").textContent = "单文件离线版 · 每轮 150 题，进度保存在当前浏览器。";
}
if (!STANDALONE && /^https?:$/.test(location.protocol)) {
  const label = $("#cache");
  label.hidden = false;
  const fallback = () => {
    label.textContent = "如需断网刷题，请先点“保存离线版”。";
  };
  if ("serviceWorker" in navigator && "caches" in window) {
    label.textContent = "正在缓存题库和提纲，首次加载请保持联网。";
    const timeout = setTimeout(fallback, 22000);
    navigator.serviceWorker
      .register("./sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then(async (reg) => {
        if (!navigator.serviceWorker.controller)
          await new Promise((resolve) =>
            navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true }),
          );
        const good = await Promise.all(
          ["./", "./guide.pdf", "./em-offline.html", "./answers.html", "./review.html"].map((url) =>
            caches.match(url),
          ),
        );
        clearTimeout(timeout);
        if (good.every((r) => r && r.ok)) {
          label.classList.add("cached");
          label.innerHTML = icon("check") + "离线已就绪，可在本浏览器断网刷题。";
        } else fallback();
      })
      .catch(() => {
        clearTimeout(timeout);
        fallback();
      });
  } else fallback();
}

save();
paint();
