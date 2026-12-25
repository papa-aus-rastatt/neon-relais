'use strict';

// Shows how fast the game draws.
const frameMeterStorageKey = 'neon-rebels.frame-meter';
const FRAME_SAMPLES = 120;
const frameMeter = {on:false,last:0,shownAt:0,frames:[]};
try {
  frameMeter.on = localStorage.getItem(frameMeterStorageKey)==='1';
} catch {
  // Without storage the meter starts hidden.
}

function showFrameMeter(on) {
  Object.assign(frameMeter,{on,last:0,shownAt:0,frames:[]});
  $('#frame-meter').hidden = !on;
  try {
    localStorage.setItem(frameMeterStorageKey,on ? '1' : '0');
  } catch {
    // The choice still applies to this session.
  }
}

// now is the time of the picture, work the milliseconds our own code needed for it.
function measureFrame(now, work) {
  if (!frameMeter.on) return;
  const step = now-frameMeter.last;
  frameMeter.last = now;
  // A hidden window draws nothing, that is not a slow picture.
  if (step<=0 || step>1000) return;
  const {frames} = frameMeter;
  frames.push([step,work]);
  if (frames.length>FRAME_SAMPLES) frames.shift();
  if (now-frameMeter.shownAt<250) return;
  frameMeter.shownAt = now;
  const mean = part => frames.reduce((sum,frame)=>sum+frame[part],0)/frames.length;
  const number = (value,digits) => value.toLocaleString(language,{minimumFractionDigits:digits,maximumFractionDigits:digits});
  const meter = $('#frame-meter');
  const [headline,graph,details] = meter.children;
  headline.textContent = t('{count} Bilder/s',{count:Math.round(1000/mean(0))});
  const share = Math.round(world.width/Math.max(1,world.clientWidth*Math.min(devicePixelRatio || 1,2))*100);
  details.textContent = [
    t('Bildzeit {mean} ms, längste {worst} ms',{mean:number(mean(0),1),worst:number(Math.max(...frames.map(([step])=>step)),1)}),
    t('Rechenzeit {work} ms',{work:number(mean(1),1)}),
    t('Auflösung {size} ({share} %)',{size:world.width+' × '+world.height,share})
  ].join('\n');
  const pen = graph.getContext('2d'), {width,height} = graph, bar = width/FRAME_SAMPLES, scale = height/50;
  pen.clearRect(0,0,width,height);
  frames.forEach(([step],index)=>{
    pen.fillStyle = step<18.5 ? '#71edca' : step<35 ? '#ffb347' : '#ff4b3a';
    const tall = Math.min(height,step*scale);
    pen.fillRect(index*bar,height-tall,bar-.5,tall);
  });
  pen.fillStyle = '#ffffff80';
  pen.fillRect(0,height-1000/60*scale,width,1);
}

function frameMeterControl() {
  const control = document.createElement('div');
  control.className = 'language-control';
  const button = dialogButton('',()=>{
    showFrameMeter(!frameMeter.on);
    label();
  },control);
  const label = () => {
    button.textContent = t(frameMeter.on ? 'Framemeter ausschalten' : 'Framemeter einschalten');
    button.setAttribute('aria-pressed',frameMeter.on);
  };
  label();
  button.style.justifySelf = 'start';
  return control;
}
