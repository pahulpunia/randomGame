const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,rand=(a,b)=>a+Math.random()*(b-a),TAU=Math.PI*2;
let SEED=1;
const srand=s=>{SEED=(s>>>0)||1;};
const sr=()=>{SEED^=SEED<<13;SEED>>>=0;SEED^=SEED>>>17;SEED^=SEED<<5;SEED>>>=0;return SEED/4294967296;};
const TOUCH=!!((window.matchMedia&&matchMedia('(pointer: coarse)').matches)||('ontouchstart' in window));
let store={night:1,max:1};
try{const s=JSON.parse(localStorage.getItem('grinwells-save')||'null');if(s&&s.max)store=s;}catch(e){}
const save=()=>{try{localStorage.setItem('grinwells-save',JSON.stringify(store));}catch(e){}};
