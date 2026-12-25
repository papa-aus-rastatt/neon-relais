'use strict';

// Mouse, keyboard and the main loop.

function adjustCamera(yaw = 0, pitch = 0, zoom = 0) {
  camera.yaw = angleDelta(0, camera.yaw + yaw);
  camera.pitch = clamp(camera.pitch + pitch, .36, 1.51);
  camera.zoom = clamp(camera.zoom + zoom, 6, 31);
}

function turnView(side) {
  if (steersByEye()) look.yaw -= side*.35;
  else adjustCamera(side*.22);
}

let drag = null;
let hoverPoint = null;
let aimWithPointer = false;

world.addEventListener('pointerdown', event => {
  if (state !== 'play' || event.button !== 0 || drag) return;
  if (steersByEye() && event.pointerType!=='touch') {
    // The first click only catches the mouse, every further one fires.
    if (look.locked || !world.requestPointerLock || look.refused) keys.add('Space');
    else catchMouse();
    return;
  }
  hoverPoint = null;
  drag = {id:event.pointerId, x:event.clientX, y:event.clientY};
  world.setPointerCapture(event.pointerId);
});
world.addEventListener('pointermove', event => {
  if (look.locked) {
    if (state==='play') moveLook(event.movementX,event.movementY);
    return;
  }
  if (!drag) {
    if (event.pointerType!=='touch' && state==='play') {
      hoverPoint = {x:event.offsetX,y:event.offsetY};
      aimWithPointer = true;
    }
    return;
  }
  if (drag.id !== event.pointerId) return;
  if (steersByEye()) {
    moveLook((event.clientX-drag.x)*1.6,(event.clientY-drag.y)*1.6);
    drag.x = event.clientX;
    drag.y = event.clientY;
    return;
  }
  adjustCamera((event.clientX - drag.x) * .007, (event.clientY - drag.y) * .006);
  drag.x = event.clientX;
  drag.y = event.clientY;
});
world.addEventListener('pointerleave', () => { hoverPoint = null; });
for (const type of ['pointerup','pointercancel','lostpointercapture']) {
  world.addEventListener(type, event => {
    if (steersByEye()) keys.delete('Space');
    if (drag?.id === event.pointerId) drag = null;
  });
}
world.addEventListener('wheel', event => {
  if (state !== 'play') return;
  event.preventDefault();
  adjustCamera(0,0,Math.sign(event.deltaY)*1.3);
}, {passive:false});

const movement = new Set(['KeyW','KeyA','KeyS','KeyD','Space']);
window.addEventListener('keydown', event => {
  const action = actionOf(event);
  if (event.code==='Escape' && (state==='play' || state==='pause')) {
    event.preventDefault();
    if (!event.repeat) {
      if (state==='pause') resume();
      else pause();
    }
    return;
  }
  if (state === 'ship-selection' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const step = {KeyW:-1,ArrowUp:-1,KeyS:1,ArrowDown:1}[action];
    if (step) {
      event.preventDefault();
      shipPicker.step(step);
    } else if (['Enter','NumpadEnter'].includes(event.code) && shipPicker.ownsEnter()) {
      event.preventDefault();
      if (!event.repeat) shipPicker.board();
    }
    return;
  }
  if (state === 'lift' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const step = {KeyW:-1,ArrowUp:-1,KeyS:1,ArrowDown:1}[action];
    if (step) {
      event.preventDefault();
      liftPicker.step(step);
    } else if (['Enter','NumpadEnter','KeyE','Space'].includes(action) && !document.activeElement.matches('.lift-close')) {
      event.preventDefault();
      if (!event.repeat) liftPicker.go();
    }
    return;
  }
  if (state==='title-multi' && !document.activeElement.matches('input') && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const step = {KeyW:-1,ArrowUp:-1,KeyS:1,ArrowDown:1}[action];
    if (step) {
      event.preventDefault();
      stepRound(step);
    } else if (['Enter','NumpadEnter'].includes(event.code) && !document.activeElement.matches('button')) {
      event.preventDefault();
      if (!event.repeat) askToJoin();
    }
    return;
  }
  if ((state === 'pause' || state.startsWith('title')) && !document.activeElement.matches('select,input')) {
    const step = {KeyW:-1,ArrowUp:-1,KeyS:1,ArrowDown:1}[action];
    if (step) {
      const buttons = [...modal.querySelectorAll('button')];
      event.preventDefault();
      buttons[clamp(buttons.indexOf(document.activeElement)+step,0,buttons.length-1)].focus();
    }
    return;
  }
  if (state === 'console' && libraryStep && ['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(action)) {
    if (!event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      libraryStep(['ArrowLeft','KeyA'].includes(action) ? -1 : 1);
    }
    return;
  }
  if (state === 'duel') {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const time = duelTime(duel);
    const key = action;
    if (time < 0) {
      if (['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(key)) {
        event.preventDefault();
        chooseSide(duel,key==='ArrowLeft'||key==='KeyA' ? 'left' : 'right');
      } else if (key==='Space') {
        event.preventDefault();
        if (!event.repeat) skipDuelOrientation(duel);
      }
    } else if (time < FIRING_TIME) {
      if (['ArrowUp','ArrowDown','KeyW','KeyS'].includes(key)) {
        event.preventDefault();
        moveContactSelection(duel,key==='ArrowUp'||key==='KeyW' ? -1 : 1);
      } else if (key === 'Space') {
        event.preventDefault();
        if (!event.repeat) fireContact(duel, duel.playerSide, duel.selectedRow, time);
      }
    }
    return;
  }
  if (state === 'duel-result') {
    if (event.repeat || ['Shift','Control','Alt','Meta','Tab','CapsLock'].includes(event.key)) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    duel.actionButton.click();
    return;
  }
  if (state !== 'play') return;
  if (movement.has(action)) {
    event.preventDefault();
    keys.add(action);
  } else if (!event.repeat) {
    if (action === 'KeyE') {
      event.preventDefault();
      triggerEvent();
    }
    if (action === 'KeyQ') turnView(-1);
    if (action === 'KeyR') turnView(1);
    if (/^(Digit|Numpad)[1-5]$/.test(action)) {
      setView(Number(action.at(-1)));
      notice(t('Ansicht')+' '+viewMode+' · '+t(viewNames[viewMode]));
    }
    if (action === 'KeyF') showFrameMeter(!frameMeter.on);
  }
});
window.addEventListener('keyup', event => keys.delete(actionOf(event)));
window.addEventListener('blur', () => keys.clear());
modal.addEventListener('cancel', event => {
  event.preventDefault();
  if (capturedAction) return;
  if (state==='title-room' && naming!==null) {
    naming = null;
    redrawRoom();
  } else if (['pause','lift','console','name'].includes(state)) resume();
  else if (state==='ship-selection') leaveShipPicker();
  else if (state==='title-host') showTitlePage('multi');
  else if (state==='title-room') leaveRound();
  else if (state.startsWith('title-')) showTitlePage();
});
document.querySelectorAll('[data-key]').forEach(button => {
  button.addEventListener('pointerdown', event => {
    if (state !== 'play') return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    if (event.pointerType==='touch' && !steersByEye()) aimWithPointer = false;
    keys.add(button.dataset.key);
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    button.addEventListener(type, () => keys.delete(button.dataset.key));
  }
});
const fullscreenButton = $('#fullscreen');
fullscreenButton.hidden = !document.fullscreenEnabled;
fullscreenButton.onclick = () => {
  const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  change.catch(()=>{ fullscreenButton.hidden = true; });
  fullscreenButton.blur();
};
$('#pause').onclick = () => { if (state === 'play') pause(); };
$('[data-action="event"]').onclick = () => { if (state === 'play') triggerEvent(); };

function boot() {
  applyLanguage();
  resetRun();
  let render;
  try {
    render = makeRenderer();
  } catch (error) {
    show('error', t('3D-Ansicht nicht verfügbar'));
    paragraph(t(error.message));
    return;
  }
  showFrameMeter(frameMeter.on);
  setView(viewMode);
  showTitlePage();
  let previous = performance.now();
  function frame(now) {
    const dt = clamp((now - previous) / 1000, 0, .04);
    previous = now;
    const begun = performance.now();
    tickLook(dt);
    if (arena) tickArena(now);
    else if (state === 'play') tickShip(dt);
    if (state === 'beam') tickBeam(dt);
    if (state === 'duel') tickDuel(now);
    if (state === 'duel-result') {
      drawCircuit(duel,duel.result.fields,duelTime(duel,now));
      animateDuelists(duel,now);
    }
    if (state === 'duel-loss-blast') tickDuelLoss(dt);
    if (state === 'battle-end-blast') tickBattleEnd(dt);
    if (state.startsWith('title') && state!=='title-multi') renderTitleParade(now);
    else render();
    measureFrame(now,performance.now()-begun);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
