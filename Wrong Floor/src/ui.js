/* Wrong Floor: the page around the 3D view. Screens (title, pause, settings, caught, the ending), the HUD (floor and
   objective, phone battery, what you can use, stamina, messages), floor titles, notes, and the phone buttons.
   Buttons call into Game (main.js). */
'use strict';
const UI = (() => {
  const $ = id => document.getElementById(id);
  if (IS_TOUCH) document.body.classList.add('touch');
  const SCREENS = ['menu', 'pause', 'settings', 'dead', 'ending', 'journal'];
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
    if (SAVE.notes.length) list.push({ label: 'Notes', note: `${SAVE.notes.length}/${NOTES.length}`, go: () => journal() });
    list.push({ label: 'Settings', go: () => settings('menu') });
    buttons($('menuButtons'), list);
    $('keysHelp').textContent = (IS_TOUCH ? 'Left thumb walks (push to the edge to run). Right thumb looks. Buttons: use, phone light, crouch, chalk.' : 'Mouse looks. WASD walks, Shift runs, C crouches. F: phone light. E: use. G: chalk an arrow on the floor. Esc: pause.')
      + (SAVE.escapes ? `   Got out ${SAVE.escapes} time${SAVE.escapes > 1 ? 's' : ''}, best ${fmtTime(SAVE.best)}.` : '');
    show('menu'); hud(false); touch(false);
  }
  // the title's letters flicker like a failing sign
  const led = $('titleLed');
  led.innerHTML = [...led.textContent].map(c => `<span>${c === ' ' ? '&nbsp;' : c}</span>`).join('');
  setInterval(() => { if (current !== 'menu') return; const s = led.children; for (const c of s) c.classList.remove('flick'); if (Math.random() < (SETTINGS.reduceFlash ? 0.15 : 0.5)) s[Math.floor(Math.random() * s.length)].classList.add('flick'); }, 180);

  // ---- pause and settings ----
  function pause() {
    buttons($('pauseButtons'), [
      { label: 'Back to it', go: () => Game.resume() },
      { label: 'Settings', go: () => settings('pause') },
      { label: 'Start this floor again', go: () => Game.restartFloor() },
      { label: 'Main menu', go: () => Game.toMenu() },
    ]);
    show('pause');
  }
  function settings(back) {
    settingsBack = back;
    const sens = $('sSens'), vol = $('sVol');
    sens.value = SETTINGS.sens; vol.value = SETTINGS.volume; $('oSens').textContent = (+SETTINGS.sens).toFixed(2); $('oVol').textContent = Math.round(SETTINGS.volume * 100) + '%';
    $('sFlash').checked = SETTINGS.reduceFlash; $('sInvert').checked = SETTINGS.invertY;
    const q = $('sQual'); q.innerHTML = '';
    QUALITY.forEach((Q, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = Q.name; b.className = SETTINGS.quality === i ? 'on' : ''; b.onclick = () => { SETTINGS.quality = i; SETTINGS.qualityChosen = true; saveSettings(); Gfx.resize(); settings(settingsBack); }; q.append(b); });
    const dq = $('sDiff'); dq.innerHTML = '';
    DIFFICULTY.forEach((D, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = D.name; b.className = SETTINGS.difficulty === i ? 'on' : ''; b.onclick = () => { SETTINGS.difficulty = i; saveSettings(); settings(settingsBack); }; dq.append(b); });
    $('diffNote').textContent = (DIFFICULTY[SETTINGS.difficulty] || DIFFICULTY[1]).note + (settingsBack === 'pause' ? ' (From the next floor.)' : '');
    show('settings');
  }
  $('sSens').addEventListener('input', e => { SETTINGS.sens = +e.target.value; $('oSens').textContent = SETTINGS.sens.toFixed(2); saveSettings(); });
  $('sVol').addEventListener('input', e => { SETTINGS.volume = +e.target.value; $('oVol').textContent = Math.round(SETTINGS.volume * 100) + '%'; Sound.setVolume(SETTINGS.volume); saveSettings(); });
  $('sFlash').addEventListener('change', e => { SETTINGS.reduceFlash = e.target.checked; saveSettings(); });
  $('sInvert').addEventListener('change', e => { SETTINGS.invertY = e.target.checked; saveSettings(); });
  $('setBack').addEventListener('click', () => (settingsBack === 'pause' ? pause() : menu()));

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
    $('deadStats').innerHTML = `${st.floor} &middot; <b>${fmtTime(st.floorTime)}</b> on this floor<br>Caught <b>${st.deaths}</b> time${st.deaths === 1 ? '' : 's'} so far`;
    buttons($('deadButtons'), [{ label: 'Try again', note: st.floor, go: () => Game.restartFloor() }, { label: 'Main menu', go: () => Game.toMenu() }]);
    show('dead'); hud(false); touch(false);
  }
  // over the rain (the scene has already told it), or on black if there's no view
  function ending(st, overView) {
    clearMessages();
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
  return { clearMessages, show, menu, pause, settings, journal, dead, ending, skipEnding, hud, toast, intro, note, closeNote, touch, fade, caption, skip, get current() { return current; } };
})();
