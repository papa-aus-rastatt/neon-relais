'use strict';

// Each action keeps its default code as its name. Players can put any other key on it.
const keyActions = [
  ['KeyW','Vorwärts'], ['KeyA','Links'], ['KeyS','Rückwärts'], ['KeyD','Rechts'],
  ['KeyE','Interagieren und übernehmen'], ['Space','Waffe einsetzen'],
  ['KeyQ','Kamera nach links'], ['KeyR','Kamera nach rechts'],
  ['KeyF','Framemeter']
];
const controlsStorageKey = 'neon-relais-controls';
const reservedKeys = new Set(['Enter','NumpadEnter','Tab','CapsLock','ControlLeft','ControlRight','AltLeft','AltRight','MetaLeft','MetaRight','F5','F11','F12']);
const defaultBindings = () => Object.fromEntries(keyActions.map(([action])=>[action,{code:action,label:action.replace('Key','')}]));

let bindings = defaultBindings();
let capturedAction = null;
try {
  const saved = JSON.parse(localStorage.getItem(controlsStorageKey) ?? '{}');
  for (const [action] of keyActions) {
    if (typeof saved[action]?.code==='string' && typeof saved[action].label==='string') bindings[action] = saved[action];
  }
} catch {
  // Without storage the default keys apply.
}

// Translates the pressed key into its action. Keys without a binding, such as arrows and Enter, keep their own code.
function actionOf(event) {
  const code = event.code || (event.key===' ' ? 'Space' : event.key);
  const bound = keyActions.find(([action])=>bindings[action].code===code);
  if (bound) return bound[0];
  return bindings[code] ? null : code;
}

function keyLabel(action) {
  const {code,label} = bindings[action];
  const names = {Space:t('Leertaste'),ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',ShiftLeft:'Shift',ShiftRight:'Shift'};
  return names[code] ?? label;
}

const keyPair = (first,second) => keyLabel(first)+' / '+keyLabel(second);

// Replaces the default keys named in a translated text with the player's own.
function controlText(text) {
  return text.replaceAll('W / S',keyPair('KeyW','KeyS')).replaceAll('A / D',keyPair('KeyA','KeyD'))
    .replace(/Leertaste|\bSpace\b/g,()=>keyLabel('Space')).replace(/\b(mit|with|drücke|press) E\b/g,(_,word)=>word+' '+keyLabel('KeyE'));
}

function storeBindings() {
  try {
    localStorage.setItem(controlsStorageKey,JSON.stringify(bindings));
  } catch {
    // The keys still apply to this session.
  }
}

function controlsPanel() {
  const panel = document.createElement('section');
  panel.className = 'key-settings';
  const heading = document.createElement('h3');
  heading.textContent = t('Steuerung');
  const grid = document.createElement('div');
  grid.className = 'key-grid';
  const status = document.createElement('p');
  status.setAttribute('role','status');
  const hint = t('Klicke auf eine Taste und drücke dann die neue. Esc bricht ab.');

  function render(message = hint) {
    status.textContent = message;
    grid.replaceChildren(...keyActions.map(([action,name])=>{
      const row = document.createElement('div');
      const label = document.createElement('span');
      label.textContent = t(name);
      row.append(label);
      const button = dialogButton(capturedAction===action ? t('Taste drücken …') : keyLabel(action),()=>{
        capturedAction = action;
        render();
        grid.querySelector('.capturing').focus();
      },row);
      button.dataset.action = action;
      button.classList.toggle('capturing',capturedAction===action);
      button.setAttribute('aria-label',t(name)+': '+keyLabel(action));
      return row;
    }));
  }

  panel.captureKey = event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    const action = capturedAction;
    let message = hint;
    if (event.code!=='Escape') {
      if (!event.code || reservedKeys.has(event.code)) {
        status.textContent = t('Diese Taste ist reserviert. Wähle eine andere.');
        return;
      }
      const taken = keyActions.find(([other])=>other!==action && bindings[other].code===event.code);
      if (taken) {
        bindings[taken[0]] = bindings[action];
        message = t('Tasten getauscht: {action} liegt jetzt auf {key}.',{action:t(taken[1]),key:keyLabel(taken[0])});
      }
      bindings[action] = {code:event.code,label:event.key.length===1 ? event.key.toUpperCase() : event.code};
      storeBindings();
    }
    // The dialog's own Escape handling still has to see that a key was being captured.
    setTimeout(()=>{ capturedAction = null; render(message); grid.querySelector('[data-action="'+action+'"]')?.focus(); });
  };
  render();
  panel.append(heading,grid,status);
  dialogButton(t('Standardtasten wiederherstellen'),()=>{
    bindings = defaultBindings();
    capturedAction = null;
    storeBindings();
    render(t('Standardtasten sind wieder aktiv.'));
  },panel);
  return panel;
}

window.addEventListener('keydown',event=>{
  if (!capturedAction) return;
  const panel = document.querySelector('.key-settings');
  if (panel) panel.captureKey(event);
  else capturedAction = null;
},true);
