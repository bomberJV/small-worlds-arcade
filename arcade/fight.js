import {base,advance,burst,sparks,notice,clamp,fit,place,poly,line,rect,oval,ring,glow,label,hash,shade,stars} from './paint.js';

const rivals=['Cinder','Violet','Sol'];
function frame(x,hp){return {x,hp,max:hp,cd:0,hit:0,attack:0,guard:false,heavy:false,wind:0,walk:0};}
function round(s){
  s.player=frame(157,s.easy?130:100);s.rival=frame(355,50+(s.easy?24:37)*s.round);
  s.charge=0;s.combo=0;s.clock=45;s.intent=1.1;s.moves=0;s.guardTime=0;
}
function create(difficulty){
  const s={...base('fight',difficulty),round:1,kos:0,hits:0,break:0};
  round(s);return s;
}
function strike(s,a,b,heavy){
  const hero=a===s.player,dir=hero?1:-1;
  a.cd=heavy?.68:.36;a.attack=.24;a.heavy=heavy;a.guard=false;
  if(Math.abs(a.x-b.x)>(heavy?128:101)){if(hero)s.combo=0;return;}
  // Later rivals armor their windup. Save a heavy strike or time a parry.
  if(hero&&b.wind>0&&s.round>1&&!s.easy){
    if(!heavy){
      a.cd=.39;
      burst(s,b.x-28,182,'#7cd8ff',8,105);
      s.events.push({type:'clack',text:''});return;
    }
    b.wind=0;b.cd=.63;s.intent=1;
  }
  const parry=b.guard&&s.guardTime<.25;
  const damage=parry?0:b.guard?2:hero?(heavy?30:10):(heavy?28:17);
  b.hit=b.guard?0:heavy?.29:.12;b.x+=dir*(parry?0:b.guard?6:heavy?39:14);
  b.hp=Math.max(0,b.hp-damage);
  if(parry){
    a.cd=1.2;a.hit=.55;s.charge=3;
    notice(s,'Parried · launch a heavy strike','perfect');
  }else if(hero){
    s.combo++;s.hits++;s.score+=damage*10+10*Math.min(s.combo,5);
    if(!heavy)s.charge=Math.min(s.charge+1,3);
  }else if(!b.guard){s.combo=0;s.charge=0;}
  s.events.push({type:'punch',text:''});
  burst(s,b.x-dir*21,187,b.guard?'#72fbff':'#ffe287',heavy?30:15,137);
}
function step(s,i,dt){
  if(s.phase!=='playing')return;
  advance(s,dt);
  if(s.break>0){s.break-=dt;if(s.break<=0){s.round++;round(s);}return;}
  const a=s.player,b=s.rival;s.clock-=dt;
  for(const f of [a,b])for(const key of ['hit','cd','attack'])f[key]=Math.max(0,f[key]-dt);
  a.guard=i.y<0&&!a.attack&&!a.hit;
  s.guardTime=a.guard?s.guardTime+dt:0;
  if(!a.hit){
    const dx=(i.x||0)*dt*(a.guard?72:165);a.x+=dx;a.walk+=dx*.058;
    if(!a.guard&&!a.cd){
      if(i.y>0&&s.charge===3){strike(s,a,b,true);s.charge=0;}
      else if(i.boost)strike(s,a,b,false);
    }
  }
  if(b.hp>0&&(!b.hit||b.wind>0)){
    s.intent-=dt;
    if(b.wind>0){
      if(s.round===3)b.x-=Math.max(0,Math.min(b.x-a.x-77,dt*81));
      b.wind=Math.max(0,b.wind-dt);
      if(!b.wind){strike(s,b,a,b.heavy);s.intent=(1.14-.18*s.round)*(s.easy?1.35:1);}
    }else if(!b.cd){
      const d=b.x-a.x;
      const move=d>87?1:s.intent>.45&&s.moves%3===1?-.65:0;
      const dx=dt*move*(70+s.round*15);b.x-=dx;b.walk+=dx*.064;
      if(d<104&&s.intent<=0){
        b.heavy=(++s.moves+s.round)%3===0;
        b.wind=(b.heavy?.78:.54)*(s.easy?1.45:1.1-s.round*.08);
      }
    }
  }
  a.x=clamp(a.x,35,405);b.x=clamp(b.x,95,465);
  if(b.x-a.x<60){
    const mid=(a.x+b.x)/2;a.x=mid-30;b.x=mid+30;
  }
  if(!b.hp){
    s.kos++;s.score+=Math.max(0,Math.round(s.clock*8))+a.hp;
    if(s.round===3)s.phase='won';
    else {s.break=1.3;notice(s,'Knockout · '+rivals[s.round]+' next','sector');}
  }else if(!a.hp||s.clock<=0)s.phase='lost';
}
function robot(c,f,dir,t,tint){
  c.save();c.translate(f.x,256);c.scale(dir,1);
  oval(c,'#190f2a96',0,0,53,8);
  if(!f.hp)c.rotate(-1.28);
  const metal='#242136',lit=f.hit?'#ffffff':tint;
  const limb=(a,b,d,e,g,h,color)=>{
    line(c,metal,16,a,b,d,e,g,h);line(c,color,10,a,b,d,e,g,h);
    oval(c,metal,d,e,8);oval(c,'#9c9bb0',d,e,4);
    line(c,'#ffffff77',2,d,e-3,g,h-3);
  };
  const stride=Math.sin(f.walk)*7;
  for(const side of [-1,1]){
    const foot=side*(27+stride);
    limb(0,-39,11+side*15,-24,foot,-5,side<0?'#666381':lit);
    rect(c,metal,foot-9,-8,25,10);rect(c,lit,foot-8,-9,21,6);
  }
  const reach=Math.sin(f.attack/.24*Math.PI),bow=f.guard?9:f.wind?-9:f.hit?-8:reach*11;
  c.translate(bow,Math.sin(t*5+f.x*.01)*1.5+(f.guard?7:0));
  limb(4,-77,22,-59,31,-79,'#59587a');oval(c,metal,32,-79,12);
  poly(c,metal,-25,-83,13,-83,24,-68,11,-35,-14,-35,-23,-62);
  poly(c,lit,-22,-82,10,-82,19,-67,9,-52,-12,-55,-19,-70);
  poly(c,'#ffffff77',-22,-82,10,-82,14,-76,-19,-75);
  rect(c,'#403652',-12,-49,25,5);
  oval(c,metal,1,-69,9);oval(c,'#f3ffda',1,-69,5);
  rect(c,metal,-15,-113,37,31);rect(c,lit,-13,-111,33,16);
  rect(c,'#e4faff',-11,-111,27,3);rect(c,'#0e1024',-6,-103,30,13);
  rect(c,f.wind?'#ff563f':'#89fff5',1,-100,21,5);oval(c,metal,-12,-96,7);oval(c,lit,-12,-96,4);
  const hand=f.guard?24:f.wind?-26:18+reach*(f.heavy?70:49),y=f.guard?-97:-72-reach*7;
  limb(-17,-73,hand*.4-14,-52-reach*19,hand,y,lit);
  oval(c,metal,hand,y,16);oval(c,lit,hand,y,13);rect(c,'#ffffffaa',hand-7,y-10,13,4);
  if(f.guard)ring(c,'#69f6ff',1,-74,46,4,-1.27,1.2);
  if(f.wind||f.heavy&&reach)glow(c,'#ffb64ccd',hand,y,32);
  if(f.wind)label(c,'!',0,-126,24,'#ffdc71');
  c.restore();
}
function draw(c,w,h,s,{now,reduced}){
  const t=reduced?0:s.phase==='ready'?now*.001:s.elapsed;
  const hue=['#f78667','#b88cf7','#fcbd52'][s.round-1];
  rect(c,shade(c,0,h,'#16152e','#623362',hue),0,0,w,h);stars(c,w,h*.52,82);
  const f=fit(w,h,500,308),y=f.y+229*f.k;
  glow(c,hue,w*.56,y-h*.38,h*.37);oval(c,'#ffe09a',w*.56,y-h*.38,h*.16);
  for(let j=0;j<2;j++)for(let i=0;i<43;i++){
    const x=w/40*i-j*w/67,height=(.12+hash(j*80+i)*.28)*h;
    rect(c,j?'#27203d':'#543255',x,y-height,w/30,height+1);
    for(let k=1;k<10;k++)if(hash(i+k*12)>.44)rect(c,j?'#69ecde':'#f8989a',x+3,y-height+7*k,w*.013,2);
  }
  rect(c,shade(c,y,h,'#5d4775','#171431'),0,y,w,h-y);
  for(let i=-12;i<=12;i++)line(c,'#e68be066',1,w/2+i*w/16,y,w/2+i*w/8,h);
  for(let i=0;i<=5;i++)rect(c,'#df9df584',0,y+(h-y)*(i/5)**2,w,1);
  for(const n of [0,1,2])rect(c,n===0?'#f7bd91':'#231a38',0,y-(20+n*14)*f.k,w,3*f.k);
  c.save();place(c,f);
  robot(c,s.rival,-1,t,hue);robot(c,s.player,1,t,'#43d6bd');sparks(c,s,5);
  for(let i=0;i<3;i++)rect(c,s.charge>i?'#fbe371':'#827096',16+i*25,42,22,5);
  if(s.charge===3)label(c,'HEAVY',98,49,11,'#ffea92','left');
  for(const [p,name,x,d,col] of [[s.player,'JADE',16,1,'#72ffe3'],[s.rival,rivals[s.round-1].toUpperCase(),484,-1,hue]]){
    label(c,name,x,20,14,'#fffbea',d===1?'left':'right');
    rect(c,'#191226',x,26,d*198,11);rect(c,col,x,26,d*198*p.hp/p.max,11);
  }
  label(c,Math.ceil(Math.max(0,s.clock)),250,33,23);
  if(s.rival.wind>0&&s.round>1&&!s.easy)label(c,'GUARD OR HEAVY',482,55,12,'#ffdd77','right');
  label(c,'BOUT 0'+s.round+' / 03',250,294,14,'#f6daff');
  c.restore();
}
export default {create,step,draw,buttons:'LUDRB',boost:'Punch',up:'Heavy',down:'Guard',
  title:'Alloy Ring',opening:'Gloves up.',intro:'Box three rooftop robots. Step into reach, watch for the glowing glove and counter before the bell.',
  controls:'Left and right to move. Hold Space to punch, down to guard, up for a charged strike.',
  rules:'Land three punches to charge Heavy. Block just before impact to stun your rival and fill the meter instantly. A long guard lets some damage through. The last two rivals on regular pace deflect light punches while winding up. A heavy hit breaks their guard. You have 45 seconds per bout. Easygoing adds health and longer tells.',
  stats:s=>[['Bout',s.round+'/3'],['Hits',s.hits],['Score',s.score]],win:'Rooftop champion.',loss:'Down for the count.'};
