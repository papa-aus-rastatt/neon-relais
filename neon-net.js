'use strict';

// Players find each other through public MQTT brokers. Everybody can read along there, so only the
// round list is sent openly. The connection data is encrypted. The game itself runs directly
// between the computers over WebRTC.
const BROKERS = window.neonBrokers ?? ['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'];
const ICE_SERVERS = window.neonIce ?? [{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun.cloudflare.com:3478'}];
const TOPIC = 'neon-rebels/1/';
const MAX_PLAYERS = 4;

const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)),byte=>byte.toString(16).padStart(2,'0')).join('');
const gameVersion = () => /[\d.]+$/.exec(document.querySelector('.version').textContent)[0];
const encoder = new TextEncoder(), decoder = new TextDecoder();
const toBase64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const fromBase64 = text => Uint8Array.from(atob(text),char=>char.charCodeAt(0));
const shortText = (value,length) => String(value ?? '').trim().slice(0,length);

// ---------------------------------------------------------------- MQTT 3.1.1, only what is needed here

function brokerLink(url, {topics,onReady,onMessage}) {
  let socket, timer, closed = false, wait = 2000;
  const link = {ready:false};
  const text = value => {
    const bytes = encoder.encode(value);
    return [bytes.length>>8,bytes.length&255,...bytes];
  };
  const packet = (type,body) => {
    const size = [];
    let left = body.length;
    do {
      size.push(left%128+(left>127 ? 128 : 0));
      left = Math.floor(left/128);
    } while (left);
    socket.send(Uint8Array.from([type,...size,...body]));
  };
  const subscribe = topic => packet(0x82,[0,1,...text(topic),0]);

  function open() {
    if (closed) return;
    try {
      socket = new WebSocket(url,'mqtt');
    } catch {
      return;
    }
    socket.binaryType = 'arraybuffer';
    let rest = new Uint8Array(0);
    socket.onopen = () => packet(0x10,[...text('MQTT'),4,2,0,60,...text('nr'+randomId())]);
    socket.onmessage = ({data}) => {
      const incoming = new Uint8Array(data);
      const all = new Uint8Array(rest.length+incoming.length);
      all.set(rest);
      all.set(incoming,rest.length);
      let at = 0;
      while (at+1<all.length) {
        let size = 0, factor = 1, head = at+1;
        while (head<all.length && all[head]&128) {
          size += (all[head++]&127)*factor;
          factor *= 128;
        }
        if (head>=all.length) break;
        size += all[head++]*factor;
        if (size>200000) {
          socket.close();
          return;
        }
        if (head+size>all.length) break;
        receive(all[at]>>4,all.subarray(head,head+size));
        at = head+size;
      }
      rest = all.slice(at);
    };
    socket.onclose = () => {
      clearInterval(timer);
      link.ready = false;
      if (closed) return;
      setTimeout(open,wait);
      wait = Math.min(30000,wait*2);
    };
  }

  function receive(type, body) {
    if (type===2) {
      if (body[1]) return;
      link.ready = true;
      wait = 2000;
      topics.forEach(subscribe);
      timer = setInterval(()=>{ if (socket.readyState===1) packet(0xc0,[]); },40000);
      onReady();
    }
    if (type===3) {
      const length = body[0]*256+body[1];
      let message;
      try {
        message = JSON.parse(decoder.decode(body.subarray(2+length)));
      } catch {
        return;
      }
      if (message && typeof message==='object') onMessage(message);
    }
  }

  link.publish = (topic,message) => {
    if (link.ready && socket.readyState===1) packet(0x30,[...text(topic),...encoder.encode(JSON.stringify(message))]);
  };
  link.close = () => {
    closed = true;
    socket?.close();
  };
  open();
  return link;
}

// ---------------------------------------------------------------- Encryption of the connection data

const makeKeys = () => crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},false,['deriveBits']);
const publicKey = async pair => toBase64(await crypto.subtle.exportKey('raw',pair.publicKey));

// Both sides only get the same key when they also know the same password.
async function sharedKey(pair, foreignKey, password, roundId) {
  const other = await crypto.subtle.importKey('raw',fromBase64(foreignKey),{name:'ECDH',namedCurve:'P-256'},false,[]);
  const secret = await crypto.subtle.deriveBits({name:'ECDH',public:other},pair.privateKey,256);
  const base = await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);
  const proof = await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:encoder.encode(roundId),iterations:200000},base,256);
  const joined = new Uint8Array(64);
  joined.set(new Uint8Array(secret));
  joined.set(new Uint8Array(proof),32);
  return crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',joined),'AES-GCM',false,['encrypt','decrypt']);
}

async function seal(key, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encoder.encode(JSON.stringify(value)));
  return {iv:toBase64(iv),data:toBase64(data)};
}

async function unseal(key, {iv,data}) {
  return JSON.parse(decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:fromBase64(iv)},key,fromBase64(data))));
}

// ---------------------------------------------------------------- Direct connection

function directLink({onOpen,onMessage,onFast,onClose}) {
  const pc = new RTCPeerConnection({iceServers:ICE_SERVERS});
  const cmd = pc.createDataChannel('cmd',{negotiated:true,id:0});
  const fast = pc.createDataChannel('fast',{negotiated:true,id:1,ordered:false,maxRetransmits:0});
  let ended = false;
  const link = {
    pc,opened:false,heard:performance.now(),
    send(message) { if (cmd.readyState==='open') cmd.send(JSON.stringify(message)); },
    sendFast(message) {
      // A slow line gets fewer pictures instead of old ones.
      if (fast.readyState==='open' && fast.bufferedAmount<60000) fast.send(JSON.stringify(message));
    },
    close() {
      if (ended) return;
      ended = true;
      setTimeout(()=>pc.close(),200);
    }
  };
  const lost = () => {
    if (ended) return;
    ended = true;
    pc.close();
    onClose();
  };
  const listen = (channel,handler) => {
    channel.onmessage = ({data}) => {
      link.heard = performance.now();
      if (ended) return;
      let message;
      try {
        message = JSON.parse(data);
      } catch {
        return;
      }
      if (message?.c!=='ping') handler(message);
    };
  };
  listen(cmd,message=>onMessage(message));
  listen(fast,message=>onFast(message));
  cmd.onopen = () => {
    link.opened = true;
    link.heard = performance.now();
    onOpen();
  };
  cmd.onclose = lost;
  pc.onconnectionstatechange = () => { if (pc.connectionState==='failed') lost(); };
  link.lost = lost;
  return link;
}

async function gathered(pc) {
  if (pc.iceGatheringState!=='complete') await new Promise(resolve=>{
    const finish = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finish,2500);
    pc.onicegatheringstatechange = () => { if (pc.iceGatheringState==='complete') finish(); };
  });
  return {type:pc.localDescription.type,sdp:pc.localDescription.sdp};
}

// ---------------------------------------------------------------- Rounds

// round: the round this computer hosts or has joined. net: the connection to the brokers.
let round = null;
let net = null;
let draft = null;
let joining = null;
let lobbyMessage = '';
const rounds = new Map();

function openNet() {
  if (net) return;
  const id = randomId();
  net = {id,opened:performance.now(),seen:new Set(),links:[],beat:setInterval(lobbyBeat,1000)};
  net.links = BROKERS.map(url=>brokerLink(url,{
    topics:[TOPIC+'lobby',TOPIC+id],
    onReady() {
      if (round?.host) announceRound();
      else publish('lobby',{k:'who'});
      refreshLobby();
    },
    onMessage(message) {
      // Both brokers deliver the same messages.
      if (typeof message.u!=='string' || net?.seen.has(message.u) || !net) return;
      net.seen.add(message.u);
      if (net.seen.size>2000) net.seen = new Set([...net.seen].slice(-500));
      netMessage(message);
    }
  }));
}

function closeNet() {
  if (!net) return;
  clearInterval(net.beat);
  for (const link of net.links) link.close();
  net = null;
  rounds.clear();
}

function publish(topic, message) {
  const signed = {...message,u:randomId()};
  net?.seen.add(signed.u);
  for (const link of net?.links ?? []) link.publish(TOPIC+topic,signed);
}

function lobbyBeat() {
  const now = performance.now();
  let gone = false;
  for (const [id,{seen}] of rounds) if (now-seen>16000) gone = rounds.delete(id);
  if (gone || net.links.every(link=>!link.ready)) refreshLobby();
  if (round?.host && now-round.announced>5000) announceRound();
}

function announceRound() {
  if (!round?.host || !round.key) return;
  round.announced = performance.now();
  publish('lobby',{k:'round',id:net.id,key:round.key,name:round.name,ship:round.ship,versus:round.versus,
    locked:Boolean(round.password),count:round.players.length,running:Boolean(arena && !arena.over),v:gameVersion(),lang:language,
    next:PILOT_COLORS.findIndex((_,slot)=>round.players.every(other=>other.slot!==slot))});
}

function netMessage(message) {
  if (message.k==='who' && round?.host && performance.now()-round.announced>400) announceRound();
  if (message.k==='gone' && rounds.delete(message.id)) refreshLobby();
  if (message.k==='round' && typeof message.id==='string' && ships[message.ship] && typeof message.key==='string') {
    if (!rounds.has(message.id) && rounds.size>=100) return;
    rounds.set(message.id,{id:message.id,key:message.key,name:shortText(message.name,30),ship:message.ship,
      versus:Boolean(message.versus),locked:Boolean(message.locked),count:clamp(Number(message.count) || 1,1,MAX_PLAYERS),
      running:Boolean(message.running),v:shortText(message.v,12),lang:languageCode(message.lang),next:clamp(Number(message.next) || 0,0,MAX_PLAYERS-1),seen:performance.now()});
    refreshLobby();
  }
  if (message.k==='join' && round?.host) answerJoin(message).catch(()=>{});
  if (message.k==='answer' && joining?.waiting && message.from===joining.round.id) finishJoin(message).catch(()=>joinFailed('Die Verbindung kam nicht zustande.'));
  if (message.k==='deny' && joining?.waiting && message.from===joining.round.id) {
    joinFailed(message.why==='full' ? 'Diese Runde ist schon voll.' : 'Das Passwort stimmt nicht.');
  }
}

async function hostRound({name,password,versus,ship:chosen}) {
  openNet();
  const own = {id:net.id,slot:0,lang:language,link:null};
  const created = {host:true,slot:0,id:net.id,name,password,versus,ship:chosen,players:[own],pending:0,announced:0};
  round = created;
  created.pair = await makeKeys();
  created.key = await publicKey(created.pair);
  if (round!==created) return;
  announceRound();
  startTicker();
  showTitlePage('room');
}

async function answerJoin({from,key,iv,data}) {
  if (typeof from!=='string' || typeof key!=='string' || !round.pair) return;
  const deny = why => publish(from,{k:'deny',from:net.id,why});
  const hosted = round;
  if (hosted.players.length+hosted.pending>=MAX_PLAYERS) {
    deny('full');
    return;
  }
  hosted.pending++;
  let settled = false;
  const settle = () => {
    if (!settled) hosted.pending--;
    settled = true;
  };
  try {
    const shared = await sharedKey(hosted.pair,key,hosted.password,hosted.id);
    let request;
    try {
      request = await unseal(shared,{iv,data});
    } catch {
      settle();
      setTimeout(()=>deny('password'),700);
      return;
    }
    const player_ = {id:from,slot:-1,lang:request.lang==='en' ? 'en' : 'de'};
    const leave = () => {
      settle();
      removePlayer(hosted,player_);
    };
    player_.link = directLink({
      onOpen() {
        settle();
        if (round!==hosted || hosted.players.length>=MAX_PLAYERS) {
          player_.link.close();
          return;
        }
        player_.slot = PILOT_COLORS.findIndex((_,slot)=>hosted.players.every(other=>other.slot!==slot));
        hosted.players.push(player_);
        announceRound();
        shareRoom();
        if (arena && !arena.over) joinArena(player_);
      },
      onMessage(message) {
        if (message?.c==='bye') {
          player_.link.lost();
          return;
        }
        if (message?.c==='name') {
          if (hosted.players.includes(player_)) renamePlayer(player_,cleanName(message.name));
          return;
        }
        const member = arena?.members.find(other=>other.id===from);
        if (member && message && typeof message.c==='string') perform(member,message);
      },
      onFast(message) {
        const member = arena?.members.find(other=>other.id===from);
        if (member && Array.isArray(message)) receiveInput(member,message);
      },
      onClose:leave
    });
    await player_.link.pc.setRemoteDescription(request.offer);
    await player_.link.pc.setLocalDescription();
    const answer = await gathered(player_.link.pc);
    publish(from,{k:'answer',from:net.id,...await seal(shared,{answer})});
    setTimeout(()=>{ if (!player_.link.opened) player_.link.lost(); },20000);
  } catch (error) {
    settle();
    throw error;
  }
}

function removePlayer(hosted, gone) {
  const index = hosted.players.indexOf(gone);
  if (index<0) return;
  hosted.players.splice(index,1);
  if (round!==hosted) return;
  dropMember(gone.id);
  announceRound();
  shareRoom();
}

const NAME_LENGTH = 16;
const cleanName = value => shortText(String(value ?? '').replace(/[\p{C}\s]+/gu,' '),NAME_LENGTH);

function setOwnName(value) {
  const name = cleanName(value);
  if (round?.host) renamePlayer(round.players[0],name);
  else round?.link.send({c:'name',name});
}

function renamePlayer(player_, name) {
  player_.name = name;
  const member = arena?.members.find(({id})=>id===player_.id);
  if (member) {
    member.custom = name;
    sendCrew();
  }
  shareRoom();
}

// The own name being typed in the waiting room, null when nobody is typing.
let naming = null;
let redrawing = false;
function redrawRoom() {
  if (state!=='title-room') return;
  redrawing = true;
  showTitlePage('room');
  redrawing = false;
}

function commitName() {
  if (naming===null) return;
  const name = naming;
  naming = null;
  setOwnName(name);
  redrawRoom();
}

function nameInput(value) {
  const input = textInput(value,NAME_LENGTH,playerLabel(round.slot));
  input.setAttribute('aria-label',t('Dein Name'));
  return input;
}

function showNameDialog() {
  if (state!=='play' || !round) return;
  show('name',t('Dein Name'));
  const form = document.createElement('form');
  form.className = 'name-form';
  const input = nameInput(arena.me.custom ?? '');
  form.append(input);
  const enter = document.createElement('button');
  enter.className = 'primary';
  enter.textContent = t('Übernehmen');
  form.append(enter);
  form.addEventListener('submit',event=>{
    event.preventDefault();
    setOwnName(input.value);
    resume();
  });
  modal.append(form);
  input.select();
}

function shareRoom() {
  for (const {slot:own,link} of round.players) link?.send({c:'room',you:own,name:round.name,ship:round.ship,versus:round.versus,players:round.players.map(({slot,name,lang})=>[slot,name,lang])});
  redrawRoom();
}

async function joinRound(chosen, password) {
  if (joining) return;
  joining = {round:chosen,waiting:false};
  lobbyMessage = t('Verbinde mit {name} …',{name:chosen.name});
  refreshLobby();
  const attempt = joining;
  const pair = await makeKeys();
  attempt.key = await sharedKey(pair,chosen.key,password,chosen.id);
  attempt.link = directLink({
    onOpen() {
      clearTimeout(attempt.timer);
      joining = null;
      lobbyMessage = '';
      round = {host:false,id:chosen.id,name:chosen.name,ship:chosen.ship,versus:chosen.versus,link:attempt.link,players:[]};
      closeNet();
      startTicker();
      showTitlePage('room');
    },
    onMessage(message) { if (message) fromHost(message,attempt.link); },
    onFast(message) { if (round?.link===attempt.link && arena && Array.isArray(message?.m)) receiveFrame(message); },
    onClose() {
      if (joining===attempt) joinFailed('Die Verbindung kam nicht zustande.');
      else if (round?.link===attempt.link) roundLost();
    }
  });
  await attempt.link.pc.setLocalDescription();
  const offer = await gathered(attempt.link.pc);
  if (joining!==attempt) return;
  attempt.waiting = true;
  attempt.timer = setTimeout(()=>{ if (joining===attempt) joinFailed('Der Gastgeber antwortet nicht oder euer Netz lässt keine direkte Verbindung zu.'); },20000);
  publish(chosen.id,{k:'join',from:net.id,key:await publicKey(pair),...await seal(attempt.key,{offer,lang:language})});
}

async function finishJoin(message) {
  joining.waiting = false;
  const {link,key} = joining;
  const {answer} = await unseal(key,message);
  await link.pc.setRemoteDescription(answer);
}

function joinFailed(reason) {
  const failed = joining;
  joining = null;
  clearTimeout(failed?.timer);
  failed?.link?.close();
  lobbyMessage = t(reason);
  refreshLobby();
}

function fromHost(message, link) {
  if (round?.link!==link) return;
  const {c} = message;
  if (c==='room') {
    Object.assign(round,{slot:message.you,name:shortText(message.name,30),versus:Boolean(message.versus),ship:ships[message.ship] ? message.ship : round.ship,
      players:message.players.slice(0,MAX_PLAYERS).map(([slot,name,lang])=>({slot,name:cleanName(name),lang:languageCode(lang)}))});
    redrawRoom();
  }
  if (c==='begin') {
    commitName();
    enterArena(message,link);
  }
  if (c==='back') {
    closeArena();
    showTitlePage('room');
  }
  if (c==='bye') roundLost();
  if (arena) guestMessage(message);
}

function roundLost() {
  if (!round) return;
  lobbyMessage = t('Der Gastgeber ist nicht mehr da. Die Runde ist beendet.');
  leaveRound();
}

function backToRoom() {
  closeArena();
  for (const {link} of round.players) link?.send({c:'back'});
  announceRound();
  showTitlePage('room');
}

function leaveRound(page = 'multi') {
  const left = round;
  round = null;
  naming = null;
  stopTicker();
  if (left?.host) {
    publish('lobby',{k:'gone',id:left.id});
    for (const {link} of left.players) {
      link?.send({c:'bye'});
      link?.close();
    }
  } else if (left) {
    left.link.send({c:'bye'});
    left.link.close();
  }
  closeArena();
  if (left?.host) {
    // The next round needs a new address.
    const old = net;
    setTimeout(()=>{ for (const link of old?.links ?? []) link.close(); },300);
    if (old) clearInterval(old.beat);
    net = null;
    rounds.clear();
  }
  showTitlePage(page);
}

// Called whenever the main menu opens.
function closeMultiplayer() {
  if (round) {
    leaveRound('menu');
    return;
  }
  if (joining) joinFailed('');
  lobbyMessage = '';
  closeNet();
}

window.addEventListener('pagehide',()=>{
  if (round?.host) for (const {link} of round.players) link?.send({c:'bye'});
  else round?.link.send({c:'bye'});
  if (round?.host) publish('lobby',{k:'gone',id:round.id});
});

// Browsers stop drawing hidden windows. A worker keeps the round running for the others.
let ticker = null;
function startTicker() {
  stopTicker();
  let beat = performance.now();
  ticker = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'],{type:'text/javascript'})));
  ticker.onmessage = () => {
    const now = performance.now();
    if (arena && now-arena.last>120) tickArena(now);
    if (!round || now-beat<1000) return;
    // After a sleep of this computer the others first get the chance to answer.
    const awake = now-beat<4000;
    beat = now;
    for (const link of round.host ? round.players.flatMap(({link:other})=>other ?? []) : [round.link]) {
      link.send({c:'ping'});
      if (awake && now-link.heard>15000) link.lost();
    }
  };
}

function stopTicker() {
  ticker?.terminate();
  ticker = null;
}

// ---------------------------------------------------------------- Pages in the title menu

function field(parent, label, input) {
  const box = document.createElement('label');
  box.className = 'round-field';
  const caption = document.createElement('span');
  caption.textContent = label;
  box.append(caption,input);
  parent.append(box);
  return input;
}

function textInput(value, length, placeholder = '') {
  const input = document.createElement('input');
  input.type = 'text';
  input.value = value;
  input.maxLength = length;
  input.placeholder = placeholder;
  input.autocomplete = 'off';
  return input;
}

const modeName = versus => t(versus ? 'Gegeneinander' : 'Gemeinsam');

// The round browser. Its window always looks the same, with or without rounds.
let chosenRound = null;

const sortedRounds = () => [...rounds.values()].sort((a,b)=>a.running-b.running || a.name.localeCompare(b.name));

function showRoundBrowser() {
  show('title-multi',t('Rundenbrowser'));
  modal.className = 'round-browser';
  const header = document.createElement('div');
  header.className = 'ship-picker-header';
  header.append(modal.firstElementChild);
  const close = dialogButton('×',()=>showTitlePage(),header);
  close.setAttribute('aria-label',t('Zum Hauptmenü'));
  modal.append(header);

  const frame = document.createElement('div');
  frame.className = 'round-table';
  const table = document.createElement('table');
  const head = table.createTHead().insertRow();
  for (const title of ['Runde','Raumschiff','Spielart','Spieler','Status']) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = t(title);
    head.append(cell);
  }
  const rows = table.createTBody();
  rows.id = 'round-rows';
  rows.addEventListener('dblclick',askToJoin);
  const empty = document.createElement('p');
  empty.id = 'round-empty';
  empty.setAttribute('role','status');
  frame.append(table,empty);
  const info = document.createElement('p');
  info.id = 'round-info';
  info.setAttribute('role','status');
  const lock = document.createElement('form');
  lock.id = 'round-lock';
  lock.hidden = true;
  const password = textInput('',40,t('Passwort'));
  password.type = 'password';
  password.setAttribute('aria-label',t('Passwort'));
  const enter = document.createElement('button');
  enter.textContent = t('Verbinden');
  lock.append(password,enter);
  lock.addEventListener('submit',event=>{
    event.preventDefault();
    lock.hidden = true;
    enterRound(password.value);
    password.value = '';
  });
  modal.append(frame,info,lock);
  const actions = document.createElement('div');
  actions.className = 'round-actions';
  modal.append(actions);
  const join = dialogButton(t('Beitreten'),askToJoin,actions);
  join.id = 'round-join';
  join.className = 'primary';
  const create = dialogButton(t('Neue Runde'),()=>showTitlePage('host'),actions);
  if (!(window.isSecureContext && window.RTCPeerConnection && crypto.subtle)) {
    empty.textContent = t('Dieser Browser erlaubt hier keine direkten Verbindungen.');
    join.disabled = create.disabled = true;
    return;
  }
  openNet();
  refreshLobby();
  if (rounds.size) focusRound();
  else create.focus({preventScroll:true});
}

const roundBlocked = entry => entry.v!==gameVersion() ? 'Andere Version' : entry.count>=MAX_PLAYERS ? 'Voll' : null;
const focusRound = () => $('#round-rows [aria-selected="true"]')?.focus();

function chooseRound(id) {
  if (chosenRound!==id) {
    chosenRound = id;
    if (!joining) lobbyMessage = '';
    $('#round-lock').hidden = true;
  }
  refreshLobby();
}

function stepRound(step) {
  const entries = sortedRounds();
  if (!entries.length) return;
  const at = entries.findIndex(({id})=>id===chosenRound);
  chooseRound(entries[clamp(at+step,0,entries.length-1)].id);
  focusRound();
}

function askToJoin() {
  const entry = rounds.get(chosenRound);
  if (!entry || joining || roundBlocked(entry)) return;
  if (!entry.locked) {
    enterRound('');
    return;
  }
  const lock = $('#round-lock');
  lock.hidden = false;
  lock.firstElementChild.focus();
}

function enterRound(password) {
  const entry = rounds.get(chosenRound);
  if (entry) joinRound(entry,password).catch(()=>joinFailed('Die Verbindung kam nicht zustande.'));
}

function refreshLobby() {
  const body = $('#round-rows');
  if (!body || !net) return;
  const entries = sortedRounds();
  if (!rounds.has(chosenRound)) {
    chosenRound = entries[0]?.id ?? null;
    $('#round-lock').hidden = true;
  }
  const chosen = rounds.get(chosenRound);
  const blocked = chosen && roundBlocked(chosen);
  const write = (id,text) => { if ($(id).textContent!==text) $(id).textContent = text; };
  write('#round-empty',entries.length ? '' : net.links.some(link=>link.ready) ? t('Gerade gibt es keine offene Runde.') :
    t(performance.now()-net.opened<8000 ? 'Verbinde mit der Vermittlung …' : 'Die Vermittlung ist nicht erreichbar. Neuer Versuch läuft.'));
  write('#round-info',lobbyMessage || (!chosen ? '' : chosen.v!==gameVersion() ? t('Diese Runde läuft mit einer anderen Spielversion. Ladet beide die Seite neu.') :
    blocked ? t('Diese Runde ist schon voll.') : t('Du wärst Spieler {number}.',{number:chosen.next+1})+' '+
      t(chosen.locked ? 'Beim Beitreten wirst du nach dem Passwort gefragt.' : chosen.running ? 'Du steigst ins laufende Spiel ein.' : 'Du kommst in den Warteraum.')));
  const join = $('#round-join');
  join.textContent = t(blocked ?? 'Beitreten');
  join.disabled = !chosen || Boolean(blocked) || Boolean(joining);

  const signature = JSON.stringify([entries.map(({seen,...entry})=>entry),chosenRound]);
  if (body.dataset.rows===signature) return;
  body.dataset.rows = signature;
  const focused = body.contains(document.activeElement);
  body.replaceChildren(...entries.map(entry=>{
    const row = document.createElement('tr');
    row.setAttribute('aria-selected',entry.id===chosenRound);
    row.tabIndex = entry.id===chosenRound ? 0 : -1;
    const vessel = ships[entry.ship].name, mode = modeName(entry.versus);
    const cells = [(entry.locked ? '🔒 ' : '')+entry.name,vessel,mode,entry.count+' / '+MAX_PLAYERS,t(entry.running ? 'läuft' : 'wartet')]
      .map(text=>{
        const cell = row.insertCell();
        cell.textContent = text;
        return cell;
      });
    const narrow = document.createElement('small');
    narrow.textContent = vessel+' · '+mode;
    cells[0].prepend(flagIcon(entry.lang));
    cells[0].append(narrow);
    row.addEventListener('click',()=>{
      chooseRound(entry.id);
      focusRound();
    });
    return row;
  }));
  if (focused) focusRound();
}

function createRoundPage(content) {
  draft ??= {name:'',password:'',versus:false,ship:ships.indexOf(ship)};
  const form = document.createElement('form');
  form.className = 'round-form';
  const name = field(form,t('Name der Runde'),textInput(draft.name,30,t('Runde auf der {ship}',{ship:ships[draft.ship].name})));
  const password = field(form,t('Passwort (leer lassen für eine offene Runde)'),textInput(draft.password,40));
  const modes = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.textContent = t('Spielart');
  modes.append(legend);
  for (const [versus,text] of [[false,'Alle gegen die Schiffsdroiden. Gefundene Platinenteile zählen für alle.'],
    [true,'Jeder sucht seine eigenen fünf Teile. Wer zuerst den Hauptcomputer übernimmt, gewinnt. Ihr könnt euch gegenseitig beschießen.']]) {
    const label = document.createElement('label');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'mode';
    radio.checked = draft.versus===versus;
    radio.addEventListener('change',()=>{ draft.versus = versus; });
    const caption = document.createElement('span');
    const title = document.createElement('strong');
    title.textContent = modeName(versus);
    caption.append(title,' ',t(text));
    label.append(radio,caption);
    modes.append(label);
  }
  form.append(modes);
  const keep = () => Object.assign(draft,{name:name.value,password:password.value});
  const vessel = document.createElement('div');
  vessel.className = 'round-ship';
  const label = document.createElement('span');
  label.textContent = t('Raumschiff')+': '+ships[draft.ship].name+' · '+t(ships[draft.ship].type);
  vessel.append(label);
  const pick = dialogButton(t('Schiff wählen'),()=>{
    keep();
    ship = ships[draft.ship];
    selectShip(index=>{
      if (index!==null) draft.ship = index;
      showTitlePage('host');
    });
  },vessel);
  pick.type = 'button';
  form.append(vessel);
  const open = document.createElement('button');
  open.className = 'primary';
  open.textContent = t('Runde eröffnen');
  form.append(open);
  form.addEventListener('submit',event=>{
    event.preventDefault();
    keep();
    open.disabled = true;
    hostRound({...draft,name:shortText(draft.name,30) || t('Runde auf der {ship}',{ship:ships[draft.ship].name})}).catch(()=>{ open.disabled = false; });
  });
  content.append(form);
  const back = dialogButton(t('Zurück'),()=>{
    keep();
    showTitlePage('multi');
  },content);
  back.className = 'round-back';
  name.focus();
}

function roomPage(content) {
  if (!round) return;
  const {name,versus,players,host,password} = round;
  const title = document.createElement('p');
  title.textContent = [name,ships[round.ship].name,modeName(versus)].join(' · ');
  const list = document.createElement('ol');
  list.className = 'round-players';
  for (let index=0; index<MAX_PLAYERS; index++) {
    const row = document.createElement('li');
    const taken = players.some(({slot})=>slot===index);
    const own = index===round.slot;
    const custom = players.find(({slot})=>slot===index)?.name;
    const label = (custom || playerLabel(index))+(!taken ? ' · '+t('frei') : own ? ' ('+t('du')+')' : '');
    row.style.color = taken ? PILOT_COLORS[index] : '';
    if (own && naming!==null) {
      const input = nameInput(naming);
      input.addEventListener('input',()=>{ naming = input.value; });
      input.addEventListener('blur',()=>{ if (!redrawing) commitName(); });
      input.addEventListener('keydown',event=>{
        if (event.key!=='Enter') return;
        // Otherwise the same key press would also trigger the button that gets the focus next.
        event.preventDefault();
        commitName();
      });
      row.append(input);
    } else if (own) {
      const button = dialogButton(label,()=>{
        naming = custom ?? '';
        redrawRoom();
      },row);
      const note = document.createElement('small');
      note.textContent = t('Name ändern');
      button.append(note);
    } else row.textContent = label;
    if (taken) (row.querySelector('button') ?? row).prepend(flagIcon(players.find(({slot})=>slot===index).lang));
    list.append(row);
  }
  const hint = document.createElement('p');
  hint.setAttribute('role','status');
  hint.textContent = t(!host ? 'Warte, bis der Gastgeber den Einsatz startet.' :
    password ? 'Die Runde steht in der Liste. Mitspieler brauchen das Passwort. Sie können auch später noch dazukommen.' :
      'Die Runde steht in der Liste. Mitspieler können auch später noch dazukommen.');
  // A click on another button must reach it before the typed name closes.
  content.addEventListener('mousedown',event=>{ if (naming!==null && event.target.closest('button')) event.preventDefault(); });
  content.append(title,list,hint);
  list.querySelector('input')?.focus();
  if (host) {
    const begin = dialogButton(t('Einsatz starten'),()=>{
      commitName();
      openArena(round);
      announceRound();
    },content);
    begin.className = 'primary';
    if (naming===null) begin.focus();
  }
}
