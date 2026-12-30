// Two data sources with the same methods: DemoStore (this browser) and LiveStore (Supabase).
const DemoStore = (() => {
  const KEY = "wasl-demo-1";
  const L = (ar, en) => ({ ar, en });
  const person = (id, ar, en, gender, level, role, mar, men) => ({ id, name: L(ar, en), email: id + "@example.com", gender, level, role, major: L(mar || "", men || ""), active: true });
  const seed = () => ({
    session: null,
    users: [
      person("sara","سارة محمد","Sara Mohammed","f","student","student","علوم الحاسب","Computer Science"),
      person("noura","نورة أحمد","Noura Ahmed","f","graduate","student","هندسة البرمجيات","Software Engineering"),
      person("hind","هند سالم","Hind Salem","f","student","student","إدارة الأعمال","Business"),
      person("ahmed","أحمد علي","Ahmed Ali","m","graduate","student","الهندسة المدنية","Civil Engineering"),
      person("khaled","خالد سعد","Khaled Saad","m","student","student","المحاسبة","Accounting"),
      person("charity","المؤسسة الخيرية","Charity Foundation",null,null,"charity"),
      person("admin","إدارة المنحة","Scholarship Office",null,null,"admin"),
      person("owner","عبدالقادر قشمر","Abdulqader Qashmar",null,null,"owner")
    ],
    posts: [
      { id:"p1", author:"noura", gender:"f", kind:"grad", body:L("أنهينا مشروع التخرج: نظام يساعد الجمعيات على توزيع المتطوعين حسب مهاراتهم. شكرًا لكل من جرّبه.","We finished our graduation project: a system that helps charities match volunteers to their skills. Thank you to everyone who tried it."), location:"", images:[], file:null, at:Date.now()-72e5, likes:["hind"], comments:[{ by:"hind", text:L("ألف مبروك!","Congratulations!") }], collabs:[{ id:"sara", status:"pending" }] },
      { id:"p2", author:"ahmed", gender:"m", kind:"project", body:L("شاركت هذا الشهر في الإشراف على مشروع ترميم مدرسة.","This month I helped supervise a school renovation project."), location:"", images:[], file:null, at:Date.now()-864e5, likes:[], comments:[], collabs:[] }
    ],
    notes: [],
    opps: [
      { id:"o1", owner:"charity", title:L("تنظيم معرض الكتاب الخيري","Charity book fair"), desc:L("استقبال الزوار وترتيب أركان الكتب.","Welcome visitors and arrange the book stands."), type:"org", starts:"2027-01-09T16:00", place:L("قاعة المعارض","Exhibition hall"), map:"https://maps.google.com", capacity:20, points:30, level:"all", gender:"all", images:[], regs:[{ id:"ahmed", attended:false }] },
      { id:"o2", owner:"charity", title:L("توزيع السلال الغذائية","Food basket delivery"), desc:L("تعبئة السلال وتوزيعها على الأسر.","Pack food baskets and deliver them to families."), type:"field", starts:"2027-01-15T09:00", place:L("مستودع المؤسسة","Foundation warehouse"), map:"https://maps.google.com", capacity:12, points:40, level:"student", gender:"all", images:[], regs:[{ id:"hind", attended:true }] }
    ]
  });
  let db;
  const read = () => { try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} db = db || seed();
    // keep what was already saved in this browser, add what newer versions need
    db.notes = db.notes || [];
    for (const u of seed().users) if (!db.users.some(x => x.id === u.id)) db.users.push(u); };
  const write = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} };
  const me = () => db.users.find(u => u.id === db.session);
  const user = id => db.users.find(u => u.id === id) || { name: "?" };
  const opp = id => db.opps.find(o => o.id === id);
  const uid = () => Math.random().toString(36).slice(2, 10);
  const staff = m => m.role === "admin" || m.role === "owner";
  const tell = (postId, type) => { const p = db.posts.find(p => p.id === postId);
    for (const to of [p.author, ...p.collabs.filter(c => c.status === "accepted").map(c => c.id)]) if (to !== db.session)
      db.notes.push({ id: uid(), to, type, by: db.session, post: postId, at: Date.now(), read: false }); };
  read();
  return {
    demo: true,
    async load() {
      const m = me(); if (!m) return null;
      const g = m.role === "student" ? m.gender : null;
      const points = id => db.opps.reduce((s, o) => s + (o.regs.some(r => r.id === id && r.attended) ? o.points : 0), 0);
      const board = x => db.users.filter(u => u.role === "student" && u.gender === x && u.active).map(u => ({ id: u.id, name: u.name, points: points(u.id) })).sort((a, b) => b.points - a.points);
      const posts = db.posts.filter(p => staff(m) || (g && p.gender === g)).sort((a, b) => b.at - a.at).map(p => ({ ...p,
        authorName: user(p.author).name, liked: p.likes.includes(m.id), likeCount: p.likes.length,
        comments: p.comments.map(c => ({ name: user(c.by).name, text: c.text })),
        authorId: p.author, collabs: p.collabs.map(c => ({ ...c, name: user(c.id).name })) }));
      const notes = db.notes.filter(n => n.to === m.id).sort((a, b) => b.at - a.at).map(n => ({ ...n,
        name: n.by ? user(n.by).name : null, title: n.opp ? opp(n.opp)?.title : db.posts.find(p => p.id === n.post)?.body }));
      const opps = db.opps.filter(o => staff(m) || (m.role === "charity" ? o.owner === m.id : (o.gender === "all" || o.gender === m.gender) && (o.level === "all" || o.level === m.level)))
        .map(o => { const r = o.regs.find(r => r.id === m.id); return { ...o, taken: o.regs.length, joined: !!r, attended: !!(r && r.attended),
          registrants: o.owner === m.id || m.role === "owner" ? o.regs.map(r => ({ ...user(r.id), attended: r.attended })) : [] }; });
      return { me: m, posts, opps, notes, board: g ? board(g) : [], members: m.role === "owner" ? db.users.filter(u => u.id !== m.id) : m.role === "admin" ? db.users.filter(u => u.role === "student") : [] };
    },
    async demoLogin(id) { db.session = id; write(); },
    async signOut() { db.session = null; write(); },
    async reset() { db = seed(); write(); },
    async searchMembers(q) {
      const m = me(), k = q.trim().toLowerCase();
      return db.users.filter(u => u.role === "student" && u.gender === m.gender && u.id !== m.id && u.active && !u.pending && [u.name.ar, u.name.en, u.name, u.email].some(v => typeof v === "string" && v.toLowerCase().includes(k)))
        .slice(0, 8).map(u => ({ id: u.id, name: u.name, email: u.email }));
    },
    async readAll() { db.notes.forEach(n => { if (n.to === db.session) n.read = true; }); write(); },
    async addPost(p) { const m = me(); db.posts.push({ id: uid(), author: m.id, gender: m.gender, kind: p.kind, body: p.body, location: p.location, images: p.images, file: p.file, at: Date.now(), likes: [], comments: [], collabs: p.collabs.map(c => ({ id: c.id, status: "pending" })) }); write(); },
    async deletePost(id) { db.posts = db.posts.filter(p => p.id !== id); write(); },
    async like(id) { const l = db.posts.find(p => p.id === id).likes, i = l.indexOf(db.session);
      if (i < 0) { l.push(db.session); tell(id, "like"); } else { l.splice(i, 1); db.notes = db.notes.filter(n => !(n.type === "like" && n.post === id && n.by === db.session)); } write(); },
    async comment(id, text) { db.posts.find(p => p.id === id).comments.push({ by: db.session, text }); tell(id, "comment"); write(); },
    async respond(id, yes) { const p = db.posts.find(p => p.id === id); if (yes) p.collabs.find(c => c.id === db.session).status = "accepted"; else p.collabs = p.collabs.filter(c => c.id !== db.session); write(); },
    async join(id) { const o = opp(id); if (o.regs.length >= o.capacity) throw new Error("full"); o.regs.push({ id: db.session, attended: false }); write(); },
    async leave(id) { const o = opp(id); o.regs = o.regs.filter(r => r.id !== db.session || r.attended); write(); },
    async addOpp(o) { db.opps.unshift({ ...o, id: uid(), owner: db.session, regs: [] }); write(); },
    async confirm(oppId, userId) { const o = opp(oppId), r = o.regs.find(r => r.id === userId); if (r.attended) return; r.attended = true;
      db.notes.push({ id: uid(), to: userId, type: "points", opp: oppId, points: o.points, at: Date.now(), read: false }); write(); },
    async invite(x) { db.users.push({ id: uid(), name: x.name, email: x.email.toLowerCase(), gender: x.gender, level: x.level, role: "student", major: x.major || "", active: true, pending: true }); write(); },
    async setMember(id, patch) { Object.assign(db.users.find(u => u.id === id), patch); write(); }
  };
})();

function makeLiveStore(sb) {
  const ok = ({ data, error }) => { if (error) throw error; return data; };
  const uid = async () => ok(await sb.auth.getSession()).session?.user.id;
  async function upload(dataUrl, folder) {
    const blob = await (await fetch(dataUrl)).blob();
    const path = `${folder}/${await uid()}/${crypto.randomUUID()}.${blob.type === "application/pdf" ? "pdf" : "jpg"}`;
    ok(await sb.storage.from("media").upload(path, blob, { contentType: blob.type }));
    return path;
  }
  async function sign(paths) {
    if (!paths.length) return {};
    const data = ok(await sb.storage.from("media").createSignedUrls(paths, 3600));
    return Object.fromEntries(data.map(x => [x.path, x.signedUrl]));
  }
  return {
    demo: false,
    async load() {
      const id = await uid(); if (!id) return null;
      const me = ok(await sb.from("profiles").select("*").eq("id", id).single());
      if (!me.active) { await sb.auth.signOut(); return null; }
      me.name = me.full_name;
      const rawPosts = ok(await sb.from("posts").select("*, likes(user_id), comments(body, created_at, person:profiles(full_name)), collaborators(user_id, status, person:profiles(full_name)), author_profile:profiles!posts_author_fkey(full_name)").order("created_at", { ascending: false }));
      const rawOpps = ok(await sb.rpc("list_opportunities"));
      const urls = await sign([...rawPosts.flatMap(p => [...p.images, p.file].filter(Boolean)), ...rawOpps.flatMap(o => o.images)]);
      const posts = rawPosts.map(p => ({ id: p.id, author: p.author, authorId: p.author, kind: p.kind, body: p.body, location: p.location, at: Date.parse(p.created_at), images: p.images.map(x => urls[x]), file: urls[p.file] || null,
        authorName: p.author_profile?.full_name, liked: p.likes.some(l => l.user_id === id), likeCount: p.likes.length,
        comments: p.comments.sort((a, b) => a.created_at.localeCompare(b.created_at)).map(c => ({ name: c.person?.full_name, text: c.body })),
        collabs: p.collaborators.map(c => ({ id: c.user_id, status: c.status, name: c.person?.full_name })) }));
      const opps = [];
      for (const o of rawOpps) opps.push({ id: o.id, owner: o.owner, title: o.title, desc: o.description, type: o.type, starts: o.starts_at, place: o.place, map: o.map_url, capacity: o.capacity, points: o.points, level: o.level, gender: o.gender, images: o.images.map(x => urls[x]), taken: o.taken, joined: o.joined, attended: o.attended,
        registrants: o.owner === id || me.role === "owner" ? ok(await sb.rpc("registrants", { opp: o.id })) : [] });
      const board = me.role === "student" ? ok(await sb.rpc("leaderboard")) : [];
      let members = [];
      if (me.role === "admin" || me.role === "owner") {
        let q = sb.from("profiles").select("*").neq("id", id); if (me.role === "admin") q = q.eq("role", "student");
        const active = ok(await q);
        const invites = ok(await sb.from("invites").select("*"));
        members = [...active.map(u => ({ ...u, name: u.full_name })), ...invites.filter(i => i.email !== me.email && (me.role === "owner" || i.role === "student") && !active.some(u => u.email === i.email)).map(i => ({ ...i, id: null, name: i.full_name, pending: true, active: true }))];
      }
      const notes = ok(await sb.from("notifications").select("*, person:profiles!notifications_actor_fkey(full_name), post:posts(body)").order("created_at", { ascending: false }).limit(100))
        .map(n => ({ id: n.id, type: n.type, points: n.points, read: n.read, at: Date.parse(n.created_at), name: n.person?.full_name, title: n.type === "points" ? n.title : n.post?.body }));
      return { me, posts, opps, notes, board, members };
    },
    async signIn(email, password) { ok(await sb.auth.signInWithPassword({ email, password })); },
    async setPassword(password) { ok(await sb.auth.updateUser({ password })); },
    async signOut() { await sb.auth.signOut(); },
    async searchMembers(q) { return ok(await sb.rpc("search_members", { q })).map(u => ({ id: u.id, name: u.full_name, email: u.email })); },
    async readAll() { ok(await sb.from("notifications").update({ read: true }).eq("read", false)); },
    async addPost(p) {
      const me = ok(await sb.from("profiles").select("gender").eq("id", await uid()).single());
      const images = []; for (const x of p.images) images.push(await upload(x, me.gender));
      const file = p.file ? await upload(p.file, me.gender) : null;
      ok(await sb.rpc("create_post", { p_kind: p.kind, p_body: p.body, p_location: p.location, p_images: images, p_file: file, p_collabs: p.collabs.map(c => c.id) }));
    },
    async deletePost(id) { ok(await sb.from("posts").delete().eq("id", id)); },
    async like(id) { const user_id = await uid(); const had = ok(await sb.from("likes").delete().match({ post_id: id, user_id }).select()); if (!had.length) ok(await sb.from("likes").insert({ post_id: id, user_id })); },
    async comment(id, body) { ok(await sb.from("comments").insert({ post_id: id, author: await uid(), body })); },
    async respond(id, yes) { ok(await sb.rpc("respond_collab", { post: id, yes })); },
    async join(id) { ok(await sb.rpc("join_opportunity", { opp: id })); },
    async leave(id) { ok(await sb.rpc("leave_opportunity", { opp: id })); },
    async addOpp(o) {
      const images = []; for (const x of o.images) images.push(await upload(x, "opp"));
      ok(await sb.from("opportunities").insert({ owner: await uid(), title: o.title, description: o.desc, type: o.type, starts_at: new Date(o.starts).toISOString(), place: o.place, map_url: o.map, capacity: o.capacity, points: o.points, level: o.level, gender: o.gender, images }));
    },
    async confirm(opp, member) { ok(await sb.rpc("confirm_attendance", { opp, member })); },
    async invite(x) { ok(await sb.functions.invoke("invite-member", { body: x })); },
    async setMember(id, patch) { const { name, ...rest } = patch; ok(await sb.from("profiles").update(name ? { ...rest, full_name: name } : rest).eq("id", id)); }
  };
}
