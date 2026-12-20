import {poly,rect,oval,line,shade,hash,ring,glow,tau} from './paint.js';

// Milestones are lifetime discoveries shared by both paces. Only positions are editable.
export const drops={
  flight:[['Fly through 3 rings','Windsock',s=>s.hits>=3],['Enter sector 3','Radar dish',s=>s.sector>=2],['Clear all sectors','Observatory']],
  maze:[['Find a crystal','Moon fern',s=>s.crystals>0],['Solve a seal puzzle','Sun shrine',s=>s.solved||s.wards>0],['Escape all floors','Glasshouse']],
  stack:[['Place 3 blocks','Cottage',s=>s.drops>=3],['Place 8 blocks','Clocktower',s=>s.drops>=8],['Finish the tower','High-rise']],
  pass:[['Overtake a car','Pine grove',s=>s.passes>0],['Cross the second gate','Lodge',s=>s.leg>=2],['Finish the race','Wind turbine']],
  lunar:[['Land once','Moon rock',s=>s.landed>0],['Land twice','Satellite',s=>s.landed>=2],['Land three times','Rocket']],
  harbor:[['Shoot down 3 drones','Palm beach',s=>s.kills>=3],['Survive wave 2','Fishing hut',s=>s.wave>=3],['Save the beacon','Lighthouse']],
  prism:[['Light a board','Crystal bed',s=>s.cleared>0],['Light 4 boards','Reflecting pool',s=>s.cleared>=4],['Light all boards','Aurora spire']],
  pool:[['Pocket a ball','Willow',s=>s.potted>0],['Clear a rack','Bandstand',s=>s.rack>=2],['Clear all racks','Balloon']],
  vault:[['Collect a key','Campfire',s=>s.keys>0||s.level>1],['Open a gate','Smithy',s=>s.level>1],['Escape the vault','Volcano']],
  fight:[['Land 3 punches','Cherry tree',s=>s.hits>=3],['Win a bout','Torii gate',s=>s.kos>0],['Win the title','Pagoda']]
};
export const rewards=Object.values(drops).flat().map(d=>d[1]);
export function validateIsland(raw){
  const out={},used=new Set();
  for(const name of rewards){
    const v=raw?.[name];
    if(v===-1)out[name]=-1;
    else if(Number.isInteger(v)&&v>=0&&v<36){out[name]=used.has(v)?-1:v;used.add(v);}
  }
  return out;
}
export function earn(map,s){
  const found=[];
  for(const [,name,test] of drops[s.mode]){
    if(!Object.hasOwn(map,name)&&(test?test(s):s.phase==='won')){
      map[name]=-1;found.push(name);
    }
  }
  return found;
}
export function move(map,name,tile){
  if(!Object.hasOwn(map,name)||!Number.isInteger(tile)||tile<0||tile>35)return;
  const other=Object.keys(map).find(k=>map[k]===tile);
  if(other)map[other]=map[name];
  map[name]=tile;
}
export function unpack(map,name=rewards.find(k=>map[k]===-1)){
  if(name && map[name]!==-1)return;
  if(name){
    // Start near the center. Leave the front corners free until the last few items.
    const d=n=>Math.hypot(n%6-2.5,Math.floor(n/6)-2.5);
    const order=Array.from({length:36},(_,i)=>i).sort((a,b)=>d(a)-d(b));
    move(map,name,order.find(i=>!Object.values(map).includes(i)));
  }
  return name;
}
export function waiting(map){
  const preview={...map},crates=new Map();
  for(const name of rewards)if(preview[name]===-1){
    unpack(preview,name);crates.set(preview[name],name);
  }
  return crates;
}
function center(n){
  const i=n%6,j=Math.floor(n/6);
  return [336+(i-j)*51,103+(i+j)*25];
}
export function pick(x,y){
  for(let n=0;n<36;n++){
    const [cx,cy]=center(n);
    if(Math.abs(x-cx)/51+Math.abs(y-cy)/25<=1)return n;
  }
  return -1;
}
function diamond(c,x,y,r,color){
  poly(c,color,x-r,y,x,y-r*.49,x+r,y,x,y+r*.49);
}
function box(c,x,y,r,h,top,left,right){
  poly(c,left,x-r,y-h,x,y+r*.49-h,x,y+r*.49,x-r,y);
  poly(c,right,x+r,y-h,x,y+r*.49-h,x,y+r*.49,x+r,y);
  diamond(c,x,y-h,r,top);
}
function tree(c,x,y,tint,kind){
  rect(c,'#7c4937',x-3,y-21,6,23);
  if(kind==='pine'){
    for(const a of [0,9,18]){
      poly(c,tint,x-14+a*.3,y-6-a,x,y-34-a,x+14-a*.3,y-6-a);
      poly(c,'#154b5099',x,y-34-a,x+14-a*.3,y-6-a,x,y-9-a);
    }
  }else if(kind==='palm'){
    for(let i=0;i<7;i++){
      const v=i*tau/7,a=x+Math.cos(v)*22,b=y-22+Math.sin(v)*13;
      poly(c,i%2?tint:'#417b46',a,b+6,x-5,y-23,(x+a)/2,b-8,x+5,y-22);
    }
  }else{
    for(let i=0;i<9;i++){
      const a=x+Math.sin(i*2.5)*12,b=y-22+Math.cos(i*2.5)*8-i;
      oval(c,'#295244',a,b+3,10);oval(c,tint,a,b,10);oval(c,'#fff8c454',a-2,b-4,6,3);
    }
  }
}
function model(c,name,n){
  const coral='#ed684f',cream='#fff4cc',teal='#338a8b',dark='#285265',gold='#ffd363';
  oval(c,'#21494156',2,3,29,11);
  const roof=(r,y,col)=>{poly(c,col,-r,y,0,y-r*.9,r,y,0,y+r*.43);poly(c,'#50213544',0,y-r*.9,r,y,0,y+r*.43);};
  const house=(r,h,col)=>{
    box(c,0,0,r,h,cream,'#ffe0a1','#c28661');rect(c,'#784740',-13,-6,8,11);
    for(let y=11;y<h;y+=12){rect(c,dark,5,-y,7,7);rect(c,gold,6,-y,5,4);}
    roof(r+4,-h,col);
  };
  if(name==='Pine grove'){tree(c,-13,1,'#1b7865','pine');tree(c,7,-5,'#2b8963','pine');tree(c,16,9,'#71af5e','pine');}
  else if(name==='Cherry tree'||name==='Willow')tree(c,0,3,name==='Willow'?'#85b94d':'#ff95af');
  else if(name==='Moon fern'||name==='Palm beach'){
    if(name==='Palm beach')diamond(c,0,0,40,'#ffe398');
    tree(c,-7,-3,name==='Moon fern'?'#90edcb':'#91c94b','palm');
    for(let i=0;i<6;i++)oval(c,i%2?cream:coral,i*5-7,8+Math.sin(i)*3,3);
  }else if(['Crystal bed','Aurora spire','Moon rock','Campfire','Volcano'].includes(name)){
    const fire=name==='Campfire'||name==='Volcano';
    if(name==='Volcano')roof(37,0,'#735568');
    for(let i=-1;i<=1;i++){
      const x=i*12,y=name==='Volcano'?-23:0,h=name==='Aurora spire'&&!i?65:15+hash(n+i)*19;
      const color=fire?coral:name==='Moon rock'?'#aab9cd':i?'#719ffa':'#87ffff';
      poly(c,color,x-9,y,x,y-h,x+10,y,x,y+6);
      poly(c,fire?gold:'#ffffff75',x,y-h,x+10,y,x,y+6);
    }
  }else if(name==='Reflecting pool'){
    diamond(c,0,0,44,cream);diamond(c,0,0,39,'#318cba');
    for(let i=0;i<3;i++)oval(c,'#91e9da',0,-i*7,13-i*4,3);
  }else if(name==='Balloon'){
    box(c,0,-6,8,8,gold,'#d58d41','#ab6234');
    for(const d of [-1,1])line(c,'#7b5556',2,d*4,-13,d*10,-32);
    oval(c,coral,0,-46,22,25);oval(c,cream,0,-46,13,25);oval(c,coral,0,-46,6,25);
  }else if(name==='Torii gate'){
    for(const d of [-1,1])rect(c,coral,d*18-3,-36+d*5,6,38);
    line(c,coral,5,-24,-33,24,-20);line(c,dark,8,-29,-46,29,-30);line(c,coral,5,-27,-42,27,-27);
  }else if(['Wind turbine','Windsock','Satellite','Radar dish','Sun shrine'].includes(name)){
    box(c,0,0,14,6,cream,teal,dark);line(c,cream,5,0,-5,0,-43);
    if(name==='Wind turbine')for(let i=0;i<3;i++){
      const a=tau*i/3-.5;line(c,cream,6,0,-43,25*Math.cos(a),-43+25*Math.sin(a));
    }else if(name==='Windsock'){
      for(let i=0;i<5;i++)rect(c,i%2?cream:coral,i*6,-45+i,6,13-i*1.4);
    }else if(name==='Sun shrine'){
      ring(c,gold,0,-37,16,5);oval(c,gold,0,-37,8);glow(c,'#ffdf7777',0,-37,30);
    }else{
      if(name==='Satellite')for(const d of [-1,1])box(c,d*21,-34,14,5,'#70a7d2',teal,dark);
      oval(c,dark,0,-39,18,10);oval(c,cream,0,-44,18,8);line(c,teal,3,0,-41,-8,-55);oval(c,coral,-8,-55,3);
    }
  }else if(name==='Rocket'){
    poly(c,coral,-18,0,0,-35,18,0);rect(c,cream,-9,-40,18,36);
    poly(c,coral,-9,-40,0,-58,9,-40);oval(c,dark,0,-30,6);
  }else if(name==='Observatory'||name==='Glasshouse'){
    box(c,0,0,24,17,cream,teal,dark);oval(c,'#abeee2',0,-18,23,21);
    if(name==='Observatory')line(c,dark,10,1,-27,22,-49);
    else for(let x=-12;x<=12;x+=12)line(c,teal,2,x,-34,x,-2);
  }else if(name==='Lighthouse'){
    for(let j=0;j<5;j++)box(c,0,-j*10,14-j,10,cream,j%2?coral:cream,j%2?'#be4440':'#ccc7b0');
    oval(c,gold,0,-51,8);roof(13,-57,coral);glow(c,'#fff286bc',0,-52,23);
  }else{
    const h=({'Clocktower':44,'High-rise':56,'Pagoda':47,'Smithy':22,'Bandstand':24})[name]||17;
    if(name==='Smithy'||name==='Lodge')rect(c,dark,-16,-42,8,29);
    house(h>40?16:22,h,({'Cottage':coral,'Bandstand':gold,'Lodge':'#994e3b','Pagoda':coral,'Fishing hut':'#5695c1'})[name]||teal);
    if(name==='Clocktower'){oval(c,cream,-9,-29,8);line(c,dark,2,-9,-33,-9,-29,-5,-28);}
    if(name==='Pagoda'){roof(25,-30,coral);roof(29,-14,coral);}
    if(name==='Fishing hut')rect(c,'#965636',-6,5,12,10);
  }
}
function chest(c){
  oval(c,'#19495355',0,3,31,12);
  box(c,0,0,26,27,'#ffd790','#b96937','#84472e');
  for(const d of [-1,1]){
    line(c,'#f4ac51',4,d*24,-26,d*24,0,0,12,0,-15,d*24,-26);
    line(c,'#f4ac51',4,d*23,-1,d*2,-15);
    line(c,'#d89548',3,d*11,-32,d*11,-21);
  }
  diamond(c,0,-27,10,'#b76b38');
  rect(c,'#553348',-5,-17,10,9);rect(c,'#ffdf69',-2,-16,4,5);
  for(const x of [-16,15]){
    const y=x<0?-35:-42;
    line(c,'#fffadc',2,x-5,y,x+5,y);line(c,'#fffadc',2,x,y-7,x,y+7);
  }
}
export function drawIsland(c,map,selected,cursor,opening=null){
  const crates=waiting(map);
  rect(c,shade(c,0,420,'#2c667e','#49bab5','#197f95'),0,0,672,420);
  for(let i=0;i<200;i++)rect(c,i%2?'#affaf360':'#126e8844',672*hash(i),420*hash(i+51),5+hash(i+72)*16,2);
  for(let j=3;j>0;j--)diamond(c,336,242,316+13*j,'#dcfffc3a');
  box(c,336,257,307,29,'#96be65','#cf975e','#ad734c');
  box(c,336,237,307,11,'#93bb68','#589353','#487349');
  const tiles=Array.from({length:36},(_,i)=>i).sort((a,b)=>center(a)[1]-center(b)[1]);
  for(const n of tiles){
    const [x,y]=center(n);
    diamond(c,x,y,50,n===cursor?'#fffdb2':n===map[selected]?'#ffe174':hash(n)>.5?'#a2cf68':'#92c964');
    for(let j=0;j<5;j++)rect(c,j?'#40865b73':'#fffad9',x+hash(n+j)*42-21,y+hash(j+21*n)*15-7,4,3);
  }
  for(const n of tiles){
    const name=rewards.find(k=>map[k]===n);
    if(!name&&!crates.has(n))continue;
    c.save();c.translate(...center(n));
    if(name && opening?.name===name){
      const t=opening.t;
      for(let i=0;i<22;i++){
        const a=tau*i/22;
        const r=(33+hash(i)*36)*Math.sqrt(t);
        const x=Math.cos(a)*r,y=Math.sin(a)*r-18-115*t+105*t*t;
        oval(c,i%2?'#ffdc66':'#fffce2',x,y,4*(1-t));
      }
      const size=1+.19*Math.sin(t*tau)*(1-t);
      c.scale(size,size);
    }
    if(name)model(c,name,n);else chest(c);
    c.restore();
  }
}
