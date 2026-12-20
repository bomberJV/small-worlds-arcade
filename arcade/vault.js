import {base,advance,burst,sparks,notice,clamp,fit,place,rect,line,poly,oval,ring,glow,shade,label,tau,hash} from './paint.js';

// Horizontal position, deck height, width, feature and optional vertical travel.
const levels=[
  [[0,252,174],[230,222,122,'key'],[411,174,119],[589,206,126,'flag'],[793,174,115,'key'],[969,225,91],[1135,176,170,'gate']],
  [[0,244,151],[215,200,105,'key'],[403,182,98,'lift',37],[563,138,115,'flag'],[757,198,135,'saw'],[966,144,98,'key'],[1151,187,95,'lift',35],[1315,155,146,'gate']],
  [[0,245,140],[212,203,87,'lift',25],[394,171,114,'key'],[584,214,146,'saw'],[812,158,123,'flag'],[1018,194,85,'lift',39],[1196,142,100,'key'],[1405,192,132,'saw'],[1615,151,147,'gate']]
];
const height=(p,t)=>p.y+(p.amp||0)*Math.sin(t*1.75);
function spawn(s){
  s.x=s.flag.x+38;s.y=s.flag.y;s.vx=0;s.vy=0;s.deck=s.flag;s.grace=.11;s.air=true;s.buffer=0;
}
function load(s){
  s.keys=0;s.platforms=levels[s.level-1].map(([x,y,w,type,amp])=>({x,y,w,type,amp}));
  s.flag=s.platforms[0];s.camera=0;spawn(s);
}
function create(difficulty){
  const s={...base('vault',difficulty),level:1,lives:difficulty==='relaxed'?8:4};
  load(s);return s;
}
function jump(s){s.buffer=.14;}
function step(s,i,dt){
  if(s.phase!=='playing')return;
  advance(s,dt);
  if(i.boost&&!s.held)jump(s);
  s.held=i.boost;
  const vx=(i.x||0)*211;
  s.vx+=clamp(vx-s.vx,-dt*1480,dt*1480);
  if(s.deck){s.y=height(s.deck,s.elapsed);s.grace=.11;s.air=true;}
  if(s.buffer>0&&(s.grace>0||s.air)){
    if(s.grace<=0){s.air=false;burst(s,s.x,s.y,'#ffde85',12,83);}
    s.vy=s.easy?-407:-377;s.deck=null;s.buffer=0;s.grace=0;
    s.events.push({type:'hop',text:''});
  }
  const prev=s.y;
  s.grace-=dt;s.buffer-=dt;
  s.x=clamp(s.x+s.vx*dt,10,s.platforms.at(-1).x+135);
  s.vy+=943*dt;s.y+=s.vy*dt;s.deck=null;
  for(const p of s.platforms){
    if(s.x<p.x-6||s.x>p.x+p.w+6)continue;
    const y=height(p,s.elapsed),cx=p.x+p.w*.5;
    if(s.vy>=0&&prev<=height(p,s.elapsed-dt)+2&&s.y>=y-.5){
      s.y=y;s.vy=0;s.deck=p;
    }
    if(p.type==='key'&&!p.taken&&Math.hypot(s.x-cx,s.y-y+20)<43){
      p.taken=true;s.keys++;s.score+=220;burst(s,cx,y-34,'#ffdb70',17,83);
      notice(s,s.keys===2?'Gate unlocked':'First key · one to go','pickup');
    }
    if(p.type==='flag'&&p===s.deck&&s.flag!==p){s.flag=p;notice(s,'Checkpoint lit','perfect');}
    if(p.type==='saw'&&Math.hypot(s.x-cx,s.y-y+2)<(s.easy?19:26))s.y=375;
    if(p.type==='gate'&&p===s.deck&&Math.abs(s.x-cx)<30&&s.keys===2){
      s.score+=350+s.lives*25;
      if(s.level===3){s.phase='won';return;}
      s.level++;load(s);notice(s,'Vault '+s.level+'/3','sector');return;
    }
  }
  if(s.y>309){
    s.lives--;notice(s,'Into the embers','miss');
    if(!s.lives){s.phase='lost';return;}
    spawn(s);
  }
  s.camera=clamp(s.x-145,0,s.platforms.at(-1).x-329);
}
function wheel(c,x,y,r,t,col){
  c.save();c.translate(x,y);c.rotate(t);ring(c,col,0,0,r*.76,r*.18);
  for(let i=0;i<12;i++){c.rotate(tau/12);rect(c,col,-r*.095,r*.72,r*.19,r*.32);if(i%2)rect(c,col,-r*.07,0,r*.14,r*.76);}
  oval(c,col,0,0,r*.23);c.restore();
}
function draw(c,w,h,s,{now,reduced}){
  const t=reduced?0:s.phase==='ready'?now*.001:s.elapsed;
  rect(c,shade(c,0,h,'#18142e','#783954','#ff8645'),0,0,w,h);
  const f=fit(w,h,488,322);c.save();place(c,f);
  c.translate(0,Math.max(0,78-s.y));
  const lo=-f.x/f.k,hi=488-lo;
  for(let j=0;j<2;j++){
    for(let i=-4;i<24;i++){
      const x=i*103-s.camera*(.16+j*.25),y=90+hash(i+33*j)*105;
      const col=j?'#38213b':'#522843';
      rect(c,col,x,y,66,360-y);rect(c,col,x+26,y-88,18,91);
      for(let k=0;k<4;k++)rect(c,'#ffac59bb',x+4+k*16,y+15,7,18);
      line(c,col,7,x+33,y-30,x+33,y-54,x+73,y-54,x+73,y+22);
      if(j&&!(i%2))wheel(c,x+77,y-38,45,t*.42,'#281b35');
    }
  }
  rect(c,'#df4730',lo,300,hi-lo,300);rect(c,'#ffcc5c',lo,299,hi-lo,6);
  for(let i=0;i<77;i++){
    const x=lo+hash(i)*(hi-lo),y=302-((hash(7*i)*173+t*29)%173);
    oval(c,'#ffbc599c',x,y,1.4);oval(c,'#ffb64d',x,305+Math.sin(i+t*3)*4,12,4);
  }
  c.translate(-s.camera,0);
  for(const p of s.platforms){
    const y=height(p,s.elapsed),x=p.x,cx=x+p.w/2;
    if(x>s.camera+hi||x+p.w<s.camera+lo)continue;
    if(p.amp)for(const d of [-1,1])line(c,'#c09678',2,cx+31*d,-80,cx+31*d,y);
    rect(c,'#19172d',x,y,p.w,22);rect(c,'#81506a',x,y+5,p.w,10);rect(c,p.amp?'#64ebdf':'#ffba64',x,y,p.w,4);
    for(let i=6;i<p.w-2;i+=17)oval(c,'#40223f',x+i,y+10,3);
    if(p.type==='key'&&!p.taken){
      const a=y-40+3*Math.sin(t*3);
      glow(c,'#ffd649a0',cx,a,28);ring(c,'#ffed8b',cx-6,a,7,4);line(c,'#ffed8b',4,cx,a,cx+14,a,cx+14,a+7);
    }
    if(p.type==='saw')wheel(c,cx,y-5,21,t*4,'#f06561');
    if(p.type==='flag'){rect(c,'#fef5d4',cx-2,y-65,4,65);poly(c,s.flag===p?'#63ffcd':'#ea5679',cx,y-65,cx+29,y-55,cx,y-43);}
    if(p.type==='gate'){
      rect(c,'#2a2034',cx-28,y-72,56,72);rect(c,s.keys===2?'#4cdcc9':'#692e51',cx-20,y-65,40,65);
      label(c,s.keys+'/2',cx,y-32,14);
    }
  }
  const x=s.x,y=s.y,run=s.deck?Math.sin(s.x*.14)*5:6;
  oval(c,'#210e2790',x,y,14,3);
  for(const d of [-1,1])rect(c,'#efdca6',x+d*run-3,y-14,7,14);
  poly(c,'#ff604c',x,y-28,x-21-s.vx*.05,y-40+Math.sin(t*9)*3,x-18,y-26,x,y-19);
  rect(c,'#48b6b3',x-10,y-26,20,18);rect(c,'#ff824a',x-12,y-42,24,20);
  rect(c,'#281931',x-10,y-37,20,11);
  for(const d of [-1,1])rect(c,'#91fff2',x+d*4-1+Math.sign(s.vx)*2,y-35,3,6);
  sparks(c,s,4);c.restore();
  label(c,'VAULT '+s.level+'/3',10,19,13,'#ffdd97','left');label(c,'KEYS '+s.keys+'/2',w*.5,19,13);
  label(c,'LIVES '+s.lives,w-10,19,13,'#ffd7b3','right');
}
export default {create,step,draw,pointer:(s,k)=>{if(k==='down')jump(s);},buttons:'LRB',boost:'Jump',
  title:'Ember Vault',opening:'Stay above the fire.',intro:'Collect both brass keys, light the checkpoint flag and reach the gate. Cross three foundries with rising lifts and spinning saws.',
  controls:'Move left and right. Tap the scene or press Space to jump. Jump again in midair.',
  rules:'The flag saves your position and collected keys survive a fall. Backtrack if you miss a key. Easygoing gives you a higher jump, more lives and smaller hazards.',
  stats:s=>[['Vault',s.level+'/3'],['Keys',s.keys+'/2'],['Score',s.score]],win:'Into daylight.',loss:'Out of lives.'};
