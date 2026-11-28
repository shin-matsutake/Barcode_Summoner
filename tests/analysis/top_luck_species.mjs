// 運「最高」（運の割合.70以上）の個体で、種ごとの強さを比べる（ふつうの個体／運最高どうし）。実行：node --import ../strip_v_register.mjs top_luck_species.mjs（数分）
// 戦い方はダメージ予測AI（レベル3）。ルール（同じ技を連続で使えない）は、AIの選び方が守る。
import fs from 'node:fs';
import { analyze, baseValue, STAT_RULES, ID_DIGITS } from '../../js/core/jan.js';
import { Rng } from '../../js/core/rng.js';
import { createFighter, newBattle, resolveTurn } from '../../js/core/battle.js';
import { chooseSlot } from '../../js/ui/ai.js';
const D=new URL('../../data/', import.meta.url).pathname;
const data={monsters:JSON.parse(fs.readFileSync(D+'monsters.json')).monsters,skills:JSON.parse(fs.readFileSync(D+'skills.json')).skills};
const g=new Rng(77), r=new Rng(3);
const top=Array.from({length:100},()=>[]), avg=[]; let tot=0, nTop=0;
for(let k=0;k<9000000;k++){
  const d=[];for(let i=0;i<12;i++)d.push(Math.floor(g.next()*10));let t=0;d.forEach((c,i)=>t+=c*(i%2?3:1));d.push((10-t%10)%10);
  tot++;
  const luck=['hp','atk','mat','spd'].reduce((a,x)=>a+baseValue(d,STAT_RULES[x]),0)/396;
  const sp=baseValue(d,ID_DIGITS.species);
  if(luck>=0.70){nTop++; if(top[sp].length<25)top[sp].push(d.join(''))}
  else if(avg.length<2500&&k%3===0)avg.push(d.join(''));
  if(top.every(x=>x.length>=25)&&avg.length>=2500)break;
}
console.log('試した数',tot,'運「最高」の割合',(nTop/tot*100).toFixed(1)+'%','揃った種',top.filter(x=>x.length>=25).length);
const A=avg.map(j=>analyze(j,data)), T=[].concat(...top).map(j=>analyze(j,data));
const duel=(a,b)=>{const st=newBattle(createFighter(a),createFighter(b));while(!st.over)resolveTurn(st,chooseSlot(st.a,st.b,st.turn,r,3),chooseSlot(st.b,st.a,st.turn,r,3),r);return st.result==='a'?1:st.result==='draw'?.5:0};
const res=[];
for(let id=0;id<100;id++){const inds=top[id].map(j=>analyze(j,data)); if(inds.length<10)continue;
  let w1=0,n1=0,w2=0,n2=0;const per=[];
  for(const a of inds){let w=0,n=0;for(let k=0;k<30;k++){const b=A[Math.floor(r.next()*A.length)];w+=duel(a,b)*0.5+(1-duel(b,a))*0.5;n++}w1+=w;n1+=n;per.push(w/n);
    for(let k=0;k<20;k++){const b=T[Math.floor(r.next()*T.length)];w2+=duel(a,b)*0.5+(1-duel(b,a))*0.5;n2++}}
  per.sort((x,y)=>y-x);
  res.push({id,name:data.monsters[id].name,vsAvg:w1/n1*100,vsTop:w2/n2*100,best:per[0]*100,p90:per[Math.floor(per.length*.1)]*100,n:inds.length});
}
res.sort((a,b)=>b.vsAvg-a.vsAvg);
console.log('運「最高」の個体の勝率（相手は ふつうの個体／同じ運「最高」の個体）');
res.slice(0,10).forEach((x,i)=>console.log(i+1,x.id,x.name,x.vsAvg.toFixed(0)+'%',x.vsTop.toFixed(0)+'%','最強個体',x.best.toFixed(0)+'%'));
const c=res.findIndex(x=>x.id===0);console.log('カーバンクル 順位',c+1,'/',res.length,JSON.stringify(res[c]));
const mean=res.reduce((s,x)=>s+x.vsAvg,0)/res.length;console.log('全種の平均',mean.toFixed(0)+'%','／最下位',res.at(-1).name,res.at(-1).vsAvg.toFixed(0)+'%','／90%以上の種',res.filter(x=>x.vsAvg>=90).length,'／80%以上',res.filter(x=>x.vsAvg>=80).length);
