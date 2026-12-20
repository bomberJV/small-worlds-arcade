import {base,advance,notice,clamp,fit,place,local,rect,poly,oval,ring,line,glow,shade,label,tau,stars} from './paint.js';

// Each bend is a square in a six-column board. A solved optical path defines
// the relay positions and the spaces where decoys can safely be added.
const plans=[
  [4,41,11],
  [1,12,42,44,24],
  [3,30,10,14,44],
  [5,51,21,23,43,45,5],
  [2,24,4,1,41,45,35],
  [0,5,25,21,51,54,44],
  [4,42,2,0,30,35,55,53,13],
  [1,14,54,50,30,33,3,5,25,21,41]
];
const unit=54;
const view=(w,h)=>fit(w,h,412,350,26,8);
const point=id=>[71+id%10*unit,40+Math.floor(id/10)*unit];
function trace(s){
  let x=-1,y=s.source,dx=1,dy=0;
  const rays=[[17,y*unit+40]],seen=new Set(),lit=new Set();
  while(true){
    x+=dx;y+=dy;
    rays.push([71+x*unit,40+y*unit]);
    if(x<0||y<0||x>5||y>5)break;
    const id=y*10+x,dir=id+','+dx+','+dy;
    if(seen.has(dir)||s.rocks.includes(id))break;
    seen.add(dir);lit.add(id);
    if(s.mirrors[id])[dx,dy]=[dy*s.mirrors[id],dx*s.mirrors[id]];
  }
  s.rays=rays;s.lit=lit;
  return x===6&&y===s.target&&s.relays.every(id=>lit.has(id));
}
function board(s){
  const [source,...bends]=plans[s.cleared],target=Math.floor(bends.at(-1)/10);
  const mirrors={},path=new Set();
  let x=-1,y=source,dx=1,dy=0;
  for(const id of [...bends,target*10+6]){
    const a=id%10,b=Math.floor(id/10),u=Math.sign(a-x),v=Math.sign(b-y);
    if(x>=0)mirrors[y*10+x]=dx*v+dy*u;
    dx=u;dy=v;
    for(let k=0;k<Math.abs(x-a)+Math.abs(y-b);k++) {
      if(x+k*u>=0)path.add((y+k*v)*10+x+k*u);
    }
    x=a;y=b;
  }
  const spaces=[...path].filter(id=>!mirrors[id]),free=[];
  for(let i=0;i<36;i++){
    const n=10*(i%6)+Math.floor(i/6);
    if(!path.has(n))free.push(n);
  }
  const relays=[spaces[Math.floor(spaces.length*.5)]];
  if(s.cleared>1)relays.push(spaces.at(-1));
  if(s.cleared>4)relays.push(spaces[0]);
  const solution={...mirrors};
  for(const id of bends)if(id===bends[0]||(id+s.cleared)%3!==1)mirrors[id]*=-1;
  for(let i=0;i<Math.min(s.cleared,free.length);i++)mirrors[free.pop()]=i%2?-1:1;
  Object.assign(s,{source,target,mirrors,solution,relays:[...new Set(relays)],rocks:free.slice(0,s.cleared),cursor:bends[0],turns:0});
  trace(s);
}
function create(difficulty){
  const s={...base('prism',difficulty),cleared:0,moves:0,delay:0};
  board(s);return s;
}
export function rotate(s,id){
  if(s.phase!=='playing'||s.delay>0||!s.mirrors[id])return;
  s.cursor=id;s.mirrors[id]*=-1;s.turns++;s.moves++;
  if(trace(s)){
    s.cleared++;s.score+=Math.max(100,500-s.turns*15);
    notice(s,'Circuit complete · '+s.cleared+'/8','perfect');
    if(s.cleared===plans.length)s.phase='won';
    else s.delay=.87;
  }else s.events.push({type:'flip',text:''});
}
function pointer(s,type,p){
  if(type!=='down')return;
  const {x,y}=local(p,view(p.w,p.h)),i=Math.round((x-71)/unit),j=Math.round((y-40)/unit);
  if(i>=0&&i<6&&j>=0&&j<6)rotate(s,j*10+i);
}
function step(s,i,dt){
  if(s.phase!=='playing')return;
  advance(s,dt);
  if(s.delay>0){s.delay-=dt;if(s.delay<=0)board(s);return;}
  const dx=i.x||0,dy=-(i.y||0),pressed=dx||dy;
  if(pressed&&(!s.held||s.elapsed>=s.next)){
    s.cursor=clamp(s.cursor%10+dx,0,5)+10*clamp(Math.floor(s.cursor/10)+dy,0,5);
    s.next=s.elapsed+(s.held?.14:.36);
  }
  if(i.boost&&!s.down)rotate(s,s.cursor);
  s.held=pressed;s.down=i.boost;
}
function draw(c,w,h,s,{now,reduced}){
  rect(c,shade(c,0,h,'#101631','#212956','#091c31'),0,0,w,h);stars(c,w,h,70);
  const gold='#ffdc85',blue='#72fff1',pink='#f9aff6',t=reduced?0:now*.002;
  c.save();place(c,view(w,h));
  rect(c,'#826242',40,9,332,332);rect(c,'#111931',42,11,328,328);
  for(let j=0;j<6;j++)for(let i=0;i<6;i++){
    const id=j*10+i,[x,y]=point(id);
    rect(c,id===s.cursor?gold:'#48527d',x-26,y-26,52,52);
    rect(c,(i+j)%2?'#1e2e4c':'#203756',x-24,y-24,48,48);
    if(s.rocks.includes(id)){
      rect(c,'#0c172c',x-20,y-20,40,40);
      for(const d of [-1,1])line(c,'#5f506f',4,x-11,y-11*d,x+11,y+11*d);
    }
    if(s.relays.includes(id)){
      const color=s.lit.has(id)?blue:pink;
      ring(c,color,x,y,13,2);poly(c,color,x-7,y,x,y-11,x+7,y,x,y+11);
      glow(c,color+'6a',x,y,23);
    }
    if(s.mirrors[id]){
      const m=s.mirrors[id];
      oval(c,'#19243e',x,y,20);ring(c,'#c99f60',x,y,21,1.6);
      line(c,'#5677a7',10,x-15,y-15*m,x+15,y+15*m);
      line(c,'#d7fbff',5,x-15,y-15*m,x+15,y+15*m);
      if(s.easy&&s.solution[id]&&s.solution[id]!==m)ring(c,pink,x,y,23,3);
    }
  }
  const route=s.rays.flat();
  line(c,'#61fcff30',15,...route);line(c,'#1cffff77',7,...route);line(c,'#edfffd',2,...route);
  for(const [x,y] of [s.rays[0],[395,40+s.target*54]]){
    glow(c,x===17?blue:gold,x,y,27);ring(c,x===17?blue:gold,x,y,13,4);
    ring(c,'#ffffff',x,y,8,3,t,t+tau*.67);
  }
  c.restore();
  label(c,'CIRCUIT '+Math.min(s.cleared+1,8)+'/8',11,21,12,gold,'left');
  label(c,'RELAYS '+s.relays.filter(id=>s.lit.has(id)).length+'/'+s.relays.length,w-11,21,12,blue,'right');
}
export default {create,step,draw,pointer,buttons:'LUDRB',boost:'Flip',title:'Prism Relay',opening:'Bend the light.',
  intro:'Turn the mirrors to light every diamond and reach the gold receiver. Eight circuits, no clock.',
  controls:'Tap a mirror to flip it. Or move the cursor with arrows and press Space.',
  rules:'Each mirror bends light by a quarter turn. Crosses stop the beam. Later boards have decoy mirrors and paths that cross themselves. Fewer moves score higher. Easygoing marks a solution in pink.',
  stats:s=>[['Boards',s.cleared+'/8'],['Moves',s.moves],['Score',s.score]],win:'All circuits lit.',loss:'Circuit open.'};
