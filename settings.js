// 설정(소리, 밝기, 마우스 감도, 말)과 페이지 글씨 번역. net.js 와 social.js 보다 먼저 읽는다.
// 게임 안 글씨는 Lang.cs 에 따로 있다. 고른 값은 이 브라우저에만 남는다
(function () {
  const TONGUES = ['한국어', '中文', 'English', '日本語'], CODES = ['ko', 'zh-CN', 'en', 'ja'], KEY = 'chubby.set';
  // 한국어 문장: [중국어, 영어, 일본어]. {0} 자리에 이름이나 수가 들어간다
  const WORDS = {
    '설정': ['设置', 'Settings', '設定'], '소리 크기': ['音量', 'Volume', '音量'], '화면 밝기': ['画面亮度', 'Brightness', '画面の明るさ'], '마우스 감도': ['鼠标灵敏度', 'Mouse speed', 'マウス感度'], '언어': ['语言', 'Language', '言語'], '언어를 선택하세요': ['请选择语言', 'Choose your language', '言語を選んでください'], '처음 값으로': ['恢复默认', 'Reset', '初期設定に戻す'],
    '친구': ['好友', 'Friends', '友だち'], '친구 {0}': ['好友 {0}', 'Friends {0}', '友だち {0}'], '친구 {0} · 새 소식 {1}': ['好友 {0} · 新消息 {1}', 'Friends {0} · {1} new', '友だち {0} · 新着 {1}'], '친구 {0}/{1}': ['好友 {0}/{1}', 'Friends {0}/{1}', '友だち {0}/{1}'],
    '이미 있는 아이디예요': ['该账号已存在', 'That ID is already taken', 'そのIDはすでに使われています'], '아이디나 비밀번호가 달라요': ['账号或密码错误', 'Wrong ID or password', 'IDかパスワードが違います'], '비밀번호가 너무 쉬워요': ['密码过于简单', 'That password is too easy', 'パスワードが簡単すぎます'], '너무 많이 시도했어요. 조금 있다 해 주세요': ['尝试次数过多，请稍后再试', 'Too many tries. Please wait a moment', '試行回数が多すぎます。しばらくしてからお試しください'], '인터넷 연결을 확인해 주세요': ['请检查网络连接', 'Please check your internet connection', 'インターネット接続を確認してください'],
    '아이디 (영어, 숫자)': ['账号（英文、数字）', 'ID (letters, numbers)', 'ID（英字・数字）'], '비밀번호': ['密码', 'Password', 'パスワード'], '비밀번호 한 번 더': ['再次输入密码', 'Password again', 'パスワードをもう一度'], '회원가입': ['注册', 'Sign Up', '新規登録'], '로그인': ['登录', 'Log In', 'ログイン'], '이미 아이디가 있어요': ['我已有账号', 'I already have an ID', 'すでにIDを持っています'], '처음이에요 (회원가입)': ['我是新玩家（注册）', "I'm new (Sign Up)", 'はじめての方（新規登録）'],
    '다른 곳에서 쓰는 비밀번호는 쓰지 마세요. 비밀번호를 잊으면 다시 찾을 수 없어요.': ['请勿使用其他网站的密码。忘记密码后无法找回。', "Don't reuse a password from another site. Lost passwords can't be recovered.", '他のサイトと同じパスワードは使わないでください。忘れると再発行できません。'], '로그인하면 게임을 할 수 있어요.': ['登录后即可开始游戏。', 'Log in to play.', 'ログインすると遊べます。'],
    '아이디는 영어, 숫자로 4~16자예요': ['账号须为4~16位英文或数字', 'IDs are 4-16 letters or numbers', 'IDは英字・数字で4~16文字です'], '비밀번호는 8자 이상이에요': ['密码至少8位', 'Passwords need 8 or more characters', 'パスワードは8文字以上です'], '비밀번호가 서로 달라요': ['两次输入的密码不一致', "The passwords don't match", 'パスワードが一致しません'], '안 됐어요. 다시 해 주세요 ({0})': ['操作失败，请重试（{0}）', 'That did not work. Please try again ({0})', '失敗しました。もう一度お試しください（{0}）'], '안 됐어요. 다시 해 주세요': ['操作失败，请重试', 'That did not work. Please try again', '失敗しました。もう一度お試しください'], '알 수 없음': ['未知', 'Unknown', '不明'],
    '닉네임 (한글도 돼요)': ['昵称（英文、数字、韩文）', 'Nickname (letters, numbers, Korean)', 'ニックネーム（英字・数字・ハングル）'], '정하기': ['确定', 'OK', '決定'], '친구가 이 이름으로 나를 찾아요. 나중에 바꿀 수 없어요. 진짜 이름은 쓰지 않는 게 좋아요.': ['好友会用这个名字找到你。之后无法更改，建议不要使用真实姓名。', "Friends find you by this name. It can't be changed later, and it's best not to use your real name.", '友だちはこの名前であなたを探します。後から変更できません。本名は使わないほうが安全です。'], '로그아웃': ['退出登录', 'Log Out', 'ログアウト'], '한글, 영어, 숫자로 2~10자예요': ['须为2~10位英文、数字或韩文', 'Use 2-10 letters, numbers or Korean characters', '英字・数字・ハングルで2~10文字です'], '이미 있는 닉네임이에요': ['该昵称已存在', 'That nickname is already taken', 'そのニックネームはすでに使われています'], '안 됐어요. 다른 닉네임으로 해 보세요': ['操作失败，请换一个昵称', 'That did not work. Try another nickname', '失敗しました。別のニックネームをお試しください'], '닉네임 정하기': ['设置昵称', 'Choose a Nickname', 'ニックネームを決める'],
    '들어가는 중': ['正在登录', 'Logging in', 'ログイン中'], '연결 안 됨': ['未连接', 'Not connected', '接続できません'], '서버에 이어지지 않았어요.': ['无法连接服务器。', 'Could not reach the server.', 'サーバーに接続できませんでした。'], '다시 하기': ['重试', 'Try Again', 'もう一度'],
    '{0}님이 친구 신청을 보냈어요': ['{0} 向你发送了好友申请', '{0} sent you a friend request', '{0}さんから友だち申請が届きました'], '접속 안 함': ['离线', 'Offline', 'オフライン'], '시작 화면': ['主界面', 'At the title screen', 'タイトル画面'], '싱글 하는 중': ['单人游戏中', 'Playing solo', 'シングルプレイ中'], 'VS 하는 중': ['VS对战中', 'In a VS match', 'VS対戦中'], '파티에 있음': ['在队伍中', 'In a party', 'パーティー中'], '멀티 하는 중': ['多人游戏中', 'Playing multiplayer', 'マルチプレイ中'], '이미 같은 서버에 있어요': ['你们已在同一服务器', "You're already on the same server", 'すでに同じサーバーにいます'], '{0}님의 서버로 가는 중': ['正在前往 {0} 的服务器', "Joining {0}'s server", '{0}さんのサーバーへ移動中'],
    '닉네임으로 친구 추가': ['输入昵称添加好友', 'Add a friend by nickname', 'ニックネームで友だち追加'], '추가': ['添加', 'Add', '追加'], '친구 신청': ['好友申请', 'Friend requests', '友だち申請'], '수락': ['接受', 'Accept', '承認'], '거절': ['拒绝', 'Decline', '拒否'], '차단': ['屏蔽', 'Block', 'ブロック'], '아직 친구가 없어요. 닉네임으로 추가해 보세요.': ['还没有好友，用昵称添加吧。', 'No friends yet. Add one by nickname.', 'まだ友だちがいません。ニックネームで追加しましょう。'], '참가하기': ['加入', 'Join', '参加'],
    '그런 닉네임은 없어요': ['没有这个昵称', 'No one has that nickname', 'そのニックネームは見つかりません'], '내 닉네임이에요': ['这是你自己的昵称', "That's your own nickname", '自分のニックネームです'], '이미 친구예요': ['你们已经是好友', "You're already friends", 'すでに友だちです'], '{0}님에게 친구 신청을 보냈어요': ['已向 {0} 发送好友申请', 'Friend request sent to {0}', '{0}さんに友だち申請を送りました'], '메시지': ['消息', 'Message', 'メッセージ'], '친구 끊기': ['删除好友', 'Unfriend', '友だちを解除'], '정말 끊을까요?': ['确定要删除吗？', 'Really unfriend?', '本当に解除しますか？'], '보내지 못했어요': ['发送失败', 'Could not send', '送信できませんでした'], '뒤로': ['返回', 'Back', '戻る'],
    '/ 를 누르면 채팅할 수 있어요': ['按 / 键聊天', 'Press / to chat', '/ キーでチャット'], 'Enter로 보내기': ['按 Enter 发送', 'Press Enter to send', 'Enterで送信'], '손님': ['游客', 'Guest', 'ゲスト'], '[친구] {0}': ['[好友] {0}', '[Friend] {0}', '[友だち] {0}'], '키보드와 마우스가 있는 컴퓨터에서 할 수 있어요.': ['请在带键盘和鼠标的电脑上游玩。', 'Please play on a computer with a keyboard and mouse.', 'キーボードとマウスのあるパソコンで遊べます。'], '게임을 열지 못했어요. 새로고침해 보세요. ({0})': ['无法打开游戏，请刷新页面。（{0}）', 'Could not open the game. Try refreshing. ({0})', 'ゲームを開けませんでした。再読み込みしてください。（{0}）']
  };
  const el = (tag, cls, text, kids) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (kids) e.append(...kids); return e; };
  const btn = (text, cls, act) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = act; return b; };
  const whole = (v, lo, hi, def) => Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : def;
  function guess() { for (const l of navigator.languages || [navigator.language || '']) { const i = ['ko', 'zh', 'en', 'ja'].indexOf(String(l).slice(0, 2).toLowerCase()); if (i >= 0) return i; } return 2; }

  // 고른 값. sens 는 감도 x10 이고, 0 이면 아직 안 정한 것이라 게임이 가진 값을 받는다
  let old = {}; try { old = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { }
  const now = { vol: whole(old.vol, 0, 100, 100), light: whole(old.light, 50, 150, 100), sens: whole(old.sens, 0, 40, 0), lang: whole(old.lang, 0, 3, guess()) }; let turn = 1, open = false; const heard = [];
  const T = (k, ...a) => (now.lang && WORDS[k] ? WORDS[k][now.lang - 1] : k).replace(/\{(\d)\}/g, (m, i) => a[i] ?? m);
  function apply() { const c = document.getElementById('game'); if (c) c.style.filter = now.light === 100 ? '' : `brightness(${now.light / 100})`; document.documentElement.lang = CODES[now.lang]; }
  function save() { turn++; apply(); try { localStorage.setItem(KEY, JSON.stringify(now)); } catch (e) { } }
  function speak(i) { if (i === now.lang) return; now.lang = i; save(); draw(); for (const f of heard) f(); }
  /// 네 나라 말 고르기 단추
  const picker = () => el('div', 'tongues', null, TONGUES.map((n, i) => { const b = btn(n, i === now.lang ? 'main' : '', () => speak(i)); b.lang = CODES[i]; return b; }));

  const css = el('style'); css.textContent = `#sets,#sets *{box-sizing:border-box}#sets{position:fixed;z-index:20;left:50%;top:50%;transform:translate(-50%,-50%);width:min(94vw,30em);max-height:94vh;overflow-y:auto;display:none;flex-direction:column;gap:1em;padding:1em 1.4em 1.4em;background:rgba(8,10,16,.96);color:#fff;font-size:clamp(13px,min(2.8vh,2.1vw),32px);line-height:1.35;border:.25em solid #000;border-radius:1em;box-shadow:0 0 0 .18em #ffcd28,0 .5em 2em rgba(0,0,0,.6);user-select:none}#sets.on{display:flex}
#sets .top{display:flex;align-items:center;justify-content:center;font-size:1.5em;font-weight:800;color:#ffcd28;position:relative}#sets .top button{position:absolute;right:-.4em;background:none;font-size:.8em;color:#c3cadd}#sets label{display:grid;grid-template-columns:1fr auto;gap:.3em .8em;font-weight:700}#sets label output{color:#ffcd28}#sets input{grid-column:1/3;width:100%;height:1.6em;margin:0;accent-color:#ffcd28;cursor:pointer}#sets b{font-weight:700}
#sets button,.tongues button{font-family:inherit;font-weight:700;font-size:1em;line-height:1.2;border:0;border-radius:.5em;padding:.6em .5em;background:#2b3246;color:#fff;cursor:pointer}#sets button:hover,.tongues button:hover{filter:brightness(1.25)}.tongues{display:grid;grid-template-columns:repeat(4,1fr);gap:.4em}#sets .tongues{margin-top:.4em}.tongues button.main{background:#ffcd28!important;color:#000!important}
#setsTab{position:fixed;right:2vw;top:4vh;display:none;padding:.5em .9em;border:.16em solid #000;border-radius:.6em;background:#fff;color:#000;font-family:inherit;font-weight:800;font-size:clamp(15px,min(3.4vh,2.4vw),40px);line-height:1.2;box-shadow:0 .15em 0 #000;cursor:pointer}#setsTab:hover{filter:brightness(.92)}#setsTab.on{display:block}`; document.head.append(css);
  const box = el('div'), tab = btn('', '', () => show(true)); box.id = 'sets'; tab.id = 'setsTab';
  function slide(name, key, lo, hi, text) {
    const i = el('input'), o = el('output', '', text(now[key] || 10)); i.type = 'range'; i.min = lo; i.max = hi; i.value = now[key] || 10; i.dataset.key = key; i.oninput = () => { now[key] = +i.value; o.textContent = text(now[key]); save(); }; i.onpointerup = () => i.blur(); return el('label', '', null, [el('span', '', T(name)), o, i]);
  }
  function draw() {
    tab.textContent = '⚙ ' + T('설정'); const pct = v => v + '%';
    box.replaceChildren(el('div', 'top', null, [el('span', '', T('설정')), btn('✕', '', () => show(false))]), slide('소리 크기', 'vol', 0, 100, pct), slide('화면 밝기', 'light', 50, 150, pct), slide('마우스 감도', 'sens', 1, 40, v => (v / 10).toFixed(1)), el('div', '', null, [el('b', '', T('언어')), picker()]), btn(T('처음 값으로'), '', () => { now.vol = now.light = 100; now.sens = 10; save(); draw(); }));
  }
  function show(on) { open = on; if (on) draw(); else if (box.contains(document.activeElement)) document.activeElement.blur(); see(); for (const f of heard) f(true); }
  /// 커서가 풀려 있을 때(시작 화면, 멈춤)만 보인다
  function see() { const free = !!window.game && !document.pointerLockElement && !(window.CityTalk && window.CityTalk.busy()); if (open && !free) { open = false; if (box.contains(document.activeElement)) document.activeElement.blur(); } box.className = open ? 'on' : ''; tab.className = free && !open ? 'on' : ''; }
  for (const e of ['keydown', 'keyup', 'keypress']) addEventListener(e, v => { if (!open) return; v.stopImmediatePropagation(); if (e === 'keydown' && v.key === 'Escape') { v.preventDefault(); show(false); } }, true); // 설정을 만지는 동안 게임은 자판을 못 듣는다
  function start() { document.body.append(box, tab); draw(); apply(); see(); setInterval(see, 500); document.addEventListener('pointerlockchange', see); }
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);

  /// on(f) 는 말이 바뀌거나 설정 창이 열리고 닫힐 때 부른다. 창 때문이면 f(true)
  window.CitySets = { T, picker, on: f => heard.push(f), open: () => open, get: i => [now.vol, now.light, now.sens, now.lang, turn][i] || 0, sens(v) { v = whole(v, 1, 40, 10); if (v === now.sens) return; now.sens = v; save(); if (open) draw(); } };
})();
