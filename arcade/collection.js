import {safeLoad, safeSave} from '../shared/core.js';
import {drops, rewards, validateIsland, move, earn, unpack, waiting, drawIsland, pick} from './island.js';

const storage='brandon-arcade-island-v1';
export function collection(pause,sound){
  const $=q=>document.querySelector(q), dialog=$('#island'), canvas=$('#land'), select=$('#buildings');
  let map=validateIsland(safeLoad(storage,{})), selected, cursor=-1, mode='flight', saved=true;
  function refresh(){
    const count=Object.values(map).filter(v=>v===-1).length,total=Object.keys(map).length;
    $('#open-crate').disabled=!count;
    $('#open-crate').textContent=count?'Open crate ('+count+')':'No unopened crates';
    $('#collection-size').textContent=total+' / '+rewards.length+' found';
    $('#island-storage').textContent=saved?'Saved in this browser.':'Storage unavailable. Changes last for this visit.';
    for(const b of document.querySelectorAll('[data-island]'))b.textContent='My island · '+(count?count+' crate'+(count===1?'':'s'):total+'/30');
    $('#checkpoints').replaceChildren();
    for(const [goal,name] of drops[mode]){
      const li=document.createElement('li');
      li.textContent=(Object.hasOwn(map,name)?'✓ ':'')+goal+' · '+name;
      $('#checkpoints').append(li);
    }
    select.replaceChildren();
    for(const name of rewards)if(map[name]>=0){
      const opt=document.createElement('option');opt.textContent=opt.value=name;select.append(opt);
    }
    select.disabled=!select.options.length;
    if(!(map[selected]>=0))selected=select.value;
    select.value=selected;
    for(const tile of document.querySelectorAll('[data-game]')){
      const filled=drops[tile.dataset.game].filter(([,name])=>Object.hasOwn(map,name)).length;
      tile.querySelector('em').textContent=filled+' / 3 crates';
    }
    if(dialog.open)draw();
  }
  function draw(opening){
    const ctx=canvas.getContext('2d');ctx.setTransform(2,0,0,2,0,0);
    drawIsland(ctx,map,selected,cursor,opening);
  }
  function commit(){
    saved=safeSave(storage,map);refresh();
  }
  // One tab may finish a game while another is arranging the island.
  window.addEventListener('storage',e=>{
    if(e.key!==storage)return;
    const next=validateIsland(safeLoad(storage,{}));
    for(const name of Object.keys(map))if(!(name in next))next[name]=-1;
    map=next;refresh();
  });
  for(const b of document.querySelectorAll('[data-island]'))b.addEventListener('click',()=>{
    pause();cursor=-1;dialog.showModal();
    $('#discovery').textContent=Object.values(map).includes(-1)?'Tap a crate to see what is inside.':selected?'Pick a piece, then tap a tile to move it.':'Reach a game checkpoint to earn your first crate.';
    refresh();
  });
  $('#close-island').addEventListener('click',()=>dialog.close());
  function openCrate(prize){
    const position=prize?[...waiting(map)].find(([,name])=>name===prize)?.[0]:undefined;
    const name=unpack(map,prize);if(!name)return;
    if(position!=null)move(map,name,position);
    selected=name;cursor=-1;
    $('#discovery').textContent='You found the '+name+'! Tap a tile to move it.';
    sound('win');commit();
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const start=performance.now();
      function reveal(now){
        if(!dialog.open||name!==selected)return;
        const t=Math.min(1,Math.max(0,(now-start)/620));
        draw({name,t});if(t<1)requestAnimationFrame(reveal);
      }
      requestAnimationFrame(reveal);
    }
  }
  $('#open-crate').addEventListener('click',()=>openCrate());
  select.addEventListener('change',()=>{selected=select.value;cursor=-1;draw();});
  function build(n){
    if(n<0||!selected)return;
    move(map,selected,n);cursor=-1;
    $('#discovery').textContent=selected+' placed on tile '+(n+1)+'.';sound('hit');commit();
  }
  canvas.addEventListener('click',e=>{
    const r=canvas.getBoundingClientRect();
    const x=(e.clientX-r.left)*672/r.width,y=(e.clientY-r.top)*420/r.height;
    const crates=waiting(map),tile=pick(x,y);
    const prize=crates.get(tile)||crates.get(pick(x,y+19));
    if(prize)openCrate(prize);else build(tile);
  });
  canvas.addEventListener('keydown',e=>{
    if(!selected)return;
    if(e.key==='Enter'||e.key===' '){e.preventDefault();build(cursor);return;}
    if(!e.key.startsWith('Arrow'))return;
    e.preventDefault();
    if(cursor<0)cursor=map[selected];
    const dx=(e.key==='ArrowRight')-(e.key==='ArrowLeft'),dy=(e.key==='ArrowDown')-(e.key==='ArrowUp');
    const valid=n=>n>=0&&n<6;
    if(valid(cursor%6+dx)&&valid(Math.floor(cursor/6)+dy))cursor+=dx+6*dy;
    $('#discovery').textContent=selected+' · tile '+(cursor+1)+'. Press Enter to place.';draw();
  });
  return {
    update(next){mode=next;refresh();},
    check(s){
      const found=earn(map,s);
      if(found.length){commit();sound('perfect');}
      return found.length;
    }
  };
}
