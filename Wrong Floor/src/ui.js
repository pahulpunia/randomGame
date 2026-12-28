/* Wrong Floor: the page around the 3D view. Screens (title, pause, settings, caught, the ending), the HUD (floor and
   objective, phone battery, what you can use, stamina, messages), floor titles, notes, and the phone buttons.
   Buttons call into Game (main.js). */
'use strict';
const UI = (() => {
  const $ = id => document.getElementById(id);
  if (IS_TOUCH) document.body.classList.add('touch');
  const SCREENS = ['menu', 'pause', 'settings', 'controls', 'dead', 'ending', 'journal', 'friends', 'room'];
  let current = 'menu', settingsBack = 'menu';
  function show(name) {
    current = name;
    for (const s of SCREENS) $(s).classList.toggle('show', s === name);
    const first = name && $(name).querySelector('.btn');
    if (first && !IS_TOUCH) setTimeout(() => first.focus({ preventScroll: true }), 30);
  }
  function buttons(el, list) {
    el.innerHTML = '';
    for (const b of list) {
      const e = document.createElement('button'); e.className = 'btn'; e.type = 'button';
      e.innerHTML = `<span class="dot"></span><span>${b.label}</span>${b.note ? `<small>${b.note}</small>` : ''}`;
      e.addEventListener('click', ev => { ev.stopPropagation(); Sound.init(); b.go(); });
      el.append(e);
    }
  }
  // ---- title ----
  function menu() {
    clearMessages();
    const list = [];
    if (SAVE.started && SAVE.floor > 0) list.push({ label: 'Carry on', note: FLOORS[SAVE.floor].label, go: () => Game.newRun(SAVE.floor, true) });
    list.push({ label: SAVE.started && SAVE.floor > 0 ? 'Start again' : 'Go in', note: SAVE.started && SAVE.floor > 0 ? 'FLOOR 0' : '', go: () => Game.newRun(0, false, true) });
    if (typeof NetRoom !== 'undefined') list.push({ label: 'Play together', note: 'UP TO 4', go: () => friends() });
    if (SAVE.notes.length) list.push({ label: 'Notes', note: `${SAVE.notes.length}/${NOTES.length}`, go: () => journal() });
    list.push({ label: 'Settings', go: () => settings('menu') });
    list.push({ label: 'Controls', go: () => controls('menu') });
    buttons($('menuButtons'), list);
    $('keysHelp').textContent = (IS_TOUCH ? 'Left thumb walks (push to the edge to run). Right thumb looks. Buttons: use, phone light, crouch, chalk, and hold the arrows to peek.' : 'Mouse looks. WASD walks, Shift runs, C crouches. Hold Q / E to peek round a corner. F: phone light. E: use. G: chalk. Esc: pause.')
      + (SAVE.escapes ? `   Got out ${SAVE.escapes} time${SAVE.escapes > 1 ? 's' : ''}, best ${fmtTime(SAVE.best)}.` : '');
    show('menu'); hud(false); touch(false);
  }
  // the title's letters flicker like a failing sign
  const led = $('titleLed');
  led.innerHTML = [...led.textContent].map(c => `<span>${c === ' ' ? '&nbsp;' : c}</span>`).join('');
  setInterval(() => { if (current !== 'menu') return; const s = led.children; for (const c of s) c.classList.remove('flick'); if (Math.random() < (SETTINGS.reduceFlash ? 0.15 : 0.5)) s[Math.floor(Math.random() * s.length)].classList.add('flick'); }, 180);

  // ---- pause and settings ----
  // together: the world doesn't stop while this is open
  function pause(together) {
    buttons($('pauseButtons'), together ? [
      { label: 'Back to it', go: () => Game.resume() },
      { label: 'Settings', go: () => settings('pause') },
      { label: 'Controls', go: () => controls('pause', true) },
      { label: 'Leave the room', go: () => Game.toMenu() },
    ] : [
      { label: 'Back to it', go: () => Game.resume() },
      { label: 'Settings', go: () => settings('pause') },
      { label: 'Controls', go: () => controls('pause') },
      { label: 'Start this floor again', go: () => Game.restartFloor() },
      { label: 'Main menu', go: () => Game.toMenu() },
    ]);
    $('pause').querySelector('.led').textContent = together ? 'STILL GOING' : 'PAUSED';
    show('pause');
  }
  // every control, for a computer or a phone (back: the screen to go back to)
  function controls(back, together) {
    const rows = IS_TOUCH ? [
      ['Walk', 'left thumb, anywhere on the left'], ['Run', 'push the stick right to the edge'], ['Look', 'right thumb'],
      ['Peek round a corner', 'hold ◀ or ▶ (above the hand)'], ['Use, pick up', 'the hand'], ['Phone light', 'the phone'], ['Crouch', 'the arrow down'],
      ['Chalk an arrow', 'the pencil'], ['Pause', 'top right'], ['Skip a scene', 'Skip'], ['Watch someone else', 'tap (together, once you\'re out)'],
    ] : [
      ['Look', 'mouse (click the view if it lets go)'], ['Walk', 'W A S D or the arrows'], ['Run', 'Shift'], ['Crouch', 'C'],
      ['Peek round a corner', 'hold Q (left) or E (right)'], ['Use, pick up', 'E, Space or Enter'], ['Phone light', 'F'], ['Chalk an arrow', 'G'],
      ['Pause', 'Esc or P'], ['Skip a scene', 'Space, Enter or Esc'], ['Watch someone else', 'click or E (together, once you\'re out)'],
    ];
    const t = $('ctlList'); t.textContent = '';
    for (const [what, how] of rows) { const tr = document.createElement('tr'); for (const v of [what, how]) { const td = document.createElement('td'); td.textContent = v; tr.append(td); } t.append(tr); }
    buttons($('ctlButtons'), [{ label: 'Back', go: () => (back === 'pause' ? pause(together) : menu()) }]);
    show('controls');
  }
  function settings(back) {
    settingsBack = back;
    const sens = $('sSens'), vol = $('sVol');
    sens.value = SETTINGS.sens; vol.value = SETTINGS.volume; $('oSens').textContent = (+SETTINGS.sens).toFixed(2); $('oVol').textContent = Math.round(SETTINGS.volume * 100) + '%';
    $('sFlash').checked = SETTINGS.reduceFlash; $('sInvert').checked = SETTINGS.invertY;
    const q = $('sQual'); q.innerHTML = '';
    QUALITY.forEach((Q, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = Q.name; b.className = SETTINGS.quality === i ? 'on' : ''; b.onclick = () => { SETTINGS.quality = i; SETTINGS.qualityChosen = true; saveSettings(); shareSetting('quality', i); Gfx.resize(); settings(settingsBack); }; q.append(b); });
    const dq = $('sDiff'); dq.innerHTML = '';
    DIFFICULTY.forEach((D, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = D.name; b.className = SETTINGS.difficulty === i ? 'on' : ''; b.onclick = () => { SETTINGS.difficulty = i; saveSettings(); settings(settingsBack); }; dq.append(b); });
    $('diffNote').textContent = (DIFFICULTY[SETTINGS.difficulty] || DIFFICULTY[1]).note + (settingsBack === 'pause' ? ' (From the next floor.)' : '');
    show('settings');
  }
  // (each also goes to the site's shared settings, for every game: shareSetting in core.js)
  $('sSens').addEventListener('input', e => { SETTINGS.sens = +e.target.value; $('oSens').textContent = SETTINGS.sens.toFixed(2); saveSettings(); shareSetting('sens', SETTINGS.sens); });
  $('sVol').addEventListener('input', e => { SETTINGS.volume = +e.target.value; SETTINGS.muted = false; $('oVol').textContent = Math.round(SETTINGS.volume * 100) + '%'; Sound.setVolume(SETTINGS.volume); saveSettings(); shareSetting('volume', SETTINGS.volume); shareSetting('muted', false); });
  $('sFlash').addEventListener('change', e => { SETTINGS.reduceFlash = e.target.checked; saveSettings(); shareSetting('reduceFlash', SETTINGS.reduceFlash); });
  $('sInvert').addEventListener('change', e => { SETTINGS.invertY = e.target.checked; saveSettings(); shareSetting('invertY', SETTINGS.invertY); });
  $('setBack').addEventListener('click', () => (settingsBack === 'pause' ? pause(typeof Net !== 'undefined' && Net.on) : menu()));

  // ---- playing together: making or joining a room, and its lobby ----
  function friends(code) {
    clearMessages();
    $('myName').value = SETTINGS.name || ''; if (code) $('roomCode').value = code;
    const keep = () => { SETTINGS.name = $('myName').value.trim().slice(0, 14); saveSettings(); shareSetting('name', SETTINGS.name); };
    const say = t => { $('friendsNote').textContent = t; };
    say(code ? 'A friend\'s room. Put in your name, then Join.' : 'Up to four of you. One makes a room; the others type its code, or open the link they send.');
    const make = { label: 'Make a room', go: () => { keep(); if (!Net.create()) return say('This page can\'t go online here.'); room(Net.lobbyInfo()); } };
    const join = { label: 'Join', go: () => { keep(); const c = $('roomCode').value.replace(/[^a-z0-9]/gi, ''); if (c.length < 4) { say('Type the room code your friend sent you.'); $('roomCode').focus(); return; } Net.join(c); room(Net.lobbyInfo()); } };
    buttons($('friendsButtons'), [...(code ? [join, make] : [make, join]), { label: 'Back', go: () => menu() }]);   // (from a friend's link: Join first)
    show('friends');
    if (!IS_TOUCH) setTimeout(() => ($('myName').value ? $('roomCode') : $('myName')).focus(), 40);
  }
  const friendsBtn = re => [...$('friendsButtons').children].find(b => re.test(b.textContent));
  $('roomCode').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); friendsBtn(/Join/).click(); } });
  $('myName').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); friendsBtn($('roomCode').value ? /Join/ : /Make a room/).click(); } });
  let picker = null;
  function room(info) {
    if (current !== 'room' && current !== 'friends' && current !== 'menu') return;
    $('roomLed').textContent = 'ROOM ' + info.code;
    $('roomStatus').textContent = !info.connected ? 'Connecting...' : info.full ? 'This room is full: four can play at once. You\'ll get in if someone leaves.'
      : info.phase === 'lobby' ? (info.host ? 'Send your friends the code, or the link. Start when you\'re all here.' : 'You\'re in. Waiting for the host to start.')
      : info.phase === 'play' ? 'They\'re already in there. You\'ll join them.' : info.phase === 'over' ? 'They\'re just getting out. You\'ll go in with them next time.' : 'Connecting...';
    const el = $('roomPeople'); el.innerHTML = '';
    for (const p of info.people) { const d = document.createElement('div'); d.textContent = p.name; if (p.host || p.me) { const s = document.createElement('small'); s.textContent = [p.host ? 'host' : '', p.me ? 'you' : ''].filter(Boolean).join(', '); d.append(s); } el.append(d); }
    if (!picker && typeof NetRoom !== 'undefined' && Net.room) { picker = NetRoom.picker(Net.room); const r = $('roomRoute'); r.textContent = 'Connection '; r.append(picker); }
    const list = [];
    if (info.host && info.phase === 'lobby') list.push({ label: 'Start', note: (DIFFICULTY[SETTINGS.difficulty] || DIFFICULTY[1]).name.toUpperCase(), go: () => { Sound.init(); Net.start(); } });
    list.push({ label: 'Copy the link', go: () => { const u = location.origin + (NetRoom.linkTo ? NetRoom.linkTo(info.code, Net.id) : location.pathname + '?room=' + info.code); try { navigator.clipboard.writeText(u); toast('Link copied.', 2); } catch (e) { prompt('The link to this room:', u); } } });
    list.push({ label: 'Leave', go: () => { Net.leave(); picker = null; $('roomRoute').textContent = ''; menu(); } });
    const sig = JSON.stringify(list.map(b => b.label + (b.note || '')));
    if ($('roomButtons').dataset.sig !== sig) { buttons($('roomButtons'), list); $('roomButtons').dataset.sig = sig; }
    if (current !== 'room') show('room');
  }
  function roomLinks() { if (picker && picker.refresh) picker.refresh(); }
  function crew(list) {
    const el = $('crew');
    if (!list) { el.classList.add('hide'); el.innerHTML = ''; return; }
    const sig = JSON.stringify(list); if (el.dataset.sig === sig) return; el.dataset.sig = sig;
    el.classList.remove('hide'); el.innerHTML = '';
    for (const p of list) { const d = document.createElement('div'); d.textContent = p.name + (p.me ? ' (you)' : ''); d.className = (p.down ? 'down ' : '') + (p.out ? 'out ' : '') + (p.me ? 'me' : ''); el.append(d); }
  }
  function watch(text) { const w = $('watch'); if (!text) { w.classList.remove('show'); return; } if (w.textContent !== text) w.textContent = text; w.classList.add('show'); }

  // ---- the notes you've found, to read again ----
  function journal() {
    const el = $('journalList'); el.innerHTML = '';
    NOTES.forEach((t, i) => {
      if (SAVE.notes.includes(i)) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t.split(' ').slice(0, 9).join(' ') + '...'; b.onclick = () => note(i); el.append(b); }
      else { const d = document.createElement('div'); d.className = 'lost'; d.textContent = 'Not found yet. ' + ['Floor 0', 'Floor 0', 'Floor 0', 'Floor -1', 'Floor -1', 'Floor -1', 'Floor -2', 'Floor -2', 'Floor -2'][i] + '.'; el.append(d); }
    });
    show('journal');
  }
  $('journalBack').addEventListener('click', () => menu());

  // ---- caught, and the ending ----
  function dead(st) {
    clearMessages();
    $('dead').querySelector('.led').textContent = st.together ? 'IT TOOK ALL OF YOU' : 'IT FOUND YOU';
    $('deadStats').innerHTML = st.together ? `${st.floor} &middot; <b>${fmtTime(st.floorTime)}</b> on this floor<br>The floor starts again in a moment.`
      : `${st.floor} &middot; <b>${fmtTime(st.floorTime)}</b> on this floor<br>Caught <b>${st.deaths}</b> time${st.deaths === 1 ? '' : 's'} so far`;
    buttons($('deadButtons'), st.together ? [{ label: 'Leave the room', go: () => Game.toMenu() }] : [{ label: 'Try again', note: st.floor, go: () => Game.restartFloor() }, { label: 'Main menu', go: () => Game.toMenu() }]);
    show('dead'); hud(false); touch(false);
  }
  // over the rain (the scene has already told it), or on black if there's no view
  function ending(st, overView) {
    clearMessages();
    if (st.together) return endingTogether(st, overView);
    const lines = overView ? ['<span class="big">You got out.</span>'] : ['The lift goes up for a long time.', 'Longer than three floors.', 'The doors open on a car park at night. Rain on the ramp. Cold air. A real sky.', 'Nothing hums.', '<span class="big">You got out.</span>'];
    $('ending').classList.toggle('over', !!overView);
    $('endLines').innerHTML = lines.map(l => `<div>${l}</div>`).join('');
    $('endStats').innerHTML = `Out in <b>${fmtTime(st.time)}</b> &middot; caught <b>${st.deaths}</b> time${st.deaths === 1 ? '' : 's'} &middot; notes <b>${st.notes}/${NOTES.length}</b>${st.best ? `<br>Best escape <b>${fmtTime(st.best)}</b>${st.record ? ' (new best)' : ''}` : ''}`;
    buttons($('endButtons'), [{ label: 'Go back down', go: () => Game.newRun(0, false) }, { label: 'Main menu', go: () => Game.toMenu() }]);
    $('endStats').classList.remove('show'); $('endButtons').classList.remove('show');
    show('ending'); hud(false); touch(false);
    const els = [...$('endLines').children];
    els.forEach((e, i) => setTimeout(() => e.classList.add('show'), 900 + i * 2100));
    setTimeout(() => { $('endStats').classList.add('show'); $('endButtons').classList.add('show'); }, 900 + els.length * 2100 + 600);
  }
  function endingTogether(st, overView) {
    $('ending').classList.toggle('over', !!overView);
    const lines = $('endLines'); lines.innerHTML = '<div class="big">You got out.</div>';
    const s = $('endStats'); s.textContent = '';
    const a = document.createElement('div'); a.textContent = st.together.join(', '); s.append(a);
    const b = document.createElement('div'); b.innerHTML = `<b>${fmtTime(st.time)}</b> from the fourth floor to the roof &middot; taken <b>${st.deaths}</b> time${st.deaths === 1 ? '' : 's'}`; s.append(b);
    buttons($('endButtons'), [
      { label: 'Go again', go: () => Net.again() },
      ...(Net.isHost ? [{ label: 'Back to the room', go: () => Net.toLobby() }] : []),
      { label: 'Leave', go: () => Game.toMenu() },
    ]);
    show('ending');
    for (const e of lines.children) setTimeout(() => e.classList.add('show'), 900);
    setTimeout(() => { $('endStats').classList.add('show'); $('endButtons').classList.add('show'); }, 2200);
  }
  function skipEnding() { for (const e of $('endLines').children) e.classList.add('show'); $('endStats').classList.add('show'); $('endButtons').classList.add('show'); }

  // ---- HUD ----
  const last = {};
  const set = (id, prop, v) => { if (last[id + prop] === v) return; last[id + prop] = v; const e = $(id); if (prop === 'html') e.innerHTML = v; else if (prop === 'text') e.textContent = v; else e.classList.toggle(prop, v); };
  function hud(on, s) {
    set('hud', 'hide', !on);
    if (!on || !s) return;
    set('floorTag', 'text', s.floor);
    set('objText', 'html', s.objective);
    set('batt', 'text', Math.ceil(s.battery * 100) + '%');
    set('phone', 'low', s.battery < 0.15);
    set('lightOn', 'on', s.flash);
    const sp = s.stamina < 0.985;
    set('stam', 'show', sp); set('stam', 'out', s.exhausted);
    const bar = $('stam').firstChild; if (bar && last.stamW !== Math.round(s.stamina * 100)) { last.stamW = Math.round(s.stamina * 100); bar.style.transform = `scaleX(${s.stamina})`; }
    set('prompt', 'html', s.prompt ? (IS_TOUCH ? s.prompt : `<kbd>E</kbd>${s.prompt}`) : (last.promptHtml || ''));
    if (s.prompt) last.promptHtml = $('prompt').innerHTML;
    set('prompt', 'show', !!s.prompt);
    set('cross', 'use', !!s.prompt);
    // turning a valve: how far it's open, round the crosshair
    set('ring', 'show', s.turn != null);
    if (s.turn != null && last.turnP !== Math.round(s.turn * 200)) { last.turnP = Math.round(s.turn * 200); $('ring').style.setProperty('--p', s.turn.toFixed(3)); }
    if (IS_TOUCH) { set('tbUse', 'on', !!s.prompt); set('tbLight', 'on', s.flash); set('tbCrouch', 'on', s.crouch); }
  }
  let toastT = 0;
  function toast(text, secs = 3) { const t = $('toast'); t.innerHTML = text; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), secs * 1000); }
  function clearMessages() { $('intro').classList.remove('show'); $('toast').classList.remove('show'); clearTimeout(toastT); clearTimeout(introT); }
  let introT = 0;
  function intro(def) {
    const e = $('intro'); e.querySelector('.lbl').textContent = def.label; e.querySelector('.nm').textContent = def.name;
    e.classList.add('show'); clearTimeout(introT); introT = setTimeout(() => e.classList.remove('show'), 3800);
  }
  function note(id) { $('noteText').textContent = NOTES[id]; $('note').querySelector('.close').textContent = IS_TOUCH ? 'Tap to put it down' : 'E to put it down'; $('note').classList.remove('hide'); }
  function closeNote() { $('note').classList.add('hide'); }
  $('note').addEventListener('click', () => Game.closeNote());
  $('note').addEventListener('touchstart', e => { e.preventDefault(); Game.closeNote(); }, { passive: false });
  function touch(on) { set('touch', 'hide', !(on && IS_TOUCH)); }
  // secs 0 snaps (and commits it, so a fade straight after starts from there)
  function fade(on, secs) { const f = $('fade'); f.style.transitionDuration = secs != null ? secs + 's' : ''; f.classList.toggle('show', on); if (secs === 0) void getComputedStyle(f).opacity; }
  // scene captions and the Skip button
  let capT = 0;
  function caption(text) {
    const c = $('caption'); clearTimeout(capT);
    if (!text) { c.classList.remove('show'); return; }
    if (c.classList.contains('show')) { c.classList.remove('show'); capT = setTimeout(() => { c.textContent = text; c.classList.add('show'); }, 380); }
    else { c.textContent = text; c.classList.add('show'); }
  }
  function skip(on) { $('skip').classList.toggle('hide', !on); }
  $('skip').addEventListener('click', e => { e.stopPropagation(); Game.skipScene(); });
  return { clearMessages, show, menu, pause, settings, controls, journal, friends, room, roomLinks, crew, watch, dead, ending, skipEnding, hud, toast, intro, note, closeNote, touch, fade, caption, skip, get current() { return current; } };
})();
