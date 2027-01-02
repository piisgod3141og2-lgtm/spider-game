// 여럿이 함께 하기: 서버 없이 브라우저끼리 바로 잇는다 (PeerJS / WebRTC).
// 방에는 정해진 수의 자리가 있고, 들어오는 사람은 빈 자리를 하나 잡은 뒤 나머지 자리의 사람 모두와 이어진다.
(function () {
  const ROOT = 'chubby-city-v2-', WAIT = 9000, JOIN = 1, LEAVE = 2, SEATED = 3, FULL = 4, MATCHED = 5;

  /// o: prefix 방 이름, seats 자리 수, rooms 방 수(차면 다음 방), first 처음 앉아 볼 자리, only 그 자리만
  function mesh(o, on) {
    let peer = null, room = 1, seat = o.first || 0, seated = false, closed = false, retry = 1000, nextId = 1;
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
    const call = s => add(peer.connect(name(room, s), { serialization: 'raw', reliable: false }), true);
    const sweeper = setInterval(() => { // 처음에 못 이은 앞자리 사람을 다시 불러 본다
      if (!seated || !peer || peer.disconnected) return; const now = Date.now(); for (const [id, l] of links) if (!l.open && now - l.since > WAIT) drop(id, l);
      for (let s = 0; s < seat; s++) if (!links.has(name(room, s))) call(s);
    }, o.seats > 4 ? 30000 : 5000);
    function sit() {
      if (closed) return; const p = peer = new Peer(name(room, seat), { debug: 0 }); let over = false;
      const again = ms => { if (over || closed) return; over = true; seated = false; for (const [id, l] of [...links]) drop(id, l); try { p.destroy(); } catch (e) { } setTimeout(sit, ms); };
      p.on('open', () => { retry = 1000; if (seated || closed) return; seated = true; on.seated(seat); for (let s = 0; s < o.seats; s++) if (s !== seat) { if (s < 12) call(s); else setTimeout(() => { if (!over && !closed && seated && !links.has(name(room, s))) call(s); }, (s - 11) * 60); } }); // 자리가 많으면 나누어 부른다
      p.on('connection', c => add(c, false));
      p.on('disconnected', () => { if (!over && !closed && seated) setTimeout(() => { if (!closed && !p.destroyed && p.disconnected) p.reconnect(); }, 2000); });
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
  let game = null, inbox = [];
  function post(what, idx, data) {
    const n = data ? data.length : 0, m = new Uint8Array(5 + n); new DataView(m.buffer).setInt32(0, idx, true); m[4] = what; if (n) m.set(data, 5);
    if (inbox.length > 600) inbox = inbox.filter(x => x[4] !== 0); inbox.push(m); // 탭이 가려져 못 읽는 동안 쌓인 것은 버린다
  }
  function leave() { if (game) game.close(); game = null; inbox = inbox.filter(m => m[4] === MATCHED); }
  function join(prefix, seats, rooms, first, only) {
    leave(); if (!window.Peer) return; const live = f => (...a) => { if (game === me) f(...a); };
    const me = game = mesh({ prefix, seats, rooms, first, only: !!only }, { join: live(l => post(JOIN, l.idx, [l.seat])), leave: live(l => post(LEAVE, l.idx)), data: live((l, d) => post(0, l.idx, d)), seated: live(s => post(SEATED, 0, [s])), full: live(() => post(FULL, 0)) });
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
      data(l, d) { if (hall !== h) return; let m; try { m = JSON.parse(read.decode(d)); } catch (e) { return; } if (typeof m.code === 'string' && /^\w{6,20}$/.test(m.code) && (m.team === 0 || m.team === 1)) done(m.team, m.code); else if (m.n === 1 || m.n === 2) info.set(l.idx, { n: m.n, t: +m.t || 0, at: Date.now(), seat: l.seat, idx: l.idx }); }
    }); };
    const say = (o, idx) => hall.send(text.encode(JSON.stringify(o)), idx);
    enter(); timer = setInterval(() => {
      if (mine < 0) return; const now = Date.now(), others = [...info.values()].filter(g => now - g.at < 3500);
      if (!others.length && now - sat > 15000 && hall.state().room > 1) { hall.close(); enter(); return; } // 뒷방에 혼자 남았으면 앞방으로
      say({ n, t: began }, -1); if (others.some(g => g.seat < mine)) return;
      let list = [{ n, t: began, idx: 0 }, ...others].sort((a, b) => a.t - b.t || a.idx - b.idx), got;
      while ((got = pair(list, size))) {
        const code = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join(''); let me = -1;
        got.forEach((gs, team) => gs.forEach(g => { if (g.idx) { say({ code, team }, g.idx); info.delete(g.idx); } else me = team; }));
        if (me >= 0) { clearInterval(timer); setTimeout(() => done(me, code), 400); return; } list = list.filter(g => !got.flat().includes(g)); // 보낼 틈을 주고 나간다
      }
    }, 700);
  }

  window.CityNet = { join, leave, find, stop, take: () => inbox.shift(), send: (d, i) => { if (game) game.send(d, i); }, state: () => game && game.state() };
  addEventListener('pagehide', () => { leave(); stop(); });
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
})();
