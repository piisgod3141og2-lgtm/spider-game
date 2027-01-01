// 여럿이 함께 하기: 서버 없이 브라우저끼리 바로 잇는다 (PeerJS / WebRTC).
// 방에는 정해진 수의 자리가 있고, 들어오는 사람은 빈 자리를 하나 잡은 뒤 나머지 자리의 사람 모두와 이어진다.
(function () {
  const ROOT = 'chubby-city-v4-', WAIT = 9000, JOIN = 1, LEAVE = 2, SEATED = 3, FULL = 4, MATCHED = 5, TALK = 200;

  /// o: prefix 방 이름, seats 자리 수, rooms 방 수(차면 다음 방), first 처음 앉아 볼 자리, only 그 자리만
  function mesh(o, on) {
    let peer = null, room = o.start || 1, seat = o.first || 0, seated = false, closed = false, retry = 1000, nextId = 1;
    const links = new Map(), name = (r, s) => ROOT + o.prefix + '-' + r + '-' + s, seatOf = id => +id.slice(id.lastIndexOf('-') + 1);
    function drop(id, l) { if (links.get(id) === l) links.delete(id); if (l.open) { l.open = false; on.leave(l); } try { l.conn.close(); } catch (e) { } }
    function add(conn, mine) {
      const id = conn.peer, now = Date.now(), had = links.get(id);
      if (!id.startsWith(ROOT + o.prefix + '-')) { conn.close(); return; }
      if (had) { // 둘이 동시에 서로 불렀으면 뒷자리 사람이 건 쪽을 남긴다
        const alive = had.open ? now - had.heard < 2500 : now - had.since < WAIT;
        if (!mine && had.mine && alive && seatOf(id) < seat) { conn.on('open', () => conn.close()); return; }
        drop(id, had);
      }
      const l = { conn, idx: nextId++, seat: seatOf(id), open: false, mine, since: now, heard: now }; links.set(id, l);
      conn.on('open', () => { if (closed || links.get(id) !== l) { conn.close(); return; } l.open = true; l.heard = Date.now(); on.join(l); });
      conn.on('data', d => { if (!l.open || !(d instanceof ArrayBuffer) || d.byteLength > 16000) return; l.heard = Date.now(); on.data(l, new Uint8Array(d)); });
      conn.on('close', () => drop(id, l)); conn.on('error', () => drop(id, l)); conn.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') drop(id, l); });
    }
    // 중계 서버와 끊겨 있는 동안은 부를 수 없다 (connect 가 아무것도 돌려주지 않는다)
    const call = s => { if (!peer || peer.destroyed || peer.disconnected) return false; const c = peer.connect(name(room, s), { serialization: 'raw', reliable: false }); if (c) add(c, true); return !!c; };
    // 중계 서버는 한꺼번에 많이 부르면 끊어 버린다. 그래서 있을 만한 자리만 조금씩 부른다:
    // 들어온 사람이 앞자리(먼저 온 사람)를 부르고, 못 이은 자리와 바로 뒷자리 몇 개만 이따금 다시 불러 본다
    let turn = 0; const lone = (from, to) => { const r = []; for (let s = from; s < to; s++) if (s !== seat && !links.has(name(room, s))) r.push(s); return r; };
    const sweeper = setInterval(() => {
      if (!seated || !peer || peer.disconnected) return; const now = Date.now(); for (const [id, l] of links) if (!l.open && now - l.since > WAIT) drop(id, l); turn++;
      const low = lone(0, seat); for (let i = 0; i < Math.min(2, low.length); i++) call(low[(turn * 2 + i) % low.length]); if (turn % 2) return; const high = lone(seat + 1, Math.min(o.seats, seat + 7)); if (high.length) call(high[(turn >> 1) % high.length]);
    }, 2500);
    function sit() {
      if (closed) return; const p = peer = new Peer(name(room, seat), { debug: 0 }); let over = false;
      const again = ms => { if (over || closed) return; over = true; seated = false; for (const [id, l] of [...links]) drop(id, l); try { p.destroy(); } catch (e) { } setTimeout(sit, ms); };
      const ringAll = () => lone(0, seat).slice(0, 12).forEach((s, i) => setTimeout(() => { if (!over && !closed && seated && !links.has(name(room, s))) call(s); }, i * 200));
      p.on('open', () => { retry = 1000; if (closed) return; if (seated) { for (const [id, l] of [...links]) if (!l.open && l.mine) drop(id, l); ringAll(); return; } seated = true; on.seated(seat); ringAll(); }); // 끊겼다 다시 이어졌으면 못 이은 사람을 바로 다시 부른다
      p.on('connection', c => add(c, false));
      p.on('disconnected', () => { if (!over && !closed && seated) setTimeout(() => { if (!closed && !p.destroyed && p.disconnected) try { p.reconnect(); } catch (e) { } }, 2000); });
      p.on('error', e => {
        if (closed || e.type === 'webrtc' || e.type === 'browser-incompatible') return;
        if (e.type === 'peer-unavailable') { const m = /(\S+)$/.exec(e.message || ''), l = m && links.get(m[1]); if (l && !l.open) drop(m[1], l); return; }
        if (e.type === 'unavailable-id') {
          if (seated) { again(3000); return; }
          if (o.only || ++seat >= o.seats) { if (o.only || room >= o.rooms) { api.close(); on.full(); return; } seat = o.first || 0; room++; } again(50); return;
        }
        if (p.destroyed || !seated) { again(retry); retry = Math.min(30000, retry * 2); }
      });
    }
    const api = {
      send(data, idx) {
        for (const l of links.values()) if (l.open && (idx < 0 || l.idx === idx)) {
          const ch = l.conn.dataChannel; if (!ch || ch.readyState !== 'open' || ch.bufferedAmount > 65536 && (data[0] < 3 || data[0] === 10)) continue; // 밀리면 위치는 건너뛴다. 다음 것이 곧 온다
          try { l.conn.send(data.buffer); } catch (e) { }
        }
      },
      close() { if (closed) return; closed = true; clearInterval(sweeper); links.clear(); if (peer) try { peer.destroy(); } catch (e) { } },
      open: () => [...links.values()].filter(l => l.open), state: () => ({ room, seat, seated, open: api.open().length })
    };
    sit(); return api;
  }

  // ---------------- 게임이 있는 방 ----------------
  let game = null, inbox = [], prefixNow = '', aim = 0;
  function post(what, idx, data) {
    const n = data ? data.length : 0, m = new Uint8Array(5 + n); new DataView(m.buffer).setInt32(0, idx, true); m[4] = what; if (n) m.set(data, 5);
    if (inbox.length > 600) inbox = inbox.filter(x => x[4] !== 0); inbox.push(m); // 탭이 가려져 못 읽는 동안 쌓인 것은 버린다
  }
  function leave() { if (game) game.close(); game = null; prefixNow = ''; inbox = inbox.filter(m => m[4] === MATCHED); }
  function join(prefix, seats, rooms, first, only) {
    leave(); if (!window.Peer) return; const live = f => (...a) => { if (game === me) f(...a); };
    const start = aim; aim = 0; if (start) rooms = start; prefixNow = prefix; // 친구가 있는 방이면 그 방만 노린다
    const me = game = mesh({ prefix, seats, rooms, first, start, only: !!only }, { join: live(l => post(JOIN, l.idx, [l.seat])), leave: live(l => post(LEAVE, l.idx)), data: live((l, d) => d[0] === TALK ? hear(l, d) : post(0, l.idx, d)), seated: live(s => post(SEATED, 0, [s])), full: live(() => post(FULL, 0)) });
  }

  // ---------------- 매칭 ----------------
  // 기다리는 무리의 대표들이 대기실 한 곳에 모이고, 가장 앞자리 사람이 짝을 지어 만날 방 번호를 나눠 준다
  let hall = null, timer = 0; const text = new TextEncoder(), read = new TextDecoder();
  function stop() { clearInterval(timer); if (hall) hall.close(); hall = null; }
  function pair(list, size) { // 한 팀 size 명. 둘이 온 무리는 갈라놓지 않는다
    const teams = [], single = []; for (const g of list) { if (g.n >= size) teams.push([g]); else { single.push(g); if (single.length === size) teams.push(single.splice(0)); } } return teams.length < 2 ? null : [teams[0], teams[1]];
  }
  function find(size, n) {
    stop(); if (!window.Peer) return; const began = Date.now(); let info = new Map(), mine = -1, sat = Date.now();
    const done = (team, code) => { stop(); post(MATCHED, 0, new Uint8Array([team, ...text.encode(code)])); };
    const enter = () => { info = new Map(); mine = -1; sat = Date.now(); const h = hall = mesh({ prefix: 'hall' + size, seats: 12, rooms: 20 }, {
      join() { }, leave: l => info.delete(l.idx), seated: s => { mine = s; }, full() { },
      data(l, d) { if (hall !== h) return; let m; try { m = JSON.parse(read.decode(d)); } catch (e) { return; } if (typeof m.code === 'string' && /^\w{6,20}$/.test(m.code) && Number.isInteger(m.team) && m.team >= 0 && m.team <= 5) done(m.team, m.code); else if (m.n === 1 || m.n === 2) info.set(l.idx, { n: m.n, t: +m.t || 0, at: Date.now(), came: (info.get(l.idx) || { came: Date.now() }).came, seat: l.seat, idx: l.idx }); }
    }); };
    const say = (o, idx) => hall.send(text.encode(JSON.stringify(o)), idx);
    enter(); timer = setInterval(() => {
      if (mine < 0) return; const now = Date.now(), others = [...info.values()].filter(g => now - g.at < 3500);
      if (!others.length && now - sat > 15000 && hall.state().room > 1) { hall.close(); enter(); return; } // 뒷방에 혼자 남았으면 앞방으로
      say({ n, t: began }, -1); if (others.some(g => g.seat < mine)) return;
      let list = [{ n, t: began, idx: 0 }, ...others].sort((a, b) => a.t - b.t || a.idx - b.idx), got;
      if (size === 5) { // 데스매치: 다섯이 모이면 바로, 12초가 지나면 있는 사람끼리 간다 (빈자리는 게임이 AI 로 채운다). team 은 사람 수다
        if (list.length < 5 && (list.length < 2 || now - Math.min(began, ...others.map(g => g.came)) < 12000)) return; const five = [list.find(g => !g.idx), ...list.filter(g => g.idx).slice(0, 4)], code = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join('');
        clearInterval(timer); const tell = () => { for (const g of five) if (g.idx && hall) say({ code, team: five.length }, g.idx); }; tell(); setTimeout(tell, 150); setTimeout(tell, 300); setTimeout(() => done(five.length, code), 500); return;
      }
      while ((got = pair(list, size))) {
        const code = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join(''); let me = -1;
        got.forEach((gs, team) => gs.forEach(g => { if (g.idx) { say({ code, team }, g.idx); info.delete(g.idx); } else me = team; }));
        if (me >= 0) { clearInterval(timer); setTimeout(() => done(me, code), 400); return; } list = list.filter(g => !got.flat().includes(g)); // 보낼 틈을 주고 나간다
      }
    }, 700);
  }

  // ---------------- 채팅 ----------------
  // 글은 이어진 사람들에게 바로 보낸다. 받은 글은 언제나 글자로만 넣는다 (textContent)
  const LONG = 100, KEEP = 40; const T = window.CitySets.T, GUEST = T('손님') + (100 + Math.floor(Math.random() * 900)); let who = GUEST, box, list, field, typing = false, lastSaid = 0;
  const clean = (s, n) => typeof s === 'string' ? [...s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').trim()].slice(0, n).join('') : '';
  function build() {
    if (box) return; const css = document.createElement('style'); css.textContent = `#talk{position:fixed;left:2.5vw;bottom:13vh;width:min(46vw,32em);font-size:clamp(15px,min(3vh,2.2vw),36px);line-height:1.4;color:#fff;pointer-events:none;display:none;text-shadow:0 0 3px #000,0 1px 2px #000;font-weight:700}
#talk.on{display:block}#talk .list{max-height:46vh;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;gap:.25em;padding:.4em;border-radius:.6em;overflow-wrap:anywhere}#talk .list p{margin:0;padding:.2em .6em;border-radius:.5em;background:rgba(0,0,0,.55);align-self:flex-start;max-width:100%;box-sizing:border-box;transition:opacity .6s}#talk .list p.old{opacity:0}
#talk.open .list{background:rgba(0,0,0,.45)}#talk.open .list p.old{opacity:1}#talk input{display:none;box-sizing:border-box;width:100%;margin-top:.4em;padding:.5em .7em;border:.18em solid #ffcd28;border-radius:.6em;background:#fff;color:#000;font:inherit;outline:none;pointer-events:auto}#talk.open input{display:block}`; document.head.append(css);
    box = document.createElement('div'); box.id = 'talk'; list = document.createElement('div'); list.className = 'list'; field = document.createElement('input'); field.maxLength = LONG; field.placeholder = T('Enter로 보내기'); field.autocomplete = 'off'; box.append(list, field); document.body.append(box);
    for (const e of ['keydown', 'keyup', 'keypress']) field.addEventListener(e, v => { v.stopPropagation(); if (e !== 'keydown' || v.isComposing || v.keyCode === 229) return; if (v.key === 'Enter') { v.preventDefault(); say(field.value); shut(); const c = document.getElementById('game'), p = c.requestPointerLock && c.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } else if (v.key === 'Escape' || v.key === 'Tab') { v.preventDefault(); shut(); } });
    field.addEventListener('blur', () => { if (typing) shut(); });
  }
  function line(name, text) {
    build(); const p = document.createElement('p'); if (name) { const b = document.createElement('span'); let h = 0; for (const c of name) h = (h * 31 + c.codePointAt(0)) % 360; b.style.color = `hsl(${h},100%,72%)`; b.textContent = name + ': '; p.append(b); }
    p.append(document.createTextNode(text)); list.append(p); while (list.children.length > KEEP) list.firstChild.remove(); setTimeout(() => p.classList.add('old'), 9000);
  }
  /// 빗금으로 네 도막 넘게 이은 말은 채팅이 아니다. 남에게 보내지 않는다
  function slash(s) { const k = s.normalize('NFC').replace(/^\//, ''); if (!/^[^\/\s]+(\/[^\/\s]+){3,}$/.test(k)) return false; const S = window.CitySocial; if (S && S.slash) S.slash(k); return true; }
  function say(s) { s = clean(s, LONG); if (slash(s)) return; const now = Date.now(); if (!s || !game || now - lastSaid < 400) return; lastSaid = now; const t = text.encode(JSON.stringify({ n: who, t: s })), d = new Uint8Array(1 + t.length); d[0] = TALK; d.set(t, 1); game.send(d, -1); line(who, s); }
  function hear(l, d) { // 한 사람이 쏟아 내는 글은 버린다
    const now = Date.now(); l.talk = Math.min(5, (l.talk ?? 5) + (now - (l.talkAt || now)) / 1000); l.talkAt = now; if (l.talk < 1) return; l.talk--;
    let m; try { m = JSON.parse(read.decode(d.subarray(1))); } catch (e) { return; } if (!m) return; const s = clean(m.t, LONG); if (s) line(clean(m.n, 12) || T('손님'), s);
  }
  function shut() { if (!typing) return; typing = false; field.value = ''; box.classList.remove('open'); field.blur(); document.getElementById('game').focus(); }
  window.CityTalk = {
    show(on) { build(); shut(); box.classList.toggle('on', on); list.textContent = ''; field.placeholder = T('Enter로 보내기'); if (on) line('', T('/ 를 누르면 채팅할 수 있어요')); },
    open() { build(); typing = true; box.classList.add('open'); if (document.pointerLockElement) document.exitPointerLock(); field.value = ''; field.focus(); }, typing: () => typing || document.activeElement instanceof HTMLInputElement, busy: () => typing,
    name(n) { who = n || GUEST; }, me: () => who, whisper(n, t) { line(T('[친구] {0}', n), t); }
  };

  window.CityNet = { join, leave, find, stop, take: () => inbox.shift(), send: (d, i) => { if (game) game.send(d, i); }, state: () => game && game.state(), prefix: () => prefixNow, aim: n => { aim = n; } };
  addEventListener('pagehide', () => { leave(); stop(); });
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
})();
