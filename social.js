// 계정과 친구: 회원가입, 로그인, 친구창, 친구 서버로 들어가기, 친구 채팅 (Firebase Auth + Realtime Database).
// 누가 무엇을 볼 수 있는지는 서버 규칙(firebase-rules.json)이 막는다. 남의 글은 언제나 글자로만 넣는다 (textContent)
(function () {
  const conf = window.FIREBASE; let mode = 0, pending = '', cfgOk = false;
  const T = window.CitySets.T, Net = () => window.CityNet, Talk = () => window.CityTalk;
  const el = (tag, cls, text, kids) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (kids) e.append(...kids); return e; };
  const btn = (text, cls, act) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = act; return b; };

  // 게임(유니티)이 부르는 문. 설정이 없어도 있어야 한다
  window.CitySocial = {
    mode(m) { mode = m; where(); see(); }, // 0 시작 화면, 1 싱글, 2 멀티, 3 VS
    ready: () => myName ? 1 : !cfgOk || asking || openPane === 'wait' ? 2 : 0, // 0 로그인해야 한다 (시작 화면에 로그인하기 단추), 1 닉네임까지 정했다, 2 로그인 창이 떠 있거나 알아보는 중
    open() { asking = true; see(); const i = pals.querySelector('input'); if (i) i.focus(); },
    want: () => pending, take: () => { const p = pending; pending = ''; return p; }
  };
  if (!conf || !window.firebase) { window.CitySocial.mode = m => { mode = m; }; window.CitySocial.ready = () => 1; window.CitySocial.open = () => { }; return; }

  firebase.initializeApp(conf); const auth = firebase.auth(), db = firebase.database(), NOW = firebase.database.ServerValue.TIMESTAMP, mail = id => id + '@' + (conf.authDomain || conf.projectId + '.firebaseapp.com');
  let me = null, myName = '', epoch = 0, offs = [], friends = new Map(), asks = new Map(), chatWith = null, joining = false, live = false, lastWhere = '', openPane = null, busy = false, asking = false;

  // ---------------- 틀 ----------------
  const css = el('style'); css.textContent = `#pals,#pals *{box-sizing:border-box}#pals{position:fixed;right:2vw;top:4vh;bottom:4vh;width:max(300px,36vw);max-width:96vw;display:none;flex-direction:column;overflow:hidden;background:#0a0c12;color:#fff;font-size:clamp(14px,min(2.7vh,1.9vw),32px);line-height:1.4;border:.25em solid #000;border-radius:1em;box-shadow:0 0 0 .18em #ffcd28,0 .5em 2em rgba(0,0,0,.6);user-select:none}
#pals.on.wide,#pals.on.mid{display:flex}
#pals .head{display:flex;align-items:center;gap:.5em;padding:.7em .9em;font-weight:800;font-size:1.3em;border-bottom:.12em solid #222838}#pals .head b{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#pals .body{flex:1;overflow-y:auto;padding:.8em 1em;display:flex;flex-direction:column;gap:.6em;min-height:0}
#pals button{font-family:inherit;font-weight:700;font-size:1em;line-height:1.2;border:0;border-radius:.5em;padding:.6em .8em;background:#2b3246;color:#fff;cursor:pointer}#pals .head button{font-size:.75em}#pals button:hover{filter:brightness(1.25)}#pals button:disabled{opacity:.5;cursor:default}#pals button.go{background:#26c862;color:#000}#pals button.main{background:#ffcd28;color:#000}#pals button.bad{background:#a32638}#pals button.x{background:none;padding:.3em .5em;color:#c3cadd}#pals button.shut{font-size:1em}
#pals input{width:100%;font-family:inherit;font-weight:600;font-size:1em;padding:.6em .7em;border:.14em solid #38415c;border-radius:.5em;background:#fff;color:#000;outline:none}#pals input:focus{border-color:#ffcd28}#pals h4{margin:.4em 0 0;font-size:.95em;color:#aeb6cc}#pals small{color:#aeb6cc;font-size:.85em}#pals .err{color:#ff8b9b;font-weight:700;min-height:1.4em;margin:0}
#pals .pal{display:flex;flex-wrap:wrap;align-items:center;gap:.5em;padding:.6em .7em;border-radius:.6em;background:#1a2032}#pals .pal .who{flex:1;min-width:5em;cursor:pointer}#pals .pal .who b{display:block;font-size:1.15em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#pals .pal.off{opacity:.55}#pals .dot{width:.8em;height:.8em;border-radius:50%;background:#5b6275;flex:none}#pals .on1 .dot{background:#9dff1f}#pals .new{background:#ff4e68;border-radius:1em;padding:0 .5em;font-weight:800}
#pals .row{display:flex;gap:.5em}#pals .row>*{flex:1}#pals .msgs{flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:.4em;min-height:0;user-select:text}#pals .msgs p{margin:0;padding:.45em .7em;border-radius:.7em;background:#232a3d;max-width:88%;align-self:flex-start;overflow-wrap:anywhere}#pals .msgs p.me{background:#ffcd28;color:#000;align-self:flex-end}
#pals.mid{right:auto;left:50%;top:32%;bottom:auto;transform:translateX(-50%);width:min(92vw,24em);max-height:67%;font-size:clamp(11px,2.4vh,24px);background:rgba(8,10,16,.94);border:.3em solid #000;border-radius:1em;box-shadow:0 0 0 .2em #ffcd28,0 .6em 2em rgba(0,0,0,.6)}#pals.mid .head{justify-content:center;padding:.45em .8em;font-size:1.5em;color:#ffcd28;border:0}#pals.mid .head b{flex:none}#pals.mid button.shut{position:absolute;right:.3em;top:.3em;font-size:1em;padding:.4em .6em}#pals.mid .body{padding:0 1.1em 1em;gap:.5em}#pals.mid input{font-size:1.05em;padding:.55em .7em;border:.15em solid #000}#pals.mid button{font-size:1em;padding:.6em}#pals.mid button.main{font-size:1.3em;padding:.5em;font-weight:800}#pals.mid small{font-size:.8em;text-align:center}#pals.mid.join{top:21%;max-height:77%}#pals .ask{display:flex;flex-direction:column;gap:.35em;text-align:center}#pals.mid .tongues button{padding:.5em .2em;font-size:.95em}#pals.mid .err{text-align:center;min-height:1.3em}#palsTab{position:fixed;right:0;top:12px;display:none;padding:9px 13px;border:3px solid #000;border-right:0;border-radius:10px 0 0 10px;background:#ffcd28;color:#000;font:800 15px/1.2 inherit;font-family:inherit;cursor:pointer}#palsTab.on{display:block}#palsTab.ping{background:#ff4e68;color:#fff}
#palsTab{position:fixed;right:2vw;top:14vh;display:none;box-sizing:border-box;width:5.7em;height:2.4em;padding:0;white-space:nowrap;border:.16em solid #000;border-radius:.6em;background:#ffcd28;color:#000;font-family:inherit;font-weight:800;font-size:clamp(12px,min(3.5vh,1.95vw),43px);line-height:1.2;box-shadow:0 .15em 0 #000;cursor:pointer}#palsTab:hover{filter:brightness(1.12)}#palsTab.ping::after{content:attr(data-n);position:absolute;left:-.8em;top:-.7em;min-width:1.7em;height:1.7em;box-sizing:border-box;padding:0 .3em;border:.14em solid #000;border-radius:1em;background:#fff;color:#e0203c;font-size:.8em;line-height:1.4em;text-align:center}#palsTab.on{display:block}#palsTab.ping{background:#ff4e68;color:#fff}
#palsPop{position:fixed;left:50%;top:3vh;transform:translateX(-50%);max-width:80vw;padding:.5em 1em;border:.18em solid #000;border-radius:.6em;background:#fff;color:#000;font-weight:800;font-size:clamp(15px,min(3.2vh,2.4vw),36px);opacity:0;transition:opacity .3s;pointer-events:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#palsPop.on{opacity:1}`; document.head.append(css);
  const pals = el('div'), tab = btn(T('친구'), '', () => { wide = true; see(); }), pop = el('div'); pals.id = 'pals'; tab.id = 'palsTab'; pop.id = 'palsPop'; document.body.append(pals, tab, pop); let wide = false, popT = 0;
  for (const e of ['keydown', 'keyup', 'keypress']) pals.addEventListener(e, v => v.stopPropagation());
  pals.addEventListener('contextmenu', e => e.stopPropagation());
  /// 커서가 풀려 있을 때(시작 화면, 멈춤)만 보인다
  function see() { const on = cfgOk && !document.pointerLockElement && !(Talk() && Talk().busy()) && !window.CitySets.open(); const mid = !myName; pals.className = (on && (!mid || asking || openPane === 'wait') ? 'on ' : '') + (mid ? joinNow && openPane === 'gate' ? 'mid join' : 'mid' : wide ? 'wide' : ''); const n = asks.size + [...friends.values()].reduce((a, f) => a + f.fresh, 0), k = [...friends.values()].filter(f => f.at).length; tab.className = (on && !wide && !mid ? 'on ' : '') + (n ? 'ping' : ''); tab.textContent = T('친구 {0}', k); tab.dataset.n = n > 99 ? '99+' : n; tab.title = n ? T('친구 {0} · 새 소식 {1}', k, n) : ''; if (!on && pals.contains(document.activeElement)) document.activeElement.blur(); }
  document.addEventListener('pointerlockchange', see); setInterval(() => { where(); see(); }, 1000);
  function say(text) { pop.textContent = text; pop.classList.add('on'); clearTimeout(popT); popT = setTimeout(() => pop.classList.remove('on'), 4000); }
  const head = (title, ...more) => el('div', 'head', null, [el('b', '', title), ...more, ...(myName ? [btn('✕', 'x shut', () => { wide = false; see(); })] : openPane === 'wait' ? [] : [btn('✕', 'x shut', shut)])]);
  function shut() { asking = false; see(); if (document.activeElement) document.activeElement.blur(); }
  pals.addEventListener('keydown', e => { if (e.key !== 'Escape' || e.isComposing) return; if (myName) { wide = false; see(); } else if (asking) shut(); });

  // ---------------- 들어오기 ----------------
  const WHY = { 'auth/email-already-in-use': '이미 있는 아이디예요', 'auth/invalid-credential': '아이디나 비밀번호가 달라요', 'auth/invalid-login-credentials': '아이디나 비밀번호가 달라요', 'auth/wrong-password': '아이디나 비밀번호가 달라요', 'auth/user-not-found': '아이디나 비밀번호가 달라요', 'auth/weak-password': '비밀번호가 너무 쉬워요', 'auth/too-many-requests': '너무 많이 시도했어요. 조금 있다 해 주세요', 'auth/network-request-failed': '인터넷 연결을 확인해 주세요' };
  function field(type, hint, auto) { const i = el('input'); i.type = type; i.placeholder = hint; i.autocomplete = auto; i.spellcheck = false; i.autocapitalize = 'off'; return i; }
  let joinNow = false;
  function gate(join) {
    joinNow = join; openPane = 'gate'; const id = field('text', T('아이디 (영어, 숫자)'), 'username'), pw = field('password', T('비밀번호'), join ? 'new-password' : 'current-password'), err = el('p', 'err'); id.maxLength = 16;
    const form = el('form', 'body', null, [id, pw]); let pw2; if (join) { pw2 = field('password', T('비밀번호 한 번 더'), 'new-password'); form.append(pw2); } const ok = el('button', 'main', join ? T('회원가입') : T('로그인')); ok.type = 'submit'; form.append(err, ok, btn(join ? T('이미 아이디가 있어요') : T('처음이에요 (회원가입)'), '', () => gate(!join)));
    if (join) form.append(el('div', 'ask', null, [el('b', '', T('언어를 선택하세요')), window.CitySets.picker()]));
    form.append(el('small', '', join ? T('다른 곳에서 쓰는 비밀번호는 쓰지 마세요. 비밀번호를 잊으면 다시 찾을 수 없어요.') : T('로그인하면 게임을 할 수 있어요.')));
    form.onsubmit = async e => {
      e.preventDefault(); if (ok.disabled) return; const u = id.value.trim().toLowerCase(); if (!/^[a-z0-9_]{4,16}$/.test(u)) { err.textContent = T('아이디는 영어, 숫자로 4~16자예요'); return; } if (join && pw.value.length < 8) { err.textContent = T('비밀번호는 8자 이상이에요'); return; } if (join && pw.value !== pw2.value) { err.textContent = T('비밀번호가 서로 달라요'); return; }
      ok.disabled = true; err.textContent = ''; try { if (join) await auth.createUserWithEmailAndPassword(mail(u), pw.value); else await auth.signInWithEmailAndPassword(mail(u), pw.value); } catch (x) { err.textContent = WHY[x.code] ? T(WHY[x.code]) : T('안 됐어요. 다시 해 주세요 ({0})', x.code || T('알 수 없음')); } ok.disabled = false;
    };
    pals.replaceChildren(head(join ? T('회원가입') : T('로그인')), form); see(); if (mode === 0) id.focus();
  }
  function naming() {
    openPane = 'name'; const n = field('text', T('닉네임 (한글도 돼요)'), 'off'), err = el('p', 'err'), ok = el('button', 'main', T('정하기')); n.maxLength = 10; ok.type = 'submit'; const form = el('form', 'body', null, [n, el('small', '', T('친구가 이 이름으로 나를 찾아요. 나중에 바꿀 수 없어요. 진짜 이름은 쓰지 않는 게 좋아요.')), err, ok, btn(T('로그아웃'), '', out)]);
    form.onsubmit = async e => {
      e.preventDefault(); const s = n.value.normalize('NFC').trim(), my = me, k = s.toLowerCase(); if (!/^[a-zA-Z0-9_가-힣]{2,10}$/.test(s)) { err.textContent = T('한글, 영어, 숫자로 2~10자예요'); return; } ok.disabled = true; err.textContent = '';
      try { if ((await db.ref('names/' + k).get()).exists()) err.textContent = T('이미 있는 닉네임이에요'); else { await db.ref().update({ ['names/' + k]: my, ['users/' + my + '/name']: s }); if (me === my) enter(s); return; } } catch (x) { err.textContent = T('안 됐어요. 다른 닉네임으로 해 보세요'); } ok.disabled = false;
    };
    pals.replaceChildren(head(T('닉네임 정하기')), form); see(); if (mode === 0) n.focus();
  }
  async function out() { const u = me; try { if (u && myName) { await db.ref('presence/' + u).onDisconnect().cancel(); await db.ref('presence/' + u).remove(); } } catch (e) { } await auth.signOut(); }
  auth.onAuthStateChanged(async u => {
    const my = ++epoch; for (const f of offs) f(); offs = []; for (const f of friends.values()) f.stop(); friends = new Map(); asks = new Map(); chatWith = null; me = u ? u.uid : null; myName = ''; live = false; lastWhere = ''; Talk() && Talk().name(''); cfgOk = true; if (!u) { asking = false; gate(false); return; }
    openPane = 'wait'; pals.replaceChildren(head(T('들어가는 중')), el('div', 'body')); see(); let s; try { s = (await Promise.race([db.ref('users/' + me + '/name').get(), new Promise((y, n) => setTimeout(() => n(new Error('늦음')), 12000))])).val(); } catch (e) { if (my === epoch) { pals.replaceChildren(head(T('연결 안 됨')), el('div', 'body', null, [el('p', 'err', T('서버에 이어지지 않았어요.')), btn(T('다시 하기'), 'main', () => location.reload()), btn(T('로그아웃'), '', out)])); } return; }
    if (my !== epoch) return; if (s) enter(s); else naming();
  });

  window.CitySets.on(only => {
    if (only) { see(); return; } const had = [...pals.querySelectorAll('input')].map(i => i.value), back = () => pals.querySelectorAll('input').forEach((i, k) => { if (had[k]) i.value = had[k]; });
    if (openPane === 'gate') { gate(joinNow); back(); } else if (openPane === 'name') { naming(); back(); } else if (openPane === 'chat' && friends.has(chatWith)) { talkTo(friends.get(chatWith)); back(); } else { const n = pals.querySelector('.add input'); if (n) n.placeholder = T('닉네임으로 친구 추가'); addErr = ''; list(); }
  });

  // ---------------- 들어온 뒤 ----------------
  function on(ref, ev, f) { const h = ref.on(ev, f, () => { }); return () => ref.off(ev, h); }
  const names = new Map(); async function nameOf(id) { if (!names.has(id)) names.set(id, db.ref('users/' + id + '/name').get().then(s => s.val() || T('알 수 없음')).catch(() => { names.delete(id); return T('알 수 없음'); })); return names.get(id); }
  const pair = f => [me, f].sort().join('_'), seenKey = f => 'chubby.seen.' + pair(f);
  const recall = k => { try { return +localStorage.getItem(k) || 0; } catch (e) { return 0; } }, keep = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
  function enter(s) {
    myName = s; asking = false; Talk() && Talk().name(s); const my = epoch, mine = db.ref('presence/' + me); openPane = 'list'; list();
    offs.push(on(db.ref('.info/connected'), 'value', async v => { live = false; if (v.val() !== true) return; try { await mine.onDisconnect().remove(); } catch (e) { return; } if (my !== epoch) return; live = true; lastWhere = ''; where(); }));
    offs.push(on(mine, 'value', v => { if (live && lastWhere && v.val() === null) { lastWhere = ''; where(); } })); // 다른 탭을 닫으며 지워졌으면 다시 적는다
    offs.push(on(db.ref('requests/' + me), 'value', async v => { const now = Object.keys(v.val() || {}), next = new Map(); for (const id of now) next.set(id, await nameOf(id)); if (my !== epoch) return; for (const [id, n] of next) if (!asks.has(id)) say(T('{0}님이 친구 신청을 보냈어요', n)); asks = next; list(); }));
    offs.push(on(db.ref('friends/' + me), 'value', async v => {
      const ids = Object.keys(v.val() || {}); for (const [id, f] of [...friends]) if (!ids.includes(id)) { f.stop(); friends.delete(id); if (chatWith === id) { chatWith = null; openPane = 'list'; } }
      for (const id of ids) if (!friends.has(id)) { const f = { id, name: '...', at: '', msgs: [], fresh: 0, stop() { } }; friends.set(id, f); watch(f, my); } list();
    }));
  }
  function watch(f, my) {
    nameOf(f.id).then(n => { f.name = n; list(); }); const a = on(db.ref('presence/' + f.id), 'value', v => { f.at = typeof v.val() === 'string' ? v.val() : ''; list(); });
    let loaded = false; const b = on(db.ref('dm/' + pair(f.id)).limitToLast(50), 'value', v => {
      const had = f.msgs.length ? f.msgs[f.msgs.length - 1].at : 0; f.msgs = []; v.forEach(m => { const x = m.val(); if (x && typeof x.text === 'string') f.msgs.push({ me: x.from === me, text: x.text.slice(0, 200), at: x.at }); });
      const last = f.msgs[f.msgs.length - 1], reading = chatWith === f.id && pals.className === 'on wide'; if (reading && last) keep(seenKey(f.id), last.at); const seen = recall(seenKey(f.id)); f.fresh = f.msgs.filter(m => !m.me && m.at > seen).length;
      if (loaded && last && !last.me && last.at > had && !reading) { say(f.name + ': ' + last.text); Talk() && Talk().whisper(f.name, last.text); } loaded = true; if (chatWith === f.id) messages(f); list();
    }); f.stop = () => { a(); b(); };
  }
  /// 지금 어디서 노는지 친구에게 알린다
  function where() {
    const s = Net() && Net().state(), at = Net() && Net().prefix() || ''; let w = 'menu'; if (at.startsWith('room-') && s && s.seated) w = 'p:' + at.slice(5); else if (mode === 2 && at === 'open' && s && s.seated) w = 'b:' + s.room; else if (mode === 1) w = 'solo'; else if (mode === 3) w = 'vs';
    if (!live || !me || !myName || w === lastWhere) return; lastWhere = w; db.ref('presence/' + me).set(w).catch(() => { lastWhere = ''; });
  }
  const PLACE = w => !w ? T('접속 안 함') : w === 'menu' ? T('시작 화면') : w === 'solo' ? T('싱글 하는 중') : w === 'vs' ? T('VS 하는 중') : w[0] === 'p' ? T('파티에 있음') : T('멀티 하는 중');
  function go(f) { if (!/^(b:\d{1,3}|p:\d{5})$/.test(f.at)) return; if (f.at === lastWhere) { say(T('이미 같은 서버에 있어요')); return; } pending = f.at; wide = false; see(); say(T('{0}님의 서버로 가는 중', f.name)); }

  // ---------------- 친구 목록 ----------------
  let addText = '', addErr = '';
  function list() {
    see(); if (openPane !== 'list' || !myName) return; const old = pals.querySelector('.add input'), hot = old && document.activeElement === old; if (old && old.dataset.ime) return; // 한글을 짜 맞추는 동안에는 건드리지 않는다
    const scroll = pals.querySelector('.body') ? pals.querySelector('.body').scrollTop : 0, body = el('div', 'body'), add = el('form', 'row add'), n = old || field('text', T('닉네임으로 친구 추가'), 'off'), ok = el('button', 'main', T('추가')); n.maxLength = 10; ok.type = 'submit'; ok.style.flex = 'none'; add.append(n, ok); n.oncompositionstart = () => { n.dataset.ime = '1'; }; n.oncompositionend = () => { delete n.dataset.ime; setTimeout(list, 0); };
    add.onsubmit = e => { e.preventDefault(); ask(n); }; body.append(add, el('p', 'err', addErr));
    if (asks.size) body.append(el('h4', '', T('친구 신청'))); for (const [id, name] of asks) body.append(el('div', 'pal', null, [el('div', 'who', null, [el('b', '', name)]), btn(T('수락'), 'go', () => answer(id, true)), btn(T('거절'), '', () => answer(id, false)), btn(T('차단'), 'bad', () => answer(id, false, true))]));
    const all = [...friends.values()].sort((a, b) => !a.at - !b.at || a.name.localeCompare(b.name)); body.append(el('h4', '', T('친구 {0}/{1}', all.filter(f => f.at).length, all.length))); if (!all.length) body.append(el('small', '', T('아직 친구가 없어요. 닉네임으로 추가해 보세요.')));
    for (const f of all) { const w = el('div', 'who', null, [el('b', '', f.name), el('small', '', PLACE(f.at))]); w.onclick = () => talkTo(f); const r = el('div', 'pal ' + (f.at ? 'on1' : 'off'), null, [el('span', 'dot'), w]); if (f.fresh) r.append(el('span', 'new', f.fresh)); if (/^[bp]:/.test(f.at)) r.append(btn(T('참가하기'), 'go', () => go(f))); body.append(r); }
    pals.replaceChildren(head(myName, btn(T('로그아웃'), 'x', out)), body); body.scrollTop = scroll; if (hot) n.focus(); see();
  }
  async function ask(input) {
    const s = input.value.normalize('NFC').trim(), k = s.toLowerCase(); if (busy || !s) return; busy = true; const tell = t => { addErr = t; }; try {
      if (!/^[a-z0-9_가-힣]{2,10}$/.test(k)) tell(T('그런 닉네임은 없어요')); else { const id = (await db.ref('names/' + k).get()).val(); if (!id) tell(T('그런 닉네임은 없어요')); else if (id === me) tell(T('내 닉네임이에요')); else if (friends.has(id)) tell(T('이미 친구예요')); else if (asks.has(id)) { await answer(id, true); tell(''); input.value = ''; } else { await db.ref('blocks/' + me + '/' + id).remove(); await db.ref('requests/' + id + '/' + me).set(NOW).catch(() => { }); tell(''); input.value = ''; say(T('{0}님에게 친구 신청을 보냈어요', s)); } } // 이미 보냈거나 차단당했어도 티 내지 않는다
    } catch (e) { tell(T('안 됐어요. 다시 해 주세요')); } busy = false; list();
  }
  async function answer(id, yes, block) { const u = { ['requests/' + me + '/' + id]: null }; if (yes) { u['friends/' + me + '/' + id] = true; u['friends/' + id + '/' + me] = true; } if (block) u['blocks/' + me + '/' + id] = true; try { await db.ref().update(u); } catch (e) { say(T('안 됐어요. 다시 해 주세요')); } }

  // ---------------- 친구 채팅 ----------------
  let msgs;
  function talkTo(f) {
    openPane = 'chat'; chatWith = f.id; msgs = el('div', 'msgs'); const n = field('text', T('메시지'), 'off'), form = el('form', 'row', null, [n]); n.maxLength = 200; let sure = false, last = 0; const cut = btn(T('친구 끊기'), 'x', () => { if (!sure) { sure = true; cut.textContent = T('정말 끊을까요?'); return; } db.ref().update({ ['friends/' + me + '/' + f.id]: null, ['friends/' + f.id + '/' + me]: null }).catch(() => say(T('안 됐어요. 다시 해 주세요'))); });
    form.onsubmit = async e => { e.preventDefault(); const s = n.value.trim(); if (!s || Date.now() - last < 400) return; last = Date.now(); n.value = ''; try { await db.ref('dm/' + pair(f.id)).push({ from: me, text: s, at: NOW }); } catch (x) { if (!n.value) n.value = s; say(T('보내지 못했어요')); } };
    const body = el('div', 'body', null, [msgs, form, cut]); body.style.overflow = 'hidden'; pals.replaceChildren(head(f.name, btn(T('뒤로'), '', () => { chatWith = null; openPane = 'list'; list(); })), body); messages(f); n.focus(); see();
  }
  function messages(f) { if (!msgs) return; msgs.replaceChildren(...f.msgs.map(m => el('p', m.me ? 'me' : '', m.text))); msgs.scrollTop = msgs.scrollHeight; const last = f.msgs[f.msgs.length - 1]; if (last && pals.className === 'on wide') { keep(seenKey(f.id), last.at); f.fresh = 0; } }

  // ---------------- 빗금 말 ----------------
  const mix = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761) >>> 0; b = Math.imul(b ^ c, 1597334677) >>> 0; } return a.toString(16) + b.toString(16); };
  let sheet = null; const fold = () => { if (sheet) { sheet.remove(); sheet = null; } };
  /// 볼 수 있는 사람인지는 서버 규칙이 정한다. 거절당하면 아무 일도 없던 것처럼 둔다
  window.CitySocial.slash = async k => {
    if (!myName || mix(k) !== '76f03b033398941b') return; const my = epoch; let all; try { all = (await db.ref('users').get()).val() || {}; } catch (e) { return; } if (my !== epoch) return;
    const ns = Object.values(all).map(u => u && u.name).filter(n => typeof n === 'string').sort((a, b) => a.localeCompare(b)); fold(); if (document.pointerLockElement) document.exitPointerLock();
    const grid = el('div', '', null, ns.map(n => el('span', '', n))), top = el('div', '', null, [el('b', '', ns.length + '명'), btn('✕', '', fold)]); sheet = el('div', '', null, [top, grid]); sheet.id = 'sheet';
    sheet.style.cssText = 'position:fixed;z-index:9;left:50%;top:50%;transform:translate(-50%,-50%);width:min(90vw,44em);max-height:80vh;display:flex;flex-direction:column;gap:.7em;padding:1em;box-sizing:border-box;background:#0a0c12;color:#fff;border:.2em solid #ffcd28;border-radius:.8em;font-size:clamp(14px,2.6vh,26px);font-weight:700;user-select:text';
    top.style.cssText = 'display:flex;justify-content:space-between;align-items:center'; top.lastChild.style.cssText = 'font:inherit;padding:.3em .7em;border:0;border-radius:.4em;background:#2b3246;color:#fff;cursor:pointer'; grid.style.cssText = 'overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(8em,1fr));gap:.3em .8em'; document.body.append(sheet);
  };
  addEventListener('keydown', e => { if (sheet && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); fold(); } }, true); auth.onAuthStateChanged(fold);
})();
