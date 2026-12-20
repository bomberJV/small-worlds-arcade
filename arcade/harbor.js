import { base, advance, notice, burst, sparks, fit, local, place, clamp, hash, tau, shade, glow, line, poly, rect, oval, ring, label } from './paint.js';

const view=(w,h)=>fit(w,h,450,450,19,11);
const bearing=(a,r)=>[Math.cos(a)*r,Math.sin(a)*r];
function create(difficulty){
  return {...base('harbor',difficulty),angle:-1.55,hull:difficulty==='relaxed'?8:5,
    wave:1,left:7,kills:0,wait:1,reload:0,chain:0,flash:0,cool:0,
    bots:[bot(0,1,148),bot(1,1,197)],next:2,shots:[]};
}
function bot(n,wave,r){
  const kind=wave>=3 && n%4===1?2:wave>=2&&n%3===1?1:0;
  return {a:-1.98+2.413*n,r,kind,n,hp:kind===1?3:1,hit:0};
}
function pointer(s,kind,p){
  if(kind==='up') {s.firing=false;return;}
  const {x,y}=local(p,view(p.w,p.h));
  if(Math.hypot(y-225,x-225)>14) s.angle=Math.atan2(y-225,x-225);
  s.firing=true;
}
function step(s,input,dt){
  if(s.phase!=='playing')return;
  advance(s,dt);
  for(const k of ['wait','reload','flash','cool'])s[k]=Math.max(0,s[k]-dt);
  if(!s.firing)s.angle+=(input.x||0)*dt*3.95;
  if(input.y>0&&!s.cool){
    s.flash=.6;s.cool=7;
    for(const b of s.bots)b.r=Math.min(204,b.r+85);
    notice(s,'Tide surge · drones pushed back');
  }
  if(!s.reload&&(s.firing||input.boost)){
    s.reload=.125;
    s.shots.push({a:s.angle,r:21});
    s.events.push({type:'fire',text:''});
  }
  if(s.left&&!s.wait){
    s.bots.push(bot(s.next++,s.wave,210));s.left--;s.wait=(1.18-.16*s.wave)*(s.easy?1.3:1);
  }
  for(const b of s.bots){
    b.r-=dt*(20+6*s.wave)*(s.easy?.73:1)*[1,.72,1.24][b.kind];
    b.a+=dt*(b.n%2?1:-1)*(b.kind===2?.54:.1);
    b.hit=Math.max(0,b.hit-dt);
    const [x,y]=bearing(b.a,b.r);
    if(b.r<=25){
      s.hull--;b.hp=0;burst(s,x,y,'#ff905f',22,100);
      notice(s,'Beacon hit · '+s.hull+' hull','impact');s.chain=0;
      if(!s.hull){s.phase='lost';return;}
    }
  }
  for(const p of s.shots){
    p.r+=dt*410;
    const [x,y]=bearing(p.a,p.r);
    const hit=s.bots.find(b=>b.hp&&Math.hypot(x-b.r*Math.cos(b.a),y-b.r*Math.sin(b.a))<(s.easy?21:15));
    if(!hit)continue;
    hit.hp--;hit.hit=.1;p.r=999;
    burst(s,x,y,hit.hp?'#fffadd':'#ffbf67',hit.hp?5:20,105);
    if(!hit.hp){
      s.kills++;s.chain++;s.score+=(hit.kind+1)*75+Math.min(10,s.chain)*10;
      if(s.chain%6===0)notice(s,s.chain+' clean hits','perfect');
    }
  }
  s.shots=s.shots.filter(p=>p.r<230);s.bots=s.bots.filter(b=>b.hp);
  if(!s.bots.length&&!s.left){
    if(s.wave===4){s.phase='won';s.score+=250*s.hull;return;}
    s.wave++;s.left=7+s.wave*2;s.wait=1.65;
    notice(s,['','','Armor incoming','Watch the spirals','Last wave'][s.wave],'sector');
  }
}
function draw(c,w,h,s,{now,reduced}){
  const t=reduced?0:s.phase==='ready'?now*.001:s.elapsed;
  rect(c,shade(c,0,h,'#163053','#146574','#268b87'),0,0,w,h);
  for(let i=0;i<270;i++){
    const x=w*hash(i),y=h*hash(i+110)+Math.sin(i+t*1.8)*2;
    rect(c,i%4?'#96ffed29':'#07315838',x,y,3+hash(i+9)*20,1.3);
  }
  c.save();place(c,view(w,h));c.translate(225,225);
  for(let i=0;i<24;i++){
    const [x,y]=bearing(i*2.2,250+hash(i)*105),r=25+hash(i+90)*48;
    oval(c,'#80ffdf55',x,y,r+10+3*Math.sin(t+i),r*.81);oval(c,'#ffe2a0',x,y,r,r*.7);
    oval(c,'#297269',x,y-4,r*.92,r*.63);
    for(let j=0;j<9;j++){
      const a=x+Math.cos(j)*r*.55,b=y-7+Math.sin(j)*r*.3;
      oval(c,'#0d4653',a,b+6,11,9);oval(c,j%2?'#569e61':'#8db560',a,b,11,9);
    }
  }
  for(let i=1;i<=4;i++)ring(c,'#cdfde73d',0,0,i*52,1);
  for(let i=0;i<60;i++)line(c,'#aeffde77',1,...bearing(i*tau/60,208),...bearing(i*tau/60,i%5?205:199));
  if(s.flash)ring(c,'#caffef',0,0,222*(1-s.flash/.6),3*s.flash);
  c.save();c.rotate(s.angle);
  poly(c,shade(c,-34,34,'#fff5b100','#fff5b144','#fff5b100'),0,0,215,-35,215,35);
  c.setLineDash([4,7]);line(c,'#fff6b7ba',1,0,0,210,0);c.setLineDash([]);c.restore();
  for(const b of s.bots){
    c.save();c.rotate(b.a);c.translate(b.r,0);
    const k=b.kind===1?1.18:1;c.scale(k,k);
    for(const d of [-1,1]){
      line(c,'#e0fff2aa',2,0,d*5,25+3*Math.sin(t*8+b.n),d*10);
      rect(c,'#172844',1,d*8-3,11,6);
    }
    poly(c,'#162338',-16,0,-3,-10,12,-6,12,6,-3,10);
    poly(c,b.hit?'#fffefa':['#ff7047','#e774ff','#ffd042'][b.kind],-14,0,-2,-8,9,-5,8,5,-2,8);
    rect(c,'#293954',-4,-4,8,8);oval(c,'#ffedab',-2,0,2.7);
    for(let j=0;j<b.hp-1;j++)rect(c,'#ffffff',4+j*3,-4,2,8);
    c.restore();
  }
  for(const p of s.shots){
    const [x,y]=bearing(p.a,p.r);glow(c,'#ffbc47',x,y,11);
    line(c,'#fffec9',4,x,y,...bearing(p.a,p.r-8));
  }
  oval(c,'#06304199',4,6,27);oval(c,'#dcb781',0,0,25);oval(c,'#28334b',0,0,21);
  ring(c,'#f5563b',0,0,15,6);oval(c,'#fffbd4',0,0,12);
  line(c,'#11243b',10,0,0,...bearing(s.angle,25));line(c,'#84ece1',5,0,0,...bearing(s.angle,26));
  oval(c,'#fff9db',0,0,7);glow(c,'#fff2ab99',0,0,16);
  sparks(c,s,4);c.restore();
  label(c,'WAVE '+s.wave+'/4',12,17,12,'#e1ffff','left');
  label(c,'HULL '+s.hull,w/2,17,12,'#ffdda7');
  label(c,s.cool?'SURGE '+Math.ceil(s.cool):'SURGE READY',w-10,17,11,'#afffea','right');
}
export default {create,step,draw,pointer,cancel:s=>{s.firing=false;},buttons:'LURB',boost:'Fire',up:'Surge',
  title:'Harbor Watch',opening:'Hold the lighthouse.',intro:'Blast the drones before they reach the beacon. Survive four waves, from scouts to armored ships and spiraling interceptors.',
  controls:'Drag to aim and fire. Or turn with ← → and hold Space to shoot. Up triggers a surge.',
  rules:'Lead moving targets. A striped hull takes three hits. Use Surge to push the fleet back once every seven seconds. Unbroken defenses earn a streak bonus. Easygoing slows the raid and adds hull.',
  stats:s=>[['Wave',s.wave+'/4'],['Drones',s.kills],['Score',s.score]],win:'Harbor secure.',loss:'Beacon down.'};
