/* ================= LOOP ================= */
resize();addEventListener('resize',resize);buildMenu();
let last=performance.now();
function frame(now){requestAnimationFrame(frame);let dt=(now-last)/1000;last=now;if(STATE==='play'&&!paused&&!document.hidden)perfTick(dt);if(!(dt>0))dt=0.016;if(dt>0.05)dt=0.05;tick(dt);}
function tick(dt){NOW+=dt;SKF++;if(uiUsed&&STATE!=='play')uiClear();
 updateLights(dt);
 try{
  if(STATE==='boot')renderBoot(dt);
  else if(STATE==='menu')renderMenu(dt);
  else if(STATE==='intro')renderIntro(dt);
  else if(STATE==='play'){if(!paused||NET.live)updatePlay(dt);if(STATE==='play'){updateCamBtn();updateSkipBtn();renderPlay(paused&&!NET.live?0:dt);}}
  else if(STATE==='jumpscare'){if(NET.live&&NET.host)netHostBehind(dt);if(STATE==='jumpscare')renderJump(dt);}
  else if(STATE==='dead')renderDead(dt);
  else if(STATE==='win')renderWin(dt);
 }catch(err){console.error(err);}
 try{netTick(dt);}catch(err){console.error(err);}}
requestAnimationFrame(frame);
