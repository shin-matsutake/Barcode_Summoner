// カーバンクルの強さの調整案（クールタイム・耐性・コピーなし等）の試算。運「最高」の個体。『使ったあとNターン使えない』は、この試算の中だけの決まり（ゲームには、まだない）。
// 実行：node --import ../strip_v_register.mjs cooldown_nerf.mjs
import fs from 'node:fs';
import { analyze, baseValue, STAT_RULES, ID_DIGITS } from '../../js/core/jan.js';
import { Rng } from '../../js/core/rng.js';
import { createFighter, newBattle, resolveTurn } from '../../js/core/battle.js';
import { chooseSlot } from '../../js/ui/ai.js';
const D=new URL('../../data/', import.meta.url).pathname;
const base={monsters:JSON.parse(fs.readFileSync(D+'monsters.json')).monsters,skills:JSON.parse(fs.readFileSync(D+'skills.json')).skills};
const clone=()=>JSON.parse(JSON.stringify(base));
const g=new Rng(79), r=new Rng(6);
const SP=[0,93]; const top={0:[],93:[]}, avg=[], topp=[];
for(let k=0;k<3000000&&(top[0].length<50||top[93].length<50||avg.length<2000||topp.length<800);k++){
  const d=[];for(let i=0;i<12;i++)d.push(Math.floor(g.next()*10));let t=0;d.forEach((c,i)=>t+=c*(i%2?3:1));d.push((10-t%10)%10);
  const luck=['hp','atk','mat','spd'].reduce((a,x)=>a+baseValue(d,STAT_RULES[x]),0)/396; const sp=baseValue(d,ID_DIGITS.species); const j=d.join('');
  if(SP.includes(sp)){ if(luck>=0.70&&top[sp].length<50)top[sp].push(j) } else if(luck>=0.70){ if(topp.length<800)topp.push(j) } else if(avg.length<2000&&k%2===0)avg.push(j);
}
const A=avg.map(j=>analyze(j,base)),T=topp.map(j=>analyze(j,base));
// モード：ai＝CPU／best＝使えるときは必ず固有技／N＝固有技を使ったあと N ターン使えない（使えるときは必ず使う）
const duel=(a,b,mode,cd)=>{const st=newBattle(createFighter(a),createFighter(b));let last=-99;
  while(!st.over){let sa=chooseSlot(st.a,st.b,st.turn,r,3);const free=st.turn-last>cd&&st.a.prevSlot!==2;
    if(mode==='best'&&free)sa=2; else if(sa===2&&!free){const o=[0,1].filter(i=>i!==st.a.prevSlot);sa=o[Math.floor(r.next()*o.length)]}
    if(sa===2)last=st.turn;
    resolveTurn(st,sa,chooseSlot(st.b,st.a,st.turn,r,3),r)}
  return st.result==='a'?1:st.result==='draw'?.5:0};
const ev=(id,label,data,cd)=>{const inds=top[id].map(j=>analyze(j,data));const f=(P,m)=>{let w=0,n=0;for(const a of inds)for(let k=0;k<30;k++){w+=duel(a,P[Math.floor(r.next()*P.length)],m,cd);n++}return Math.round(w/n*100)};
  console.log(label.padEnd(30),'ふつうの相手 CPU',f(A,'ai'),'／最大限',f(A,'best'),' ｜ 運最高の相手 CPU',f(T,'ai'),'／最大限',f(T,'best'))};
console.log('カーバンクル（運「最高」）');
ev(0,'いま（連続不可＝1ターンおき）',base,1);
ev(0,'使ったあと2ターン使えない',base,2);
ev(0,'使ったあと3ターン使えない',base,3);
{const d=clone();d.monsters[0].res={phys:.1,mag:.1};ev(0,'2ターン使えない＋耐性0.1',d,2)}
{const d=clone();d.monsters[0].unique.effects=d.monsters[0].unique.effects.filter(e=>e.op!=='copyFoe');ev(0,'2ターン使えない＋コピーなし',d,2)}
console.log('フェニックス（運「最高」）');
ev(93,'いま（1ターンおき）',base,1);
ev(93,'使ったあと2ターン使えない',base,2);
