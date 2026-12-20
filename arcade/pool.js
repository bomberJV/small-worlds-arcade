import {base,advance,notice,burst,sparks,clamp,fit,place,local,shade,oval,glow,ring,line,rect,label,hash} from './paint.js';

const colors=['#fff9e4','#ffca35','#3282ed','#ee423c','#9949d6','#ff802e','#4fc358'];
const holes=[[0,0],[280,-4],[560,0],[0,280],[280,284],[560,280]];
const racks=[[[280,61],[428,214]],[[90,65],[385,54],[332,217],[492,230]],[[375,140],[398,127],[398,153],[421,114],[421,140],[421,166]]];
function rack(s){
  s.balls=[[137,140],...racks[s.rack-1]].map(([x,y],n)=>({x,y,n,vx:0,vy:0,out:false}));
  s.shots=(s.easy?12:7)+(s.rack-1)*4;s.angle=s.rack===1?-.44:0;s.power=.52;s.moving=false;s.scratch=false;
}
function create(difficulty){
  const s={...base('pool',difficulty),rack:1,potted:0,streak:0};
  rack(s);return s;
}
const portrait=(w,h)=>h>w+36;
function layout(w,h){
  const turn=portrait(w,h),f=fit(w,h,turn?340:620,turn?620:340,25,13);
  return {...f,turn};
}
function tablePoint(p){
  const f=layout(p.w,p.h),{x,y}=local(p,f);
  return f.turn?{x:y-30,y:310-x}:{x:x-30,y:y-30};
}
export function shoot(s){
  if(s.moving||s.phase!=='playing'||s.shots<=0)return;
  const b=s.balls[0],v=140+720*s.power;
  b.vx=v*Math.cos(s.angle);b.vy=v*Math.sin(s.angle);
  s.shots--;s.moving=true;s.scratch=false;s.streak=0;s.events.push({type:'clack',text:''});
}
function pointer(s,type,p){
  const q=tablePoint(p);
  if(s.moving)return;
  if(type==='down'){s.drag=q;return;}
  if(!s.drag)return;
  const dx=s.drag.x-q.x,dy=s.drag.y-q.y,d=Math.hypot(dx,dy);
  if(d>=7){s.angle=Math.atan2(dy,dx);s.power=clamp(d/135,0,1);}
  if(type==='up'){
    s.drag=null;
    if(d>=7)shoot(s);
    else s.angle=Math.atan2(q.y-s.balls[0].y,q.x-s.balls[0].x);
  }
}
function pocket(s,b){
  b.out=true;burst(s,b.x,b.y,colors[b.n],17,94);
  if(b.n){
    s.score+=200*++s.streak;s.potted++;notice(s,'Ball '+b.n+' · +'+200*s.streak,'perfect');
  }else{
    s.scratch=true;s.shots=Math.max(0,s.shots-1);notice(s,'Scratch · one shot lost','miss');
  }
}
function tick(s,dt){
  const active=s.balls.filter(b=>!b.out);
  for(const b of active){
    b.x+=dt*b.vx;b.y+=dt*b.vy;
    if(holes.some(([x,y])=>Math.hypot(b.x-x,b.y-y)<(s.easy?23:18))){
      pocket(s,b);continue;
    }
    for(const [k,v,m] of [['x','vx',560],['y','vy',280]]){
      if(b[k]<12||b[k]>m-12){
        b[k]=clamp(b[k],12,m-12);b[v]*=-.82;
      }
    }
    const speed=Math.hypot(b.vx,b.vy),factor=Math.max(0,1-dt*(.42+122/(speed||1)));
    b.vx*=factor;b.vy*=factor;
  }
  for(const a of active)for(const b of active){
    if(b.n<=a.n||a.out||b.out)continue;
    const vx=b.x-a.x,vy=b.y-a.y,d=Math.hypot(vx,vy);
    if(d>=24||!d)continue;
    const x=vx/d,y=vy/d,force=((a.vx-b.vx)*x+(a.vy-b.vy)*y)*.985;
    const gap=(24-d)/2;
    a.x-=x*gap;a.y-=y*gap;b.x+=x*gap;b.y+=y*gap;
    if(force<=0)continue;
    a.vx-=x*force;a.vy-=y*force;b.vx+=x*force;b.vy+=y*force;
    if(force>85)s.events.push({type:'clack',text:''});
  }
}
function step(s,i,dt){
  if(s.phase!=='playing')return;
  advance(s,dt);
  if(!s.moving){
    s.angle+=(i.x||0)*dt*(i.y<0?.19:1.1);
    if(!i.x)s.power=clamp(s.power+(i.y||0)*dt*.71,0,1);
    if(i.boost&&!s.held)shoot(s);
  }
  s.held=i.boost;
  if(!s.moving)return;
  tick(s,dt*.5);tick(s,dt*.5);
  if(s.balls.some(b=>!b.out&&Math.hypot(b.vx,b.vy)>.5))return;
  s.moving=false;
  if(s.balls.every(b=>!b.n||b.out)){
    s.score+=s.shots*40;
    if(s.rack===3)s.phase='won';
    else {s.rack++;rack(s);notice(s,'Rack '+s.rack+' · fresh shots','sector');}
  }else if(!s.shots)s.phase='lost';
  else if(s.scratch){
    const b=s.balls[0];
    b.out=false;b.vx=b.vy=0;
    for(let j=0;j<9;j++){
      b.x=137;b.y=140+26*(j%2?1:-1)*Math.ceil(j/2);
      if(s.balls.slice(1).every(a=>a.out||Math.hypot(a.x-b.x,a.y-b.y)>25))break;
    }
  }
}
function guide(c,s){
  const b=s.balls[0],dx=Math.cos(s.angle),dy=Math.sin(s.angle);
  let x=b.x,y=b.y,hit;
  for(let k=0;k<640;k++){
    x+=dx;y+=dy;
    hit=s.balls.find(a=>a.n&&!a.out&&Math.hypot(x-a.x,y-a.y)<=24);
    if(hit||x<=12||x>=548||y<=12||y>=268)break;
  }
  c.setLineDash([6,6]);line(c,'#fffbe6b3',2,b.x,b.y,x,y);c.setLineDash([]);
  ring(c,'#fffbe6ab',x,y,12,1.6);
  if(hit){
    const k=s.easy?9:3;line(c,'#ffd56f',2,hit.x,hit.y,hit.x+k*(hit.x-x),hit.y+k*(hit.y-y));
  }
  c.save();c.translate(b.x,b.y);c.rotate(s.angle);
  const tip=-18-34*s.power;
  rect(c,'#4d201d',tip-200,-4,200,8);rect(c,'#dfb174',tip-140,-3,140,6);rect(c,'#fffde4',tip-7,-3,7,6);
  c.restore();
}
function draw(c,w,h,s){
  rect(c,shade(c,0,h,'#130e21','#362335','#171322'),0,0,w,h);
  const f=layout(w,h);
  c.save();place(c,f);
  if(f.turn){c.translate(340,0);c.rotate(Math.PI/2);}
  c.translate(30,30);
  rect(c,'#402323',-29,-29,618,338);rect(c,'#be854c',-26,-26,612,332);
  rect(c,'#773f2d',-23,-23,606,326);rect(c,'#123f39',-12,-12,584,304);
  rect(c,shade(c,0,280,'#13655b','#198369','#106453'),0,0,560,280);
  for(let j=0;j<275;j++)oval(c,'#e3fac119',hash(j)*560,hash(280+j)*280,.85);
  for(const d of [-1,1]){
    for(let j=1;j<8;j++)if(j!==4)oval(c,'#ffe9be',j*70,140+d*158,2.2);
    for(let j=1;j<4;j++)oval(c,'#ffe9be',280+d*298,j*70,2.2);
  }
  line(c,'#e7eebf53',1,137,0,137,280);ring(c,'#e7eebf53',137,140,48,1,Math.PI*.5,Math.PI*1.5);
  for(const [x,y] of holes){
    const r=s.easy?23:18;
    oval(c,'#b78243',x,y,r+3);oval(c,'#0c101a',x,y,r);ring(c,'#000000',x,y,r-3,3);
  }
  if(!s.moving)guide(c,s);
  for(const b of s.balls)if(!b.out){
    const {x,y,n}=b;
    oval(c,'#001b2191',x+3,y+5,12);oval(c,colors[n],x,y,12);
    glow(c,'#ffffff90',x-4,y-5,10);oval(c,'#ffffed',x-5,y-6,2.5);
    ring(c,'#1b10244d',x,y,11,2);
    if(n){
      c.save();c.translate(x,y);if(f.turn)c.rotate(-Math.PI/2);
      oval(c,'#fffbe6',1,1,6);label(c,n,1,4,9,'#15122a');c.restore();
    }
  }
  sparks(c,s,5);c.restore();
  label(c,'RACK 0'+s.rack,10,18,12,'#fff3bf','left');
  label(c,s.shots+' SHOTS',w-10,18,12,'#fff3bf','right');
  rect(c,'#5f4451',w*.37,10,w*.26,6);rect(c,'#ffcd6c',w*.37,10,w*.26*s.power,6);
}
export default {create,step,draw,pointer,cancel:s=>{s.drag=null;s.held=false;},buttons:'LUDRB',boost:'Shoot',up:'Power +',down:'Power −',
  title:'Corner Pocket',opening:'Call your shot.',intro:'Clear three racks before you run out of shots. Sink several balls in one stroke to build a multiplier.',
  controls:'Pull back anywhere and release to shoot. Or turn with left and right, set power with up and down, and press Space.',
  rules:'The dotted line shows your cue path. Gold shows the target’s direction. Tap to aim without shooting. Hold down while turning for fine aim. Scratching costs an extra shot. Easygoing has wider pockets and more shots.',
  stats:s=>[['Rack',s.rack+'/3'],['Potted',s.potted],['Score',s.score]],win:'Table cleared.',loss:'Out of shots.'};
