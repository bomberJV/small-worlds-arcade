import {base,advance,notice,clamp,hash,wave,poly,line,rect,oval,label,shade,ridge,glow} from './paint.js';

const stages=['Copper Ridge','Pine Vale','Midnight Pass'];
const paint=['#e85543','#4ab9ad','#ffd456','#6d87d6','#e4dacc'];
const bend=z=>.64*Math.sin(z/87)+.33*Math.sin(z/37);
function create(difficulty){
  const s={...base('pass',difficulty),leg:0,clock:difficulty==='relaxed'?28:24,x:0,v:30,z:0,
    boost:1,impact:0,passes:0,chain:0,traffic:[],steer:0};
  for(let n=0;n<48;n++){
    const lane=n===0?.55:(Math.floor(hash(n+3)*3)-1)*.6;
    s.traffic.push({x:lane,z:43+n*63,speed:14+hash(n*7)*7,col:paint[1+n%4]});
  }
  return s;
}
function pointer(s,type,p){s.target=type==='up'?null:clamp((p.x/p.w-.5)*2.6,-1.1,1.1);}
function step(s,i,dt){
  if(s.phase!=='playing')return;
  advance(s,dt);s.clock-=dt;s.impact=Math.max(0,s.impact-dt);
  const turn=bend(s.z);
  s.steer=s.target!=null?clamp((s.target-s.x)*8,-1,1):i.x||0;
  const turbo=i.boost&&s.boost>0;s.turbo=turbo;
  if(turbo)s.boost=Math.max(0,s.boost-dt*.34);
  s.x=clamp(s.x+dt*(s.steer*1.64-turn*s.v*.013*(s.easy?.68:1)),-1.19,1.19);
  const goal=i.y<0?19:Math.abs(s.x)>.96?24:turbo?65:48;
  s.v+=clamp(goal-s.v,-dt*34,dt*14);
  s.z+=dt*s.v;
  for(const b of s.traffic){
    b.z+=dt*b.speed;
    const d=b.z-s.z,gap=Math.abs(b.x-s.x);
    if(b.done)continue;
    if(Math.abs(d)<3.5&&gap<.275){
      b.done=true;s.v*=.49;s.chain=0;s.impact=.4;notice(s,'Contact · speed lost','impact');
    }else if(d< -3.5){
      b.done=true;s.chain++;s.passes++;
      const near=gap<.43;s.boost=Math.min(1,s.boost+(near?.4:.13));
      s.score+=(near?200:75)+10*Math.min(8,s.chain);
      if(near)notice(s,'Close pass · +40% boost','perfect');
    }
  }
  if(s.z>=880*(s.leg+1)){
    s.score+=Math.ceil(Math.max(s.clock,0)*22)+400;
    if(s.leg===2){s.phase='won';return;}
    s.clock+=s.easy?22:20;s.leg++;notice(s,stages[s.leg]+' · time added','sector');
  }
  if(s.clock<=0)s.phase='lost';
}
function car(c,x,y,r,col,lean,boost){
  c.save();c.translate(x,y);c.scale(r,r);c.rotate(lean);
  oval(c,'#211b34a1',0,-.015,1.19,.17);
  for(const d of [-1,1]){
    rect(c,'#1a1a29',d*.8-.16,-.48,.32,.51);
    if(boost)poly(c,'#88eaff',d*.6-.09,-.16,d*.6+.1,-.16,d*.6,.47);
  }
  poly(c,col,-1,-.2,-1,-.6,-.61,-1.08,.61,-1.08,1,-.6,1,-.2);
  poly(c,'#273048',-.8,-.64,-.54,-1,.54,-1,.8,-.64);
  poly(c,'#97d6df85',-.78,-.67,-.53,-.98,.3,-.98,-.2,-.67);
  rect(c,'#ffddae',-1,-.63,2,.065);rect(c,'#352839',-.98,-.25,1.96,.14);
  rect(c,'#f9e3b8',-.21,-.34,.42,.15);
  for(const d of [-1,1]){
    rect(c,'#942539',d*.69-.24,-.52,.48,.2);
    rect(c,'#ff9975',d*.69-.2,-.49,.4,.1);
    oval(c,'#121523',d*.62,-.15,.1,.07);
  }
  c.restore();
}
function draw(c,w,h,s,{reduced}){
  const horizon=h*.38,low=h*.87,road=Math.min(w*.61,h*1.15),turn=bend(s.z);
  const light=['#ffae70','#8ee0d4','#bb7aca'][s.leg];
  rect(c,shade(c,0,horizon,'#362c60',light,'#ffe39e'),0,0,w,horizon+1);
  const sx=w*(.38-turn*.16);
  glow(c,'#fff3aecc',sx,h*.24,h*.24);oval(c,'#fff5bf',sx,h*.24,h*.103);
  for(let j=0;j<3;j++)ridge(c,w,h*(.31+.039*j),h*.22,w/20,s.z*.25+turn*45+j*100,['#bc7380','#6f5575','#384962'][j]);
  rect(c,shade(c,horizon,h,'#7e8156','#36574c'),0,horizon,w,h);
  const at=z=>{
    const q=10/(10+z);
    return {x:w*.5+road*(turn*.49*(1-q)**2-s.x*q),y:horizon+(low-horizon)*q,r:road*q};
  };
  const edge=(a,b,m,k,col)=>poly(c,col,a.x+a.r*m,a.y,a.x+a.r*k,a.y,b.x+b.r*k,b.y+1,b.x+b.r*m,b.y+1);
  const objects=[];
  for(let z=Math.floor((s.z+285)/3)*3;z>=s.z-6;z-=3){
    const a=at(z+3-s.z),b=at(z-s.z),alt=Math.abs(z%12)<6;
    edge(a,b,-1.08,1.08,alt?'#ffdfa8':'#e15e50');edge(a,b,-1,1,alt?'#3d4053':'#424559');
    for(const d of [-1,1]){
      edge(a,b,.956*d,.972*d,'#ffe8bf');
      if(alt)edge(a,b,.326*d,.345*d,'#d6c7b5');
      if(z%12===0)objects.push({z:z-s.z,d,pine:z%24===0});
    }
  }
  for(const b of s.traffic)if(b.z-s.z> -3.4&&b.z-s.z<260)objects.push({z:b.z-s.z,car:b});
  const gate=880*(s.leg+1)-s.z;
  if(gate>0&&gate<250)objects.push({z:gate,gate:true});
  for(const o of objects.sort((a,b)=>b.z-a.z)){
    const {x,y,r}=at(o.z);
    if(o.car){car(c,x+r*o.car.x,y,r*.14,o.car.col,0,false);continue;}
    if(o.gate){
      line(c,'#ffd97a',r*.045,x-r,y,x-r,y-r*.78,x+r,y-r*.78,x+r,y);
      for(let j=0;j<20;j++)rect(c,j%2?'#342540':'#fff0bc',x-r+r*.1*j,y-.81*r,r*.102,r*.095);
      continue;
    }
    const a=x+r*o.d*(o.pine?1.47:1.12);
    if(o.pine){
      rect(c,'#643e43',a-.033*r,y-r*.4,r*.066,r*.4);
      for(let j=0;j<3;j++)poly(c,['#123c43','#1b5150','#28715b'][j],a-r*.27,y-r*(.15+j*.21),a,y-r*(.8+j*.21),a+r*.27,y-r*(.15+j*.21));
    }else{
      rect(c,'#faf0d7',a-.024*r,y-.29*r,.048*r,.29*r);rect(c,'#ef5b3c',a-.024*r,y-.26*r,.048*r,.07*r);
    }
  }
  car(c,w/2,low,road*.146,paint[0],reduced?0:s.steer*.04,s.turbo);
  if(s.impact)rect(c,'#ff604434',0,0,w,h);
  rect(c,'#101628aa',0,0,w,31);
  label(c,stages[s.leg].toUpperCase(),12,20,12,'#ffdfb0','left');
  label(c,Math.max(0,s.clock).toFixed(1)+'s',w-12,20,15,s.clock<5?'#ff9e76':'#ffffff','right');
  rect(c,'#846582',0,30,w,3);rect(c,'#ffda77',0,30,w*(1-gate/880),3);
  rect(c,'#242233',10,h-20,94,9);rect(c,'#6ee9f5',10,h-20,94*s.boost,9);
  label(c,Math.round(s.v*3.6)+' KM/H',w-12,h-12,15,'#fff9d5','right');
}
export default {create,step,draw,pointer,cancel:s=>{s.target=null;},buttons:'LDRB',boost:'Boost',down:'Brake',
  title:'Apex Pass',opening:'Beat the clock.',intro:'Race through three mountain passes. Stay on the pavement and squeeze past traffic to refill the turbo.',
  controls:'Steer with left and right or drag. Hold Space for boost. Down brakes.',
  rules:'The car accelerates automatically. Countersteer through bends. Passing close gives more boost. Each gate adds time. Easygoing has longer timers and gentler turns.',
  stats:s=>[['Gate',s.leg+1+'/3'],['Passes',s.passes],['Score',s.score]],win:'Across the ridge.',loss:'Out of time.'};
