import {advance,base,notice,burst,sparks,fit,place,clamp,wave,hash,shade,stars,ridge,oval,ring,rect,poly,line,glow,label} from './paint.js';

function launch(s){
  const j=s.landed;
  Object.assign(s,{pad:[290,131,384][j],width:(s.easy?82:65)-j*9,x:[216,345,119][j],
    y:68,vx:[4,-8,12][j],vy:5,a:0,fuel:s.easy?13:10,jet:false,wind:[0,3,-5][j]});
}
function create(difficulty){
  const s={...base('lunar',difficulty),landed:0,lives:difficulty==='relaxed'?5:3,delay:0};
  launch(s);return s;
}
export function surface(s,x){
  const dist=Math.abs(x-s.pad);
  return 298-clamp((dist-s.width)/50,0,1)*(44+wave(x*.056+s.landed*8)*48);
}
function step(s,i,dt){
  if(s.phase!=='playing')return;
  advance(s,dt);
  if(s.delay>0){s.delay-=dt;if(s.delay<=0)launch(s);return;}
  s.a+=clamp((i.x||0)*.8-s.a,-dt*2.8,dt*2.8);
  s.jet=!!(i.boost||i.y>0)&&s.fuel>0;
  const thrust=s.jet?74:0;
  if(s.jet)s.fuel=Math.max(0,s.fuel-dt);
  s.vx+=(Math.sin(s.a)*thrust+s.wind)*dt;s.vy+=(s.easy?22:27)*dt-Math.cos(s.a)*thrust*dt;
  s.x+=s.vx*dt;s.y+=s.vy*dt;
  if(s.y<32){s.y=32;s.vy=Math.max(0,s.vy);}
  const outside=s.x<11||s.x>509;
  if(!outside&&s.y+15<Math.min(surface(s,s.x-12),surface(s,s.x+12)))return;
  const on=Math.abs(s.x-s.pad)<=s.width-12;
  const slow=Math.abs(s.vx)<=(s.easy?30:20)&&Math.abs(s.vy)<=(s.easy?40:27);
  const level=Math.abs(s.a)<=(s.easy?.52:.33);
  if(on&&slow&&level){
    s.landed++;s.score+=500+Math.floor(s.fuel*25+180-Math.abs(s.x-s.pad)*2);
    burst(s,s.x,s.y+15,'#87ffcb',29,90);
    notice(s,'Soft landing · pad '+s.landed,'perfect');
    if(s.landed===3){s.phase='won';return;}
  }else{
    s.lives--;burst(s,s.x,s.y,'#ffa156',32,120);
    notice(s,!on?'Missed the pad':!slow?'Too fast · brake earlier':'Straighten before landing','impact');
    if(!s.lives){s.phase='lost';return;}
  }
  s.jet=false;s.delay=1.2;
}
function draw(c,w,h,s,{now,reduced}){
  rect(c,shade(c,0,h,'#0a102b','#272650','#8c658d'),0,0,w,h);
  stars(c,w,h*.76,120);
  const f=fit(w,h,520,344,30,7),t=reduced?0:now*.001;
  const x=w*.68,y=f.y+f.k*109,r=f.k*62;
  glow(c,'#ffc79588',x,y,2*r);
  oval(c,shade(c,y-r,y+r,'#ffdda6','#e78c70','#5d3365'),x,y,r);
  c.save();c.translate(x,y);c.rotate(-.28);
  c.save();c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.clip();
  for(let j=-5;j<=5;j++)rect(c,j%2?'#f8d19244':'#672a7240',-r,r*j/6,r*2,r*hash(j+42)*.15);
  c.restore();
  c.scale(1,.19);ring(c,'#ffd4b3bc',0,0,r*1.6,r*.17,0,Math.PI);
  ring(c,'#ffdec799',0,0,r*1.79,r*.03,0,Math.PI);
  c.restore();
  for(let j=0;j<3;j++)ridge(c,w,f.y+f.k*(231+19*j),f.k*127,w/25,j*51+s.landed*23,['#57486e','#433d60','#323455'][j]);
  rect(c,'#151830',0,f.y+f.k*298,w,h);
  c.save();place(c,f);
  for(let a=-300;a<840;a+=6){
    const ha=surface(s,a),hb=surface(s,a+6);
    poly(c,'#1c1e39',a,ha,a+6,hb,a+7,390,a,390);
    poly(c,a%12?'#575477':'#4f4868',a,ha,a+6,hb,a+hash(a)*19,ha+12+hash(a+9)*38);
    line(c,'#dfaac1',1.6,a,ha,a+6,hb);
  }
  const p=s.pad;
  rect(c,'#2a4553',p-s.width,298,s.width*2,9);rect(c,'#6dffd6',p-s.width,296,s.width*2,3);
  for(const d of [-1,1]){
    const px=p+d*s.width;
    rect(c,'#ffffff',px-1,279,2,18);glow(c,'#6efccd',px,279,13);oval(c,'#d7fff1',px,279,3);
  }
  label(c,'PAD 0'+Math.min(s.landed+1,3),p,323,14,'#a4ffe5');
  if(s.delay<=0){
    c.save();c.translate(s.x,s.y);c.rotate(s.a);
    if(s.jet){
      glow(c,'#ff9945b9',0,19,29);
      poly(c,'#ffad4d',-6,8,0,33+Math.sin(t*53)*5,6,8);
      poly(c,'#fffbd4',-4,7,0,24,4,7);
    }
    for(const d of [-1,1]){
      line(c,'#f4cc82',2.5,d*7,2,d*13,15);rect(c,'#fce5af',d*13-4,13,8,3);
      rect(c,'#c5713e',d*10-3,-6,6,12);
    }
    poly(c,'#fff9dc',-10,6,-8,-8,-3,-13,5,-13,10,-5,10,6);
    rect(c,'#c4bbaf',-9,3,18,5);rect(c,'#f7a345',-11,1,22,4);
    oval(c,'#152642',0,-5,6);oval(c,'#73d9e1',0,-6,4);
    c.restore();
    if(s.easy||s.y>160)line(c,'#eefcff66',1,s.x,s.y+18,s.x,surface(s,s.x));
  }
  sparks(c,s,4);c.restore();
  const speed=(v,max)=>Math.abs(v)<=max?'#85ffda':'#ffa677';
  rect(c,'#090e21b0',0,0,w,27);
  label(c,'↔ '+Math.round(s.vx),11,18,13,speed(s.vx,s.easy?30:20),'left');
  label(c,'↓ '+Math.round(s.vy),w*.25,18,13,speed(s.vy,s.easy?40:27));
  label(c,'FUEL '+s.fuel.toFixed(1),w*.52,18,12,s.fuel<2?'#ff8756':'#fff8ea');
  label(c,'HULL '+s.lives,w-10,18,12,'#fff3d3','right');
  if(s.wind)label(c,'WIND '+(s.wind>0?'→':'←')+Math.abs(s.wind),10,44,12,'#96e5ff','left');
}
export default {create,step,draw,buttons:'LRB',boost:'Thrust',title:'Quiet Descent',opening:'Touch down softly.',
  intro:'Land on three moon pads with limited fuel. Keep both speed readings green and straighten the legs before contact.',
  controls:'Left and right tilt the lander. Hold Space or Thrust to burn. Release the arrows to level out.',
  rules:'Tap thrust to slow your fall. Tilt and burn opposite the drift to brake sideways. Wind changes on each landing. Easygoing adds fuel, spares and wider landing zones.',
  stats:s=>[['Landed',s.landed+'/3'],['Hull',s.lives],['Score',s.score]],win:'Three soft landings.',loss:'Out of spares.'};
