let store = DemoStore, data = null, page = "home", filter = "all", draft = null, openComments = new Set(), needPassword = false;
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const L = v => v && typeof v === "object" ? v[LANG] : v;           // sample data carries both languages
const E = v => esc(L(v));
const prefs = (() => { try { return JSON.parse(localStorage.getItem("wasl-prefs")) || {}; } catch (e) { return {}; } })();
prefs.lang = prefs.lang || "ar"; prefs.theme = prefs.theme || "auto";
const savePrefs = () => { try { localStorage.setItem("wasl-prefs", JSON.stringify(prefs)); } catch (e) {} };
const dark = matchMedia("(prefers-color-scheme: dark)"); dark.addEventListener("change", () => apply());
function apply() {
  LANG = prefs.lang;
  const h = document.documentElement;
  h.lang = LANG; h.dir = LANG === "ar" ? "rtl" : "ltr";
  h.dataset.theme = prefs.theme === "auto" ? (dark.matches ? "dark" : "light") : prefs.theme;
}
const icon = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = {
  home: '<path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/>', opps: '<path d="M12 21s-8-5-8-11a4.5 4.5 0 018-3 4.5 4.5 0 018 3c0 6-8 11-8 11z"/>',
  alerts: '<path d="M6 16V10a6 6 0 1112 0v6l2 2H4zM10 21h4"/>', me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 15-5 16 0"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
  tweets: '<path d="M5 3h14v18H5zM8 8h8M8 12h8M8 16h5"/>',
  members: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c1-5 13-5 14 0M17 5a3 3 0 010 6M18 15c3 0 4 2 4 5"/>'
};
const initial = n => esc((L(n) || "?").trim()[0]);
const av = (n, cls = "") => `<div class="av ${cls}" aria-hidden="true">${initial(n)}</div>`;
const when = v => new Date(v).toLocaleString(LANG === "ar" ? "ar-AE" : "en-GB", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
const num = n => Number(n).toLocaleString(LANG === "ar" ? "ar-AE" : "en");
function toast(msg) { $("#toast").innerHTML = `<div>${esc(msg)}</div>`; clearTimeout(toast.t); toast.t = setTimeout(() => $("#toast").innerHTML = "", 2600); }

async function refresh() {
  apply();
  try { data = needPassword ? null : await store.load(); } catch (e) { console.error(e); toast(t("error")); data = null; }
  GENDER = data?.me.gender || "m";
  if (data) {
    const allowed = tabs().map(x => x[0]);
    if (!allowed.includes(page)) page = allowed[0];
  }
  render();
}
async function run(fn, msg) {
  try { await fn(); if (msg) toast(t(msg)); await refresh(); return true; }
  catch (e) { console.error(e); toast(/full/.test(e.message) ? t("full") : t("error")); return false; }
}
const invites = () => data.posts.filter(p => p.collabs.some(c => c.id === data.me.id && c.status === "pending"));
const isStaff = () => data.me.role === "admin" || data.me.role === "owner";
function tabs() {
  const r = data.me.role;
  if (r === "charity") return [["opps", "manage"], ["settings", "settings"]];
  if (r === "admin" || r === "owner") return [["members", "members"], ["home", "posts"], ["opps", "opps"], ["settings", "settings"]];
  return [["home", "home"], ["opps", "opps"], ["alerts", "alerts"], ["tweets", "tweets"], ["me", "me"], ["settings", "settings"]];
}
function render() {
  if (!data) return renderAuth();
  const n = data.me.role === "student" ? invites().length + data.notes.filter(x => !x.read).length : 0;
  $("#app").innerHTML = `<header class="top"><div class="top-in"><span class="logo">${t("app")}</span><nav class="tabs">${tabs().map(([id, label]) =>
    `<button class="tab" data-act="nav" data-id="${id}" ${page === id ? 'aria-current="page"' : ""}>${icon(ICONS[id])}<span>${t(label)}</span>${id === "alerts" && n ? `<span class="dot">${num(n)}</span>` : ""}</button>`).join("")}</nav></div></header>
    <main>${({ home: vHome, tweets: vTweets, opps: vOpps, alerts: vAlerts, me: vMe, settings: vSettings, members: vMembers })[page]()}</main>`;
}
function renderAuth() {
  const lang = `<button class="btn plain" data-act="lang" data-id="${LANG === "ar" ? "en" : "ar"}">${LANG === "ar" ? "English" : "العربية"}</button>`;
  const inner = needPassword ? `<form data-form="password" class="stack"><h2>${t("activate")}</h2><label class="f">${t("newPassword")}<input name="password" type="password" minlength="8" required autocomplete="new-password"></label><button class="btn">${t("activate")}</button></form>`
    : store.demo ? `<div class="stack"><h2>${t("demoTitle")}</h2>${[["sara","asF"],["ahmed","asM"],["charity","asC"],["admin","asA"],["owner","asO"]].map(([id, k]) => `<button class="btn ghost" data-act="login" data-id="${id}">${t(k)}</button>`).join("")}<p class="muted">${t("demoNote")}</p><button class="btn plain" data-act="reset">${t("reset")}</button></div>`
    : `<form data-form="signin" class="stack"><h2>${t("signIn")}</h2><label class="f">${t("email")}<input name="email" type="email" required dir="ltr" autocomplete="username"></label><label class="f">${t("password")}<input name="password" type="password" required autocomplete="current-password"></label><button class="btn">${t("signIn")}</button><p class="muted">${t("inviteOnly")}</p></form>`;
  $("#app").innerHTML = `<main class="auth"><div class="stack"><div class="row between"><span class="logo">${t("app")}</span>${lang}</div><p>${t("tagline")}</p><div class="card">${inner}</div></div></main>`;
}
const boardCard = () => `<div class="card stack"><h2>${t("board")}</h2>${data.board.slice(0, 5).map((u, i) => `<div class="row between"><span>${num(i + 1)}. ${E(u.name)}</span><strong>${num(u.points)}</strong></div>`).join("")}</div>`;
const myPoints = () => data.board.find(u => u.id === data.me.id)?.points || 0;
function vPost(p) {
  const accepted = p.collabs.filter(c => c.status === "accepted"), mine = p.author === data.me.id;
  const canDelete = mine || isStaff(), student = data.me.role === "student";
  return `<article class="card"><div class="row"><div style="display:flex">${av(p.authorName)}${accepted.map(c => av(c.name)).join("")}</div>
    <div class="grow"><strong>${E(p.authorName)}</strong>${accepted.map((c, i) => ` ${i === accepted.length - 1 ? t("and") : LANG === "ar" ? "،" : ","} <strong>${E(c.name)}</strong>`).join("")}
    <div class="muted">${esc(when(p.at))}${p.location ? " | " + esc(p.location) : ""}</div></div><span class="chip">${t("k_" + p.kind)}</span>${canDelete ? `<button class="btn danger" data-act="del" data-id="${p.id}">${t("del")}</button>` : ""}</div>
    <p class="body" dir="auto">${E(p.body)}</p>
    ${p.images.length ? `<div class="media ${p.images.length > 1 ? "many" : ""}">${p.images.map(src => `<img src="${esc(src)}" alt="">`).join("")}</div>` : ""}
    ${p.file ? `<p><a href="${esc(p.file)}" download="attachment.pdf" target="_blank" rel="noopener">PDF</a></p>` : ""}
    ${mine && p.collabs.some(c => c.status === "pending") ? `<p class="muted">${t("collabPending")}</p>` : ""}
    <div class="actions">${student ? `<button class="btn plain ${p.liked ? "on" : ""}" aria-pressed="${p.liked}" data-act="like" data-id="${p.id}">${t("like")} ${num(p.likeCount)}</button>` : ""}<button class="btn plain" data-act="comments" data-id="${p.id}">${t("comment")} ${num(p.comments.length)}</button></div>
    ${openComments.has(p.id) ? `<div class="stack">${p.comments.map(c => `<div><strong>${E(c.name)}</strong><p dir="auto">${E(c.text)}</p></div>`).join("")}${student ? `<form data-form="comment" data-id="${p.id}" class="row"><input class="grow" name="text" required maxlength="500" aria-label="${t("writeComment")}" placeholder="${t("writeComment")}"><button class="btn">${t("send")}</button></form>` : ""}</div>` : ""}</article>`;
}
const feed = list => list.length ? list.map(vPost).join("") : `<div class="card muted">${t("noPosts")}</div>`;
const composerBar = () => `<div class="card row">${av(data.me.name)}<button class="start" data-act="compose">${t("startPost")}</button></div>`;
function vHome() {
  return `<div class="column stack">${data.me.role === "student" ? composerBar() : ""}${feed(data.posts)}</div>`;
}
function vTweets() {
  const id = data.me.id;
  return `<div class="column stack"><h1>${t("tweets")}</h1>${composerBar()}${feed(data.posts.filter(p => p.authorId === id || p.collabs.some(c => c.id === id && c.status === "accepted")))}</div>`;
}
function vOpp(o) {
  const left = o.capacity - o.taken, m = data.me;
  const map = /^https:\/\//i.test(o.map || "") ? `<a href="${esc(o.map)}" target="_blank" rel="noopener">${t("map")}</a>` : "";
  return `<article class="card stack">${o.images.length ? `<div class="media">${o.images.map(s => `<img src="${esc(s)}" alt="">`).join("")}</div>` : ""}
    <div class="row between"><h2>${E(o.title)}</h2><span class="chip">${num(o.points)} ${t("pts")}</span></div>
    <div class="row"><span class="chip">${t("t_" + o.type)}</span><span class="chip">${t("lv_" + o.level)}</span><span class="chip">${t("g_" + o.gender)}</span></div>
    <p dir="auto">${E(o.desc)}</p>
    <div class="grid2"><div><div class="muted">${t("when")}</div>${esc(when(o.starts))}</div><div><div class="muted">${t("where")}</div>${E(o.place)} ${map}</div><div><div class="muted">${t("seatsLeft")}</div><strong>${left > 0 ? `${num(left)} / ${num(o.capacity)}` : t("full")}</strong></div></div>
    ${m.role === "student" ? (o.attended ? `<span class="chip">${t("attended")}</span>` : o.joined ? `<button class="btn ghost" data-act="leave" data-id="${o.id}">${t("leave")}</button>` : `<button class="btn" data-act="join" data-id="${o.id}" ${left > 0 ? "" : "disabled"}>${left > 0 ? t("join") : t("full")}</button>`) : ""}
    ${m.role === "charity" || m.role === "owner" ? `<h2>${t("registrants")} (${num(o.taken)})</h2>${o.registrants.length ? `<div class="scroll"><table><thead><tr>${["name","level","gender","email","attendance"].map(k => `<th>${t(k)}</th>`).join("")}</tr></thead><tbody>${o.registrants.map(r => `<tr><td>${E(r.name || r.full_name)}</td><td>${I18N[r.level] ? (LANG === "ar" ? I18N[r.level][0][r.gender] : I18N[r.level][1]) : ""}</td><td>${t(r.gender === "f" ? "female" : "male")}</td><td dir="ltr">${esc(r.email)}</td><td>${r.attended ? t("attended") : `<button class="btn ghost" data-act="confirm" data-id="${o.id}" data-user="${r.id}">${t("confirm")}</button>`}</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">${t("noReg")}</p>`}` : ""}</article>`;
}
function vOpps() {
  const student = data.me.role === "student";
  const list = data.opps.filter(o => !student || filter === "all" || o.joined);
  const top = data.me.role === "charity" || data.me.role === "owner" ? `<div class="row between"><h1>${t("manage")}</h1><button class="btn" data-act="newopp">${t("newOpp")}</button></div>`
    : student ? `<div class="seg">${["all","mine"].map(f => `<button data-act="filter" data-id="${f}" aria-pressed="${filter === f}">${t(f)}</button>`).join("")}</div>` : "";
  return `<div class="two"><div class="stack">${top}${list.length ? list.map(vOpp).join("") : `<div class="card muted">${t("noOpps")}</div>`}</div><aside class="stack">${student ? boardCard() : ""}</aside></div>`;
}
function vAlerts() {
  const list = invites(), f = data.me.gender === "f";
  const inv = list.map(p => `<div class="card stack"><div class="row">${av(p.authorName)}<p class="grow"><strong>${E(p.authorName)}</strong> ${LANG === "ar" ? (f ? "دعتكِ للمشاركة في منشور" : "دعاك للمشاركة في منشور") : "invited you to collaborate on a post"}</p></div><p class="body muted" dir="auto">${E(p.body)}</p><div class="row"><button class="btn" data-act="accept" data-id="${p.id}">${t("accept")}</button><button class="btn ghost" data-act="decline" data-id="${p.id}">${t("decline")}</button></div></div>`).join("");
  const notes = data.notes.map(n => {
    const text = n.type === "points" ? `${t("n_points")} <strong>${num(n.points)} ${t("pts")}</strong>`
      : `<strong>${E(n.name)}</strong> ${LANG === "ar" && f ? (n.type === "like" ? "أعجبها منشورك" : "علّقت على منشورك") : t("n_" + n.type)}`;
    return `<div class="card row ${n.read ? "" : "unread"}">${av(n.type === "points" ? "★" : n.name)}<div class="grow"><p>${text}</p><p class="muted clip" dir="auto">${E(n.title)}</p><p class="muted">${esc(when(n.at))}</p></div>${n.read ? "" : `<span class="chip">${t("markNew")}</span>`}</div>`;
  }).join("");
  return `<div class="column stack"><h1>${t("alerts")}</h1>${inv + notes || `<div class="card muted">${t("noAlerts")}</div>`}</div>`;
}
function vMe() {
  const m = data.me, mine = data.opps.filter(o => o.joined);
  return `<div class="two"><div class="stack"><div class="card row">${av(m.name, "lg")}<div class="grow"><h1>${E(m.name)}</h1><p class="muted">${t(m.level)} | ${E(m.major)}</p></div><div><div class="muted">${t("points")}</div><h1>${num(myPoints())}</h1></div></div>
    <div class="card stack"><h2>${t("history")}</h2>${mine.length ? mine.map(o => `<div class="row between"><div><strong>${E(o.title)}</strong><div class="muted">${esc(when(o.starts))}</div></div><span class="chip">${o.attended ? "+" + num(o.points) + " " + t("pts") : t("waiting")}</span></div>`).join("") : `<p class="muted">${t("noHistory")}</p>`}</div></div><aside class="stack">${boardCard()}</aside></div>`;
}
function vSettings() {
  const m = data.me;
  const sw = { light: "#fff", dark: "#1b2127", sand: "#e8d6b0", teal: "#0f6b60", auto: "linear-gradient(90deg,#fff 50%,#1b2127 50%)" };
  return `<div class="column stack"><h1>${t("settings")}</h1>
    <div class="card stack"><h2>${t("language")}</h2><div class="seg">${[["ar","العربية"],["en","English"]].map(([id, n]) => `<button data-act="lang" data-id="${id}" aria-pressed="${LANG === id}">${n}</button>`).join("")}</div></div>
    <div class="card stack"><h2>${t("theme")}</h2><div class="seg">${Object.keys(sw).map(id => `<button data-act="theme" data-id="${id}" aria-pressed="${prefs.theme === id}"><span class="swatch" style="background:${sw[id]}"></span>${t("th_" + id)}</button>`).join("")}</div></div>
    <div class="card stack"><h2>${t("account")}</h2><div><strong>${E(m.name)}</strong>${m.role === "student" ? `<div class="muted">${E(m.major)}</div>` : ""}<div class="muted" dir="ltr">${esc(m.email)}</div></div>${m.role === "owner" ? "" : `<p class="muted">${t("locked")}</p>`}<div><button class="btn danger" data-act="logout">${t("signOut")}</button></div></div></div>`;
}
const levelName = u => I18N[u.level] ? (LANG === "ar" ? I18N[u.level][0][u.gender] : I18N[u.level][1]) : "";
function vMembers() {
  const owner = data.me.role === "owner";
  return `<div class="stack"><div class="row between"><h1>${t("members")}</h1><button class="btn" data-act="invite">${t("invite")}</button></div><div class="card scroll"><table><thead><tr>${["name","email","role","major","gender","level","status"].map(k => `<th>${t(k)}</th>`).join("")}<th></th></tr></thead><tbody>${data.members.map(u => `<tr><td>${E(u.name)}</td><td dir="ltr">${esc(u.email)}</td><td>${t("r_" + u.role)}</td><td>${E(u.major)}</td><td>${u.gender ? t(u.gender === "f" ? "female" : "male") : ""}</td><td>${levelName(u)}</td><td><span class="chip">${t(u.pending ? "pending" : u.active ? "active" : "disabled")}</span></td><td>${u.id ? `${owner ? `<button class="btn plain" data-act="edit" data-id="${u.id}">${t("edit")}</button>` : ""}${u.role === "student" ? `<button class="btn plain" data-act="level" data-id="${u.id}" data-v="${u.level === "student" ? "graduate" : "student"}">${t(u.level === "student" ? "toGrad" : "toStudent")}</button>` : ""}<button class="btn danger" data-act="active" data-id="${u.id}" data-v="${u.active ? "" : "1"}">${t(u.active ? "disable" : "enable")}</button>` : ""}</td></tr>`).join("")}</tbody></table></div></div>`;
}

/* dialogs */
let opener = null;
function openModal(title, body, submit, form) {
  opener = opener || document.activeElement;
  $("#modal").innerHTML = `<div class="overlay"><form class="dialog" role="dialog" aria-modal="true" aria-label="${esc(title)}" data-form="${form}"><header><h2>${esc(title)}</h2><button type="button" class="btn plain" data-act="close">${t("close")}</button></header><div class="stack">${body}</div><footer><button class="btn">${esc(submit)}</button></footer></form></div>`;
  document.body.style.overflow = "hidden"; $("#app").inert = true;
  $("#modal input, #modal textarea")?.focus();
}
function closeModal() { $("#modal").innerHTML = ""; document.body.style.overflow = ""; $("#app").inert = false; draft = null; opener?.focus(); opener = null; }
const thumbs = () => draft.images.map((s, i) => `<div class="thumb"><img src="${esc(s)}" alt=""><button type="button" data-act="rmimg" data-id="${i}" aria-label="${t("remove")}">&times;</button></div>`).join("");
const fileInput = (id, accept, label, multiple) => `<span><input class="file" type="file" id="${id}" accept="${accept}" ${multiple ? "multiple" : ""}><label class="btn ghost" for="${id}">${label}</label></span>`;
const iconFile = (id, accept, label, d, multiple) => `<input class="file" type="file" id="${id}" accept="${accept}" ${multiple ? "multiple" : ""}><label class="tool" for="${id}" title="${label}">${icon(d)}<span class="sr">${label}</span></label>`;
const select = (name, label, keys, prefix) => `<label class="f">${label}<select name="${name}">${keys.map(k => `<option value="${k}">${t(prefix + k)}</option>`).join("")}</select></label>`;
const people = '<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>';
function compose() {
  draft = { images: [], file: null, fileName: "", collabs: [], found: [] };
  openModal(t("newPost"), `<div class="row">${av(data.me.name, "lg")}<div class="stack" style="gap:6px"><strong>${E(data.me.name)}</strong><div class="row">
      <button type="button" class="pill" data-act="picker" aria-expanded="false">${icon(people)}${t("addCollabs")}</button>
      <select class="pill" name="kind" aria-label="${t("kind")}">${["update","grad","project","event"].map(k => `<option value="${k}">${t("k_" + k)}</option>`).join("")}</select></div></div></div>
    <div class="row" id="collabs"></div>
    <div id="picker" class="picker" hidden><input id="cq" autocomplete="off" aria-label="${t("searchCollab")}" placeholder="${t("searchCollab")}"><p class="muted">${t("maxCollab")}</p><div id="results" role="group"></div><div><button type="button" class="btn ghost" data-act="picker">${t("done")}</button></div></div>
    <textarea class="bare" name="body" rows="7" maxlength="3000" aria-label="${t("postText")}" placeholder="${t("postText")}"></textarea>
    <input name="location" id="loc" maxlength="120" placeholder="${t("location")}" aria-label="${t("location")}" hidden>
    <div class="thumbs" id="thumbs"></div><p class="muted" id="fname"></p>
    <div class="row">${iconFile("photos", "image/*", t("addPhotos"), '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="M5 18l5-5 4 4 2-2 4 4"/>', true)}${iconFile("pdf", "application/pdf", t("addFile"), '<path d="M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6"/>')}<button type="button" class="tool" data-act="loc" title="${t("location")}" aria-label="${t("location")}">${icon('<path d="M12 21s7-6 7-12a7 7 0 10-14 0c0 6 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>')}</button></div>`, t("publish"), "post");
  $("#modal textarea").focus(); canPost();
}
const canPost = () => { const b = $("#modal footer .btn"); if (b && $("#modal [data-form=post]")) b.disabled = !($("#modal textarea").value.trim() || draft.images.length || draft.file); };
const drawCollabs = () => $("#collabs").innerHTML = draft.collabs.map((c, i) => `<span class="chip">${E(c.name)} <button type="button" class="x" data-act="rmcollab" data-id="${i}" aria-label="${t("remove")} ${E(c.name)}">&times;</button></span>`).join("");
let searchSeq = 0;
async function searchCollabs() {
  const seq = ++searchSeq, q = $("#cq").value.replace(/^\s*@/, "");
  let found = []; try { found = await store.searchMembers(q); } catch (e) { toast(t("error")); }
  if (seq !== searchSeq || !draft || !$("#results")) return;   // a newer keystroke wins
  draft.found = found; drawResults();
}
function drawResults() {
  $("#results").innerHTML = draft.found.map((u, i) => `<label class="person">${av(u.name)}<span class="grow"><strong>${E(u.name)}</strong><span class="muted" dir="ltr">${esc(u.email)}</span></span><input type="checkbox" data-pick="${i}" ${draft.collabs.some(c => c.id === u.id) ? "checked" : ""}></label>`).join("") || `<p class="muted">${t("noMatch")}</p>`;
}
const readURL = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
async function shrink(f) {
  const img = await createImageBitmap(f), k = Math.min(1, 1200 / Math.max(img.width, img.height));
  const c = document.createElement("canvas"); c.width = img.width * k; c.height = img.height * k;
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", .8);
}
document.addEventListener("change", async e => {
  const el = e.target;
  if (el.dataset.pick !== undefined && draft) {
    const u = draft.found[+el.dataset.pick];
    if (!el.checked) draft.collabs = draft.collabs.filter(c => c.id !== u.id);
    else if (draft.collabs.length >= 5) { el.checked = false; toast(t("maxCollab")); }
    else draft.collabs.push(u);
    return drawCollabs();
  }
  if (el.type !== "file" || !draft) return;
  try {
    if (el.id === "photos") { for (const f of [...el.files].slice(0, 6 - draft.images.length)) draft.images.push(await shrink(f)); $("#thumbs").innerHTML = thumbs(); }
    else { const f = el.files[0]; if (f && f.type === "application/pdf" && f.size < 2e6) { draft.file = await readURL(f); $("#fname").textContent = f.name; } else toast("PDF < 2 MB"); }
  } catch (err) { toast(t("error")); }
  el.value = ""; canPost();
});
document.addEventListener("input", e => { if (e.target.id === "cq") searchCollabs(); else if (e.target.name === "body") canPost(); });
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && $("#modal").innerHTML) closeModal();
  if (e.key === "Enter" && e.target.id === "cq") e.preventDefault();
});
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const { act, id, user, v } = b.dataset;
  const acts = {
    nav: async () => {
      page = id; await refresh(); scrollTo(0, 0);
      if (id === "alerts" && data.notes.some(n => !n.read)) { try { await store.readAll(); } catch (e) {} }
    },
    lang: () => { prefs.lang = id; savePrefs(); apply(); render(); },
    theme: () => { prefs.theme = id; savePrefs(); apply(); render(); },
    filter: () => { filter = id; render(); },
    login: () => { page = ""; return run(() => store.demoLogin(id)); },
    logout: () => run(() => store.signOut()),
    reset: () => run(() => store.reset(), "saved"),
    compose, close: closeModal,
    picker: () => { const box = $("#picker"); box.hidden = !box.hidden; $("[aria-expanded]").setAttribute("aria-expanded", !box.hidden); if (!box.hidden) { $("#cq").focus(); searchCollabs(); } },
    loc: () => { const l = $("#loc"); l.hidden = !l.hidden; if (!l.hidden) l.focus(); },
    edit: () => { const u = data.members.find(u => u.id === id);
      openModal(t("editMember"), `<label class="f">${t("name")}<input name="name" required maxlength="80" value="${E(u.name)}"></label><label class="f">${t("major")}<input name="major" maxlength="80" value="${E(u.major)}"></label>`, t("save"), "member"); draft = { id, user: u }; },
    rmimg: () => { draft.images.splice(+id, 1); $("#thumbs").innerHTML = thumbs(); canPost(); },
    rmcollab: () => { draft.collabs.splice(+id, 1); drawCollabs(); if (!$("#picker").hidden) drawResults(); },
    comments: () => { openComments.has(id) ? openComments.delete(id) : openComments.add(id); render(); },
    like: () => run(() => store.like(id)),
    del: () => { openModal(t("confirmDel"), "", t("del"), "delete"); draft = { id }; },
    accept: () => run(() => store.respond(id, true), "saved"),
    decline: () => run(() => store.respond(id, false), "saved"),
    join: () => run(() => store.join(id), "joined"),
    leave: () => run(() => store.leave(id), "left"),
    confirm: () => run(() => store.confirm(id, user), "attended"),
    level: () => run(() => store.setMember(id, { level: v }), "saved"),
    active: () => run(() => store.setMember(id, { active: !!v }), "saved"),
    newopp: () => openModal(t("newOpp"), `<label class="f">${t("titleF")}<input name="title" required maxlength="120"></label><label class="f">${t("desc")}<textarea name="desc" rows="3" required></textarea></label>
      <div class="grid2">${select("type", t("otype"), ["org","field","teach","tech"], "t_")}<label class="f">${t("when")}<input name="starts" type="datetime-local" required></label><label class="f">${t("where")}<input name="place" required></label><label class="f">${t("mapUrl")}<input name="map" type="url" pattern="https://.*" dir="ltr"></label><label class="f">${t("capacity")}<input name="capacity" type="number" min="1" required></label><label class="f">${t("points")}<input name="points" type="number" min="0" required></label>${select("level", t("forLevel"), ["all","student","graduate"], "lv_")}${select("gender", t("forGender"), ["all","m","f"], "g_")}</div>
      ${fileInput("photos", "image/*", t("addPhotos"), true)}<div class="thumbs" id="thumbs"></div>`, t("publish"), "opp") || (draft = { images: [] }),
    invite: () => openModal(t("invite"), `<label class="f">${t("name")}<input name="name" required></label><label class="f">${t("email")}<input name="email" type="email" required dir="ltr"></label><label class="f">${t("major")}<input name="major" maxlength="80"></label><div class="grid2"><label class="f">${t("gender")}<select name="gender"><option value="m">${t("male")}</option><option value="f">${t("female")}</option></select></label><label class="f">${t("level")}<select name="level"><option value="student">${LANG === "ar" ? "طالب/ة" : "Student"}</option><option value="graduate">${LANG === "ar" ? "خريج/ة" : "Graduate"}</option></select></label></div>`, t("sendInvite"), "invite")
  };
  await acts[act]?.();
});
let busy = false;
document.addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target, kind = f.dataset.form, x = Object.fromEntries(new FormData(f));
  if (busy) return; busy = true;
  try {
    if (kind === "delete") { if (await run(() => store.deletePost(draft.id))) closeModal(); }
    else if (kind === "post") {
      if (!x.body.trim() && !draft.images.length && !draft.file) return toast(t("needContent"));
      if (await run(() => store.addPost({ ...x, body: x.body.trim(), images: draft.images, file: draft.file, collabs: draft.collabs }), "published")) closeModal();
    } else if (kind === "opp") {
      if (await run(() => store.addOpp({ ...x, capacity: +x.capacity, points: +x.points, images: draft.images }), "published")) closeModal();
    } else if (kind === "invite") { if (await run(() => store.invite(x), "invited")) closeModal(); }
    else if (kind === "comment") { openComments.add(f.dataset.id); await run(() => store.comment(f.dataset.id, x.text.trim())); }
    else if (kind === "member") {
      // sample names carry both languages: keep them unless the text actually changed
      const u = draft.user, keep = (old, val) => val === L(old) ? old : val;
      if (await run(() => store.setMember(draft.id, { name: keep(u.name, x.name.trim()), major: keep(u.major, x.major.trim()) }), "saved")) closeModal();
    } else if (kind === "signin") await run(() => store.signIn(x.email, x.password));
    else if (kind === "password") await run(async () => { await store.setPassword(x.password); needPassword = false; history.replaceState(null, "", location.pathname); }, "saved");
  } finally { busy = false; }
});

(async () => {
  apply();
  const c = window.WASL_CONFIG || {};
  if (c.SUPABASE_URL && c.SUPABASE_KEY) {
    needPassword = /type=(invite|recovery)/.test(location.hash);
    await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
    store = makeLiveStore(window.supabase.createClient(c.SUPABASE_URL, c.SUPABASE_KEY));
  }
  await refresh();
})();
