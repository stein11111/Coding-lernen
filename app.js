/* Code Lernen – Python & C Kurs-App */
(() => {
"use strict";
const COURSES = window.COURSES;
const $app = document.getElementById("app");
const LS_KEY = "codelernen.v1";

/* ---------------- state ---------------- */
const state = load();
function load() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(LS_KEY)) || {}; } catch (e) {}
  s.xp = s.xp || 0;
  s.lessons = s.lessons || {};
  s.code = s.code || {};
  s.play = s.play || {};
  s.streak = s.streak || { last: null, count: 0 };
  s.lastLesson = s.lastLesson || {};
  return s;
}
function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) {} }
function L(id) { return (state.lessons[id] = state.lessons[id] || { read: false, quiz: 0, tasks: {} }); }
function today() { const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
function touchStreak() {
  const t = today();
  if (state.streak.last === t) return;
  const y = new Date(); y.setDate(y.getDate() - 1);
  const ys = y.getFullYear() + "-" + (y.getMonth() + 1) + "-" + y.getDate();
  state.streak.count = state.streak.last === ys ? state.streak.count + 1 : 1;
  state.streak.last = t;
}
function addXP(n, msg) {
  state.xp += n; touchStreak(); save();
  toast((msg ? msg + " " : "") + "+" + n + " XP");
}
function streakNow() {
  const t = today(); const y = new Date(); y.setDate(y.getDate() - 1);
  const ys = y.getFullYear() + "-" + (y.getMonth() + 1) + "-" + y.getDate();
  return state.streak.last === t || state.streak.last === ys ? state.streak.count : 0;
}
function lessonProgress(les) {
  const p = L(les.id);
  const tasksDone = les.tasks.filter((_, i) => p.tasks[i]).length;
  const parts = [p.read ? 1 : 0, les.quiz.length ? Math.min(1, p.quiz / 0.7) : 1, les.tasks.length ? tasksDone / les.tasks.length : 1];
  return { pct: (parts[0] + parts[1] + parts[2]) / 3, tasksDone, done: p.read && (p.quiz >= 0.7 || !les.quiz.length) && tasksDone === les.tasks.length };
}
function courseProgress(c) {
  const ps = c.lessons.map(lessonProgress);
  return { pct: ps.reduce((a, b) => a + b.pct, 0) / ps.length, done: ps.filter((p) => p.done).length };
}
function nextLesson(c) {
  const last = state.lastLesson[c.id];
  if (last) { const les = c.lessons.find((l) => l.id === last); if (les && !lessonProgress(les).done) return les; }
  return c.lessons.find((l) => !lessonProgress(l).done) || c.lessons[c.lessons.length - 1];
}

/* ---------------- helpers ---------------- */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let toastT;
function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 1800);
}
function inline(s) {
  // inline code, bold
  const parts = s.split(/(`[^`]+`)/g);
  return parts.map((p) => {
    if (/^`[^`]+`$/.test(p)) return "<code>" + esc(p.slice(1, -1)) + "</code>";
    return esc(p).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  }).join("");
}

/* ---------------- syntax highlight ---------------- */
const KW = {
  c: "int float double char void return if else for while do switch case break continue default const struct sizeof long short unsigned signed typedef static enum",
  py: "def return if elif else for while in not and or True False None import from as try except finally break continue pass class lambda with global is raise del yield",
};
const BI = {
  c: "printf scanf puts putchar getchar strlen strcpy strcat strcmp strncmp sqrt pow abs rand srand",
  py: "print input int float str len range list dict sum max min round type abs sorted enumerate bool set tuple zip",
};
function highlight(code, lang) {
  const kw = new Set(KW[lang].split(" ")), bi = new Set(BI[lang].split(" "));
  const re = lang === "c"
    ? /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|("(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?)|(^[ \t]*#\s*\w+[^\n]*)|\b(\d+\.?\d*[fF]?)\b|([A-Za-z_]\w*)/gm
    : /(#[^\n]*)|([rRbBfF]{0,2}(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?))|(@\w+)|\b(\d+\.?\d*)\b|([A-Za-z_]\w*)/gm;
  let out = "", last = 0, m;
  while ((m = re.exec(code))) {
    out += esc(code.slice(last, m.index));
    const t = m[0];
    if (m[1]) out += '<span class="c">' + esc(t) + "</span>";
    else if (m[2]) out += '<span class="s">' + esc(t) + "</span>";
    else if (m[3]) out += lang === "c" ? '<span class="p">' + esc(t) + "</span>" : '<span class="f">' + esc(t) + "</span>";
    else if (m[4]) out += '<span class="n">' + esc(t) + "</span>";
    else if (kw.has(t)) out += '<span class="k">' + t + "</span>";
    else if (bi.has(t)) out += '<span class="b">' + t + "</span>";
    else if (code[re.lastIndex] === "(") out += '<span class="f">' + t + "</span>";
    else out += esc(t);
    last = re.lastIndex;
    if (t === "") re.lastIndex++;
  }
  return out + esc(code.slice(last));
}

/* ---------------- markdown ---------------- */
function md(text, lang) {
  const lines = text.split("\n");
  let html = "", i = 0, blockN = 0;
  while (i < lines.length) {
    const ln = lines[i];
    if (/^```/.test(ln)) {
      const blang = ln.slice(3).trim();
      const buf = []; i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      const code = buf.join("\n");
      const runnable = (blang === "c" && /int main/.test(code)) || blang === "python";
      const l = blang === "python" ? "py" : blang === "c" ? "c" : lang;
      html += '<div class="codeblock"><pre>' + (blang ? highlight(code, l) : esc(code)) + "</pre>" +
        (runnable ? '<div class="cb-bar"><small>Beispiel</small><button class="btn small alt" data-try="' + blockN + '" data-lang="' + l + '">▶ Ausprobieren</button></div>' : "") + "</div>";
      if (runnable) md.blocks[blockN] = code;
      blockN++;
      continue;
    }
    if (/^\|/.test(ln)) {
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
      const cells = (r) => r.replace(/\\\|/g, "\u0001").replace(/^\||\|$/g, "").split("|").map((c) => inline(c.trim().replace(/\u0001/g, "|")));
      html += "<table><tr>" + cells(rows[0]).map((c) => "<th>" + c + "</th>").join("") + "</tr>";
      rows.slice(2).forEach((r) => (html += "<tr>" + cells(r).map((c) => "<td>" + c + "</td>").join("") + "</tr>"));
      html += "</table>";
      continue;
    }
    if (/^- /.test(ln)) {
      html += "<ul>";
      while (i < lines.length && /^- /.test(lines[i])) html += "<li>" + inline(lines[i++].slice(2)) + "</li>";
      html += "</ul>";
      continue;
    }
    if (/^\d+\. /.test(ln)) {
      html += "<ol>";
      while (i < lines.length && /^\d+\. /.test(lines[i])) html += "<li>" + inline(lines[i++].replace(/^\d+\. /, "")) + "</li>";
      html += "</ol>";
      continue;
    }
    if (!ln.trim()) { i++; continue; }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(```|\||- |\d+\. )/.test(lines[i])) buf.push(inline(lines[i++]));
    html += "<p>" + buf.join("<br>") + "</p>";
  }
  return html;
}
md.blocks = {};

/* ---------------- code runner ---------------- */
const Runner = {
  workers: {}, seq: 0, pyReady: false, pyLoading: null,
  worker(lang) {
    if (!this.workers[lang]) {
      const w = new Worker(lang === "c" ? "c-worker.js" : "py-worker.js");
      w.pending = {};
      w.onmessage = (e) => {
        const d = e.data;
        if (d.ready) { this.pyReady = true; document.querySelectorAll(".pyload").forEach((x) => x.remove()); return; }
        if (d.loadError) { Object.values(w.pending).forEach((p) => p.resolve({ out: "", error: "__PY_LOAD__" })); w.pending = {}; this.kill(lang); return; }
        const p = w.pending[d.id]; if (p) { delete w.pending[d.id]; clearTimeout(p.timer); p.resolve(d); }
      };
      this.workers[lang] = w;
      if (lang === "py") this.pyReady = false;
    }
    return this.workers[lang];
  },
  kill(lang) { const w = this.workers[lang]; if (w) { w.terminate(); delete this.workers[lang]; } },
  run(lang, code, input, check) {
    const w = this.worker(lang);
    const id = ++this.seq;
    const limit = lang === "py" && !this.pyReady ? 90000 : 7000;
    return new Promise((resolve) => {
      const timer = setTimeout(() => { delete w.pending[id]; this.kill(lang); resolve({ out: "", error: "__TIMEOUT__" }); }, limit);
      w.pending[id] = { resolve, timer };
      w.postMessage({ id, code, input, check });
    });
  },
};

function explain(lang, err) {
  if (!err) return null;
  if (err === "__TIMEOUT__") return { msg: "Abgebrochen – das Programm lief zu lange.", hint: "Wahrscheinlich eine Endlosschleife: Wird deine Schleifen-Variable verändert (i++ / i += 1)? Oder wartet das Programm auf mehr Eingaben?" };
  if (err === "__PY_LOAD__") return { msg: "Python konnte nicht geladen werden.", hint: "Beim ersten Mal braucht die App Internet, um Python herunterzuladen. Danach geht es auch offline." };
  if (/__TOO_MUCH_OUTPUT__/.test(err)) return { msg: "Zu viel Ausgabe – abgebrochen.", hint: "Läuft eine Schleife endlos?" };
  if (lang === "c") {
    let m;
    if (/__NO_INPUT__/.test(err)) return { msg: "Das Programm wartet auf eine Eingabe (scanf).", hint: "Schreib die Werte ins Feld „Eingabe“ (getrennt mit Leerzeichen)." };
    if ((m = err.match(/line (\d+) \(column (\d+)\)/))) return { msg: "Syntaxfehler in Zeile " + m[1] + ".", hint: "Fehlt ein Semikolon ; am Ende der Zeile davor, eine Klammer ) oder } oder ein Anführungszeichen?" };
    const pos = err.match(/^(\d+):(\d+) /);
    const line = pos ? "Zeile " + pos[1] + ": " : "";
    const body = pos ? err.slice(pos[0].length) : err;
    if ((m = body.match(/variable (\w+) does not exist/))) return { msg: line + "Die Variable „" + m[1] + "“ gibt es nicht.", hint: "Hast du sie angelegt (z. B. int " + m[1] + ";)? Tippfehler? Groß-/Kleinschreibung beachten." };
    if (/uninitialized value/.test(body)) return { msg: line + "Eine Variable wird benutzt, hat aber noch keinen Wert.", hint: "Gib ihr beim Anlegen einen Startwert, z. B. int summe = 0;" };
    if ((m = body.match(/(\w+) is not defined|function (\w+)[^ ]* (does not seem to exist|is not defined)|No function (\w+)/))) return { msg: line + "Unbekannte Funktion.", hint: "Tippfehler? Fehlt ein #include (z. B. <string.h> für strlen) oder steht deine Funktion unter main ohne Prototyp?" };
    if (/main/.test(body) && /not.*(found|defined|exist)/i.test(body)) return { msg: "Keine main-Funktion gefunden.", hint: "Jedes C-Programm braucht int main() { ... }" };
    if (/divided by zero|division by zero/i.test(body)) return { msg: line + "Division durch 0!", hint: "" };
    if (/overflow|out of|index/i.test(body)) return { msg: line + body, hint: "Greifst du auf ein Array außerhalb seiner Größe zu? Index geht nur bis Länge − 1." };
    return { msg: line + body, hint: "" };
  }
  // python
  const lines = err.trim().split("\n");
  let last = lines[lines.length - 1];
  const lm = [...err.matchAll(/File "<exec>", line (\d+)/g)].pop();
  const line = lm ? "Zeile " + lm[1] + ": " : "";
  const type = (last.match(/^(\w+Error|\w+Exception|EOFError|KeyboardInterrupt)/) || [])[1] || "";
  const H = {
    SyntaxError: "Tippfehler im Code? Fehlt ein Doppelpunkt : nach if/for/while/def, eine Klammer oder ein Anführungszeichen?",
    IndentationError: "Die Einrückung stimmt nicht. Code im if/for/while/def muss mit 4 Leerzeichen eingerückt sein – alles andere ganz links.",
    NameError: "Diesen Namen kennt Python nicht. Tippfehler? Variable noch nicht angelegt? Groß-/Kleinschreibung (print, nicht Print)!",
    TypeError: "Falscher Datentyp – z. B. Text + Zahl. Hast du input() mit int() oder float() umgewandelt?",
    ValueError: "Der Wert passt nicht, z. B. int(\"abc\") oder int(\"2.5\").",
    ZeroDivisionError: "Division durch 0!",
    IndexError: "Index außerhalb der Liste/des Strings. Der letzte Index ist len − 1.",
    KeyError: "Diesen Schlüssel gibt es im Dictionary nicht.",
    EOFError: "Das Programm will (noch) eine Eingabe. Schreib sie ins Feld „Eingabe“ – jede in eine eigene Zeile.",
    AttributeError: "Diese Methode/Eigenschaft gibt es für diesen Datentyp nicht. Tippfehler?",
  };
  if (type === "EOFError") return { msg: "Das Programm wartet auf eine Eingabe (input).", hint: H.EOFError };
  return { msg: line + last, hint: H[type] || "" };
}

function norm(s) { return s.replace(/\r/g, "").split("\n").map((l) => l.replace(/\s+$/, "")).join("\n").replace(/\n+$/, ""); }
function matches(actual, expected) {
  const a = norm(actual), e = norm(expected);
  if (a === e) return true;
  // lenient: allow extra prompt text like "Zahl eingeben: " before the expected lines
  const al = a.split("\n"), el = e.split("\n");
  let j = 0;
  for (let i = 0; i < al.length; i++) {
    if (j < el.length && (al[i] === el[j] || (el[j] !== "" && al[i].endsWith(el[j]) && /[:?]\s*$/.test(al[i].slice(0, al[i].length - el[j].length))))) { j++; continue; }
    if (/[:?]\s*$/.test(al[i]) || al[i].trim() === "") continue;
    return false;
  }
  return j === el.length;
}

/* ---------------- editor ---------------- */
function createEditor(host, { lang, value, onChange }) {
  host.innerHTML = '<div class="editor"><div class="scroller"><div class="inner"><div class="gutter"></div><div class="area"><pre></pre>' +
    '<textarea spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off"></textarea></div></div></div><div class="keys"></div></div>';
  const ta = host.querySelector("textarea"), pre = host.querySelector("pre"), gut = host.querySelector(".gutter"), keys = host.querySelector(".keys");
  ta.value = value || "";
  const paint = () => {
    pre.innerHTML = highlight(ta.value, lang) + "\n ";
    const n = ta.value.split("\n").length;
    gut.innerHTML = Array.from({ length: n }, (_, i) => i + 1).join("<br>");
  };
  const changed = () => { paint(); onChange && onChange(ta.value); };
  const insert = (text, caretBack = 0) => {
    const s = ta.selectionStart, e = ta.selectionEnd;
    ta.setRangeText(text, s, e, "end");
    if (caretBack) ta.selectionStart = ta.selectionEnd = ta.selectionEnd - caretBack;
    changed();
  };
  ta.addEventListener("input", changed);
  ta.addEventListener("keydown", (ev) => {
    if (ev.key === "Tab") { ev.preventDefault(); insert("    "); }
    else if (ev.key === "Enter") {
      ev.preventDefault();
      const s = ta.selectionStart, before = ta.value.slice(0, s);
      const cur = before.slice(before.lastIndexOf("\n") + 1);
      let ind = cur.match(/^\s*/)[0];
      if (/[{:]\s*$/.test(cur)) ind += "    ";
      insert("\n" + ind);
    } else if (ev.key === "}") {
      const s = ta.selectionStart, before = ta.value.slice(0, s), cur = before.slice(before.lastIndexOf("\n") + 1);
      if (/^ {4,}$/.test(cur)) { ev.preventDefault(); ta.setRangeText("}", s - 4, s, "end"); changed(); }
    }
  });
  const K = lang === "c"
    ? ["⇥", ";", "{", "}", "(", ")", '"', "'", "%", "&", "=", "<", ">", "[", "]", "+", "-", "*", "/", "!", "|", "#", "\\n", "printf", "scanf"]
    : ["⇥", ":", "(", ")", '"', "'", "=", "[", "]", "{", "}", "<", ">", "+", "-", "*", "/", "%", "#", "_", ",", ".", "print", "input", "range"];
  keys.innerHTML = K.map((k) => '<button type="button" class="' + (k.length > 2 ? "w" : "") + '" data-k="' + esc(k) + '">' + esc(k) + "</button>").join("");
  keys.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) e.preventDefault(); });
  keys.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const k = b.dataset.k;
    if (k === "⇥") insert("    ");
    else if (k === "printf") insert('printf("");', 3);
    else if (k === "scanf") insert('scanf("%d", &);', 2);
    else if (k === "print") insert("print()", 1);
    else if (k === "input") insert("input()", 1);
    else if (k === "range") insert("range()", 1);
    else insert(k);
    ta.focus();
  });
  ta.addEventListener("focus", () => document.body.classList.add("editing"));
  ta.addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== ta) document.body.classList.remove("editing"); }, 100));
  paint();
  return { get: () => ta.value, set: (v) => { ta.value = v; changed(); }, ta };
}

function renderOutput(el, res, lang) {
  if (!res) { el.innerHTML = '<span class="dim">Hier erscheint die Ausgabe.</span>'; return; }
  const ex = explain(lang, res.error);
  let h = res.out ? esc(res.out) : "";
  if (ex) h += (h && !h.endsWith("\n") ? "\n" : "") + '<span class="err">❌ ' + esc(ex.msg) + "</span>" + (ex.hint ? '<span class="hint">💡 ' + esc(ex.hint) + "</span>" : "");
  if (!h) h = '<span class="dim">(keine Ausgabe – fehlt ein ' + (lang === "c" ? "printf" : "print") + "?)</span>";
  el.innerHTML = h;
}

async function runWithStatus(lang, code, input, outEl, check) {
  if (lang === "py" && !Runner.pyReady) outEl.innerHTML = '<span class="dim pyload">⏳ Python wird geladen … (beim ersten Mal ca. 10–20 Sekunden)</span>';
  else outEl.innerHTML = '<span class="dim">⏳ läuft …</span>';
  const res = await Runner.run(lang, code, input, check);
  return res;
}

/* ---------------- views ---------------- */
function setTab(name) {
  document.querySelectorAll("#tabbar a").forEach((a) => a.classList.toggle("active", a.dataset.tab === name));
}
function header(title, back) {
  return '<div class="top">' + (back ? '<a class="back" href="' + back + '">‹</a>' : "") + "<h1>" + title + "</h1></div>";
}

function viewHome() {
  setTab("home");
  const h = new Date().getHours();
  const greet = h < 11 ? "Guten Morgen" : h < 18 ? "Hey" : "Guten Abend";
  let html = '<div class="hello">' + greet + ' 👋</div><p class="sub">Was lernst du heute?</p>' +
    '<div class="stats"><div class="stat"><b>🔥 ' + streakNow() + '</b><small>Tage am Stück</small></div>' +
    '<div class="stat"><b>⭐ ' + state.xp + '</b><small>XP gesammelt</small></div></div>';
  for (const c of [COURSES.py, COURSES.c]) {
    const p = courseProgress(c), nx = nextLesson(c);
    html += '<a class="course" href="#/course/' + c.id + '" style="--cc:' + c.color + '"><div class="ic">' + c.icon + "</div><h2>" + c.name + "</h2>" +
      "<p>" + c.lessons.length + " Lektionen · " + p.done + " fertig</p>" +
      '<div class="bar"><i style="width:' + Math.round(p.pct * 100) + '%"></i></div>' +
      '<div class="row"><small style="color:var(--muted)">Weiter: ' + nx.emoji + " " + esc(nx.title) + '</small><span class="btn small cbtn" data-go="#/lesson/' + c.id + "/" + nx.id + '/learn">Weiter ›</span></div></a>';
  }
  html += '<div class="section-title">Schnellstart</div>' +
    '<a class="tile" href="#/train"><div class="em">🎯</div><div class="t"><b>Klassenarbeit-Training</b><small>10 gemischte Fragen</small></div><div class="st">›</div></a>' +
    '<a class="tile" href="#/play/c"><div class="em">💻</div><div class="t"><b>Freies Coden</b><small>Eigene Programme in C oder Python schreiben & ausführen</small></div><div class="st">›</div></a>' +
    '<a class="tile" href="#/cheat/py"><div class="em">📋</div><div class="t"><b>Spickzettel</b><small>Alles Wichtige auf einen Blick</small></div><div class="st">›</div></a>';
  html += '<p class="footer-note">Dein Fortschritt wird auf diesem Gerät gespeichert.</p>';
  $app.innerHTML = html;
  $app.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); location.hash = b.dataset.go; }));
}

function viewCourse(cid) {
  setTab("home");
  const c = COURSES[cid]; if (!c) return viewHome();
  const p = courseProgress(c);
  let html = header(c.icon + " " + c.name, "#/") +
    '<div style="--cc:' + c.color + ';margin-bottom:16px"><div class="bar"><i style="width:' + Math.round(p.pct * 100) + '%"></i></div><small style="color:var(--muted)">' + Math.round(p.pct * 100) + "% geschafft · " + p.done + "/" + c.lessons.length + " Lektionen fertig</small></div>";
  c.lessons.forEach((les, i) => {
    const lp = lessonProgress(les), st = L(les.id);
    html += '<a class="tile" href="#/lesson/' + cid + "/" + les.id + '/learn"><div class="em">' + les.emoji + '</div><div class="t"><b>' + (i + 1) + ". " + esc(les.title) + "</b>" +
      '<span class="pill ' + (st.read ? "ok" : "") + '">📖</span><span class="pill ' + (st.quiz >= 0.7 ? "ok" : "") + '">❓ ' + Math.round(st.quiz * 100) + '%</span><span class="pill ' + (lp.tasksDone === les.tasks.length ? "ok" : "") + '">💻 ' + lp.tasksDone + "/" + les.tasks.length + "</span></div>" +
      '<div class="st">' + (lp.done ? "✅" : "›") + "</div></a>";
  });
  html += '<a class="tile" href="#/cheat/' + cid + '"><div class="em">📋</div><div class="t"><b>Spickzettel ' + c.name + "</b><small>Kurzübersicht für Klassenarbeit & Hausaufgaben</small></div><div class=\"st\">›</div></a>";
  $app.innerHTML = html;
}

function lessonNav(cid, les, tab) {
  const t = (k, label) => '<a class="' + (tab === k ? "on" : "") + '" href="#/lesson/' + cid + "/" + les.id + "/" + k + '">' + label + "</a>";
  return '<div class="seg">' + t("learn", "📖 Lernen") + t("quiz", "❓ Quiz") + t("tasks", "💻 Aufgaben") + "</div>";
}

function viewLesson(cid, lid, tab) {
  setTab("home");
  const c = COURSES[cid]; const les = c && c.lessons.find((l) => l.id === lid);
  if (!les) return viewHome();
  state.lastLesson[cid] = lid; save();
  const idx = c.lessons.indexOf(les);
  let html = header(les.emoji + " " + esc(les.title), "#/course/" + cid) + lessonNav(cid, les, tab);
  if (tab === "learn") {
    md.blocks = {};
    html += '<div class="md">' + md(les.text, cid) + "</div>" +
      '<div class="actions"><button class="btn" id="readdone">' + (L(les.id).read ? "✓ Gelesen – weiter zum Quiz" : "Verstanden – weiter zum Quiz ›") + "</button></div>";
    $app.innerHTML = html;
    $app.querySelectorAll("[data-try]").forEach((b) => b.addEventListener("click", () => {
      sessionStorage.setItem("tryCode", md.blocks[b.dataset.try]);
      location.hash = "#/play/" + b.dataset.lang + "/try";
    }));
    document.getElementById("readdone").onclick = () => {
      if (!L(les.id).read) { L(les.id).read = true; addXP(10, "Lektion gelesen"); }
      location.hash = "#/lesson/" + cid + "/" + lid + "/quiz";
    };
  } else if (tab === "quiz") {
    $app.innerHTML = html + '<div id="quiz"></div>';
    runQuiz(document.getElementById("quiz"), les.quiz, (score) => {
      const p = L(les.id);
      if (score > p.quiz) { const gain = Math.round((score - p.quiz) * les.quiz.length) * 5; p.quiz = score; if (gain) addXP(gain, "Quiz"); }
      save();
    }, () => (location.hash = "#/lesson/" + cid + "/" + lid + "/tasks"), "Weiter zu den Aufgaben ›");
  } else {
    const p = L(les.id);
    les.tasks.forEach((t, i) => {
      html += '<a class="tile" href="#/task/' + cid + "/" + lid + "/" + i + '"><div class="em">' + (p.tasks[i] ? "✅" : "💻") + '</div><div class="t"><b>' + esc(t.title) + "</b><small>Aufgabe " + (i + 1) + " von " + les.tasks.length + "</small></div><div class=\"st\">›</div></a>";
    });
    if (lessonProgress(les).done && idx < c.lessons.length - 1) {
      const nx = c.lessons[idx + 1];
      html += '<div class="actions"><a class="btn" href="#/lesson/' + cid + "/" + nx.id + '/learn">Nächste Lektion: ' + nx.emoji + " " + esc(nx.title) + " ›</a></div>";
    }
    $app.innerHTML = html;
  }
}

function runQuiz(host, questions, onScore, onNext, nextLabel) {
  let i = 0, right = 0, answered = false;
  const order = questions.map((q) => ({ ...q, perm: shuffle(q.options.map((_, k) => k)) }));
  const draw = () => {
    if (i >= order.length) {
      const score = order.length ? right / order.length : 1;
      onScore && onScore(score);
      const big = score === 1 ? "🏆" : score >= 0.7 ? "🎉" : "💪";
      host.innerHTML = '<div class="qcard result"><div class="big">' + big + "</div><h2>" + right + " von " + order.length + " richtig</h2><p class=\"sub\">" +
        (score >= 0.7 ? "Stark! Quiz bestanden." : "Noch nicht ganz – lies die Lektion nochmal und versuch es erneut. Ab 70 % ist es bestanden.") +
        '</p><div class="actions"><button class="btn alt" id="again">↻ Nochmal</button>' + (onNext ? '<button class="btn" id="nxt">' + nextLabel + "</button>" : "") + "</div></div>";
      host.querySelector("#again").onclick = () => runQuiz(host, questions, onScore, onNext, nextLabel);
      if (onNext) host.querySelector("#nxt").onclick = onNext;
      return;
    }
    const q = order[i]; answered = false;
    host.innerHTML = '<div class="qcard"><div class="qprog"><span>Frage ' + (i + 1) + " / " + order.length + "</span><span>✓ " + right + "</span></div>" +
      (q.src ? '<div class="pill" style="margin-bottom:8px">' + esc(q.src) + "</div>" : "") +
      '<div class="qtext">' + inline(q.q) + "</div>" +
      q.perm.map((k) => '<button class="opt" data-k="' + k + '">' + inline(q.options[k]) + "</button>").join("") +
      '<div id="after"></div></div>';
    host.querySelectorAll(".opt").forEach((b) => b.addEventListener("click", () => {
      if (answered) return; answered = true;
      const k = +b.dataset.k, ok = k === q.answer;
      if (ok) right++;
      host.querySelectorAll(".opt").forEach((o) => { if (+o.dataset.k === q.answer) o.classList.add("right"); });
      if (!ok) b.classList.add("wrong");
      host.querySelector("#after").innerHTML = '<div class="why">' + (ok ? "✅ Richtig! " : "❌ Leider falsch. ") + inline(q.why || "") + '</div><button class="btn" style="width:100%" id="qn">' + (i + 1 < order.length ? "Nächste Frage ›" : "Ergebnis anzeigen") + "</button>";
      host.querySelector("#qn").onclick = () => { i++; draw(); };
    }));
  };
  draw();
}
function confirmTap(btn, label, fn) {
  if (btn.dataset.armed) { delete btn.dataset.armed; btn.textContent = btn.dataset.orig; fn(); return; }
  btn.dataset.orig = btn.textContent; btn.dataset.armed = "1"; btn.textContent = label;
  setTimeout(() => { if (btn.dataset.armed) { delete btn.dataset.armed; btn.textContent = btn.dataset.orig; } }, 3500);
}
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function viewTask(cid, lid, ti) {
  setTab("home");
  const c = COURSES[cid]; const les = c && c.lessons.find((l) => l.id === lid); const t = les && les.tasks[ti];
  if (!t) return viewHome();
  const key = lid + "_" + ti;
  const solved = !!L(lid).tasks[ti];
  let html = header(esc(t.title), "#/lesson/" + cid + "/" + lid + "/tasks") +
    '<div class="task-desc md">' + md(t.desc, cid) + "</div>" +
    '<div id="ed"></div>' +
    '<div class="io-label"><span>⌨️ Eingabe' + (cid === "py" ? " (eine pro Zeile)" : "") + '</span><button class="btn small alt" id="reset">↺ Neu anfangen</button></div>' +
    '<textarea class="stdin" id="stdin" placeholder="' + (t.input ? "" : "Diese Aufgabe braucht keine Eingabe") + '" autocapitalize="off" autocorrect="off" spellcheck="false">' + esc(t.input) + "</textarea>" +
    '<div class="actions"><button class="btn alt" id="run">▶ Ausführen</button><button class="btn ok" id="check">✓ Prüfen</button></div>' +
    '<div class="io-label"><span>🖥️ Ausgabe</span></div><div class="console" id="out"></div><div id="checkres"></div>' +
    '<div class="actions"><button class="btn alt small" id="hint">💡 Tipp</button><button class="btn alt small" id="sol">👁 Lösung zeigen</button></div><div id="extra"></div>';
  $app.innerHTML = html;
  const ed = createEditor(document.getElementById("ed"), { lang: cid, value: state.code[key] != null ? state.code[key] : t.starter, onChange: (v) => { state.code[key] = v; save(); } });
  const out = document.getElementById("out"), stdin = document.getElementById("stdin"), cr = document.getElementById("checkres");
  renderOutput(out, null, cid);
  if (solved) cr.innerHTML = '<div class="check ok">✅ Diese Aufgabe hast du schon gelöst.</div>';
  document.getElementById("run").onclick = async () => {
    const res = await runWithStatus(cid, ed.get(), stdin.value, out, false);
    renderOutput(out, res, cid);
  };
  document.getElementById("check").onclick = async () => {
    cr.innerHTML = '<div class="check">⏳ Ich teste dein Programm mit ' + t.cases.length + " Eingabe" + (t.cases.length > 1 ? "n" : "") + " …</div>";
    const code = ed.get();
    for (const m of t.must || []) {
      if (!code.includes(m)) { cr.innerHTML = '<div class="check bad">❌ In dieser Aufgabe sollst du <code>' + esc(m) + "</code> benutzen.</div>"; return; }
    }
    let first = null;
    for (let k = 0; k < t.cases.length; k++) {
      const cs = t.cases[k];
      const res = k === 0 ? await runWithStatus(cid, code, cs.input, out, true) : await Runner.run(cid, code, cs.input, true);
      if (k === 0) renderOutput(out, res, cid);
      if (res.error || !matches(res.out, cs.expected)) { first = { cs, res, k }; break; }
    }
    if (!first) {
      cr.innerHTML = '<div class="check ok">🎉 <b>Richtig!</b> ' + (t.cases.length > 1 ? "Alle " + t.cases.length + " Tests bestanden." : "Test bestanden.") + "</div>";
      if (!L(lid).tasks[ti]) { L(lid).tasks[ti] = true; addXP(20, "Aufgabe gelöst"); }
      const nextT = les.tasks[+ti + 1];
      if (nextT) cr.innerHTML += '<div class="actions"><a class="btn" href="#/task/' + cid + "/" + lid + "/" + (+ti + 1) + '">Nächste Aufgabe ›</a></div>';
      else cr.innerHTML += '<div class="actions"><a class="btn" href="#/lesson/' + cid + "/" + lid + '/tasks">Zur Übersicht ›</a></div>';
      return;
    }
    const { cs, res, k } = first;
    const ex = explain(cid, res.error);
    cr.innerHTML = '<div class="check bad">❌ <b>Noch nicht richtig</b>' + (k > 0 ? " – Test " + (k + 1) + " von " + t.cases.length + " schlägt fehl." : "") +
      (cs.input ? "<div>Eingabe:</div><pre>" + esc(cs.input) + "</pre>" : "") +
      "<div>Erwartet:</div><pre>" + esc(cs.expected) + "</pre>" +
      "<div>Dein Programm:</div><pre>" + (ex ? esc((res.out || "") + "\n⚠️ " + ex.msg) : esc(norm(res.out)) || "(nichts)") + "</pre>" +
      '<small style="color:var(--muted)">Achte auf jedes Zeichen: Leerzeichen, Groß-/Kleinschreibung, Punkt statt Komma.</small></div>';
  };
  document.getElementById("hint").onclick = () => { document.getElementById("extra").innerHTML = '<div class="why">💡 ' + inline(t.hint || "Kein Tipp vorhanden.") + "</div>"; };
  document.getElementById("sol").onclick = (ev) => confirmTap(ev.currentTarget, "Sicher? Nochmal tippen", () => {
    document.getElementById("extra").innerHTML = '<div class="codeblock"><pre>' + highlight(t.solution, cid) + '</pre><div class="cb-bar"><small>Musterlösung</small><button class="btn small alt" id="usesol">In Editor übernehmen</button></div></div>';
    document.getElementById("usesol").onclick = () => ed.set(t.solution);
  });
  document.getElementById("reset").onclick = (ev) => confirmTap(ev.currentTarget, "Code löschen? Nochmal tippen", () => ed.set(t.starter));
}

const PLAY_DEFAULT = {
  c: '#include <stdio.h>\n\nint main() {\n    printf("Hallo aus C!\\n");\n    return 0;\n}\n',
  py: 'print("Hallo aus Python!")\n',
};
function viewPlay(lang, mode) {
  setTab("play");
  lang = lang === "c" ? "c" : "py";
  let code = state.play[lang] || PLAY_DEFAULT[lang];
  const tried = mode === "try" && sessionStorage.getItem("tryCode");
  if (tried) { code = tried; sessionStorage.removeItem("tryCode"); }
  const back = mode === "try" ? '<a class="back" href="javascript:history.back()">‹</a>' : "";
  let html = '<div class="top">' + back + "<h1>💻 Freies Coden</h1></div>" +
    '<div class="langswitch"><a href="#/play/py" class="' + (lang === "py" ? "on" : "") + '" style="--cc:var(--py)">🐍 Python</a><a href="#/play/c" class="' + (lang === "c" ? "on" : "") + '" style="--cc:var(--c)">⚙️ C</a></div>' +
    '<div id="ed"></div>' +
    '<div class="io-label"><span>⌨️ Eingabe ' + (lang === "py" ? "(eine pro Zeile)" : "(mit Leerzeichen getrennt)") + '</span><button class="btn small alt" id="clear">Leeren</button></div>' +
    '<textarea class="stdin" id="stdin" placeholder="z. B. 5" autocapitalize="off" autocorrect="off" spellcheck="false">' + esc(state.play[lang + "_in"] || "") + "</textarea>" +
    '<div class="actions"><button class="btn" id="run">▶ Ausführen</button></div>' +
    '<div class="io-label"><span>🖥️ Ausgabe</span></div><div class="console" id="out"></div>';
  $app.innerHTML = html;
  const ed = createEditor(document.getElementById("ed"), { lang, value: code, onChange: (v) => { if (mode !== "try") { state.play[lang] = v; save(); } } });
  const out = document.getElementById("out"), stdin = document.getElementById("stdin");
  stdin.oninput = () => { state.play[lang + "_in"] = stdin.value; save(); };
  renderOutput(out, null, lang);
  if (tried && /scanf|input\(/.test(code)) out.innerHTML = '<span class="dim">Dieses Beispiel liest Eingaben ein – schreib welche ins Feld „Eingabe“ und drück auf Ausführen.</span>';
  document.getElementById("run").onclick = async () => { renderOutput(out, await runWithStatus(lang, ed.get(), stdin.value, out, false), lang); };
  document.getElementById("clear").onclick = (ev) => confirmTap(ev.currentTarget, "Sicher? Nochmal tippen", () => ed.set(PLAY_DEFAULT[lang]));
  if (lang === "py") Runner.worker("py"); // Python im Hintergrund schon laden
}

function viewTrain(cid) {
  setTab("train");
  if (!cid) {
    let html = header("🎯 Klassenarbeit-Training") + '<p class="sub">10 zufällige Fragen aus den Lektionen, die du auswählst.</p>';
    for (const c of [COURSES.py, COURSES.c]) {
      html += '<div class="section-title">' + c.icon + " " + c.name + "</div>" +
        '<select class="sel" id="upto_' + c.id + '"><option value="all">Alle Lektionen</option>' +
        c.lessons.map((l, i) => '<option value="' + i + '">Bis Lektion ' + (i + 1) + ": " + esc(l.title) + "</option>").join("") + "</select>" +
        '<button class="btn cbtn" style="--cc:' + c.color + ';width:100%" data-c="' + c.id + '">' + c.name + "-Training starten</button>";
    }
    $app.innerHTML = html;
    $app.querySelectorAll("[data-c]").forEach((b) => (b.onclick = () => {
      const v = document.getElementById("upto_" + b.dataset.c).value;
      location.hash = "#/train/" + b.dataset.c + "/" + v;
    }));
    return;
  }
}
function viewTrainRun(cid, upto) {
  setTab("train");
  const c = COURSES[cid]; if (!c) return viewTrain();
  const max = upto === "all" ? c.lessons.length - 1 : +upto;
  const pool = [];
  c.lessons.slice(0, max + 1).forEach((l) => l.quiz.forEach((q) => pool.push({ ...q, src: l.emoji + " " + l.title })));
  const qs = shuffle(pool).slice(0, 10);
  $app.innerHTML = header(c.icon + " " + c.name + "-Training", "#/train") + '<div id="quiz"></div>';
  runQuiz(document.getElementById("quiz"), qs, (score) => { const g = Math.round(score * qs.length) * 2; if (g) addXP(g, "Training"); }, () => (location.hash = "#/train"), "Fertig");
}

function viewCheat(cid) {
  setTab("cheat");
  const c = COURSES[cid] || COURSES.c;
  md.blocks = {};
  $app.innerHTML = "<div class=\"top\"><h1>📋 Spickzettel</h1></div>" +
    '<div class="langswitch"><a href="#/cheat/py" class="' + (c.id === "py" ? "on" : "") + '" style="--cc:var(--py)">🐍 Python</a><a href="#/cheat/c" class="' + (c.id === "c" ? "on" : "") + '" style="--cc:var(--c)">⚙️ C</a></div>' +
    '<div class="md">' + md(c.cheat, c.id) + "</div>";
  $app.querySelectorAll("[data-try]").forEach((b) => b.addEventListener("click", () => { sessionStorage.setItem("tryCode", md.blocks[b.dataset.try]); location.hash = "#/play/" + b.dataset.lang + "/try"; }));
}

/* ---------------- router ---------------- */
function route() {
  document.body.classList.remove("editing");
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  const [a, b, c2, d] = parts;
  if (a === "course") viewCourse(b);
  else if (a === "lesson") viewLesson(b, c2, d || "learn");
  else if (a === "task") viewTask(b, c2, d);
  else if (a === "play") viewPlay(b, c2);
  else if (a === "train" && b) viewTrainRun(b, c2 || "all");
  else if (a === "train") viewTrain();
  else if (a === "cheat") viewCheat(b);
  else viewHome();
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
route();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
})();
