// The entrance is a playable room on every floor. The rest follows the carved passages.
const dirs=[[1,0],[0,1],[-1,0],[0,-1]];
export function chamber(grid) {
  const rows=grid.map(r=>[...r]);
  for(let y=1;y<=4;y++) for(let x=1;x<=5;x++) rows[y][x]='0';
  return rows.map(r=>r.join(''));
}
export const sigils=['SUN','MOON','STAR'];
export const inks=['#ffcb65','#80e5ff','#ed99ff'];
const orders=[[0,1,2],[1,2,0],[2,0,1],[0,2,1],[1,0,2],[2,1,0]];
export function populate(s,cells,random) {
  s.order=orders[(s.seed+2*s.floor)%6];
  s.plates=[[3.5,1.5],[5.5,3.5],[2.5,3.5]].map(([x,y],i)=>({x,y,i}));
  s.notes=0; s.lastPlate=-1; s.solved=false; s.slow=0; s.stun=0;
  s.pulseTime=0; s.cooldown=0; s.path=[]; s.pathCell='';
  s.beetles=[]; s.props=[];
  const occupied=[...s.plates,...s.gems,s.exit];
  const open=(x,y)=>s.grid[y]?.[x]==='0';
  const free=(x,y)=>!occupied.some(o=>Math.hypot(o.x-x,o.y-y)<.75);
  // A clockwork beetle guards the near crystal. Others patrol along clear halls.
  const patrol=(x,y,dx,dy)=>s.beetles.push({x,y,ax:x,ay:y,dx,dy,t:random()*6,hit:0});
  patrol(4.5,1.5,0,2.6);
  for(const {cell:[x,y],d} of cells) {
    if(d<7 || !free(x+.5,y+.5)) continue;
    const dir=dirs.find(([a,b])=>open(x+a,y+b)&&open(x+2*a,y+2*b));
    if(dir && s.beetles.length<3+s.floor && s.beetles.every(o=>Math.hypot(o.x-x,o.y-y)>4))
      patrol(x+.5,y+.5,dir[0]*2,dir[1]*2);
    const wall=dirs.find(([a,b])=>!open(x+a,y+b));
    if(wall && random()<.34) s.props.push({x:x+.5+wall[0]*.39,y:y+.5+wall[1]*.39,seed:random(),kind:s.floor});
  }
  for(const [x,y] of [[2.24,1.13],[4.48,1.13],[5.83,2.4],[3.7,4.85],[1.18,3.05],[5.76,4.74]])
    s.props.push({x,y,seed:random(),kind:s.floor});
  // Select a solid wall with floor on both sides. Opening it can only add routes.
  s.secret=null;
  for(let y=1;y<s.grid.length-1;y++) for(let x=1;x<s.grid[0].length-1;x++) {
    if(open(x,y)||!(open(x+1,y)&&open(x-1,y)||open(x,y+1)&&open(x,y-1))) continue;
    if(!s.secret || x+y<s.secret.x+s.secret.y) s.secret={x,y};
  }
}
function route(s) {
  const sx=Math.floor(s.x), sy=Math.floor(s.y), key=sx+','+sy+':'+s.collected;
  if(s.pathCell===key) return;
  s.pathCell=key;
  const goals=s.collected===3?[s.exit]:s.gems.filter(g=>!g.got);
  const queue=[{x:sx,y:sy,prev:null}], seen=new Set([sx+','+sy]);
  s.path=[];
  for(let k=0;k<queue.length;k++){
    const p=queue[k];
    if(goals.some(g=>Math.floor(g.x)===p.x && Math.floor(g.y)===p.y)){
      for(let n=p;n;n=n.prev) s.path.unshift({x:n.x+.5,y:n.y+.5});
      return;
    }
    for(const [dx,dy] of dirs){
      const x=p.x+dx,y=p.y+dy, id=x+','+y;
      if(s.grid[y]?.[x]==='0'&&!seen.has(id)){seen.add(id);queue.push({x,y,prev:p});}
    }
  }
}
export function pulseMaze(s) {
  if(s.phase!=='playing'||s.cooldown>0) return false;
  s.cooldown=s.difficulty==='relaxed'?6:9;
  s.pulseTime=4.8; s.stun=s.difficulty==='relaxed'?3.6:2.6; s.slow=0; route(s);
  s.events.push({type:'pulse',text:s.collected===3?'Follow the light to the stairs.':'Follow the light to a crystal.'});
  return true;
}
export function gardenStep(s,dt) {
  for(const k of ['slow','cooldown','pulseTime','stun']) s[k]=Math.max(0,s[k]-dt);
  const id=s.plates.findIndex(p=>Math.hypot(p.x-s.x,p.y-s.y)<.39);
  if(!s.solved && id!==-1 && id!==s.lastPlate) {
    const right=id===s.order[s.notes];
    s.notes=right?s.notes+1:Number(id===s.order[0]);
    if(s.notes===3){
      s.solved=true; s.wards++; s.slow=0; s.stamina=1; s.cooldown=0;
      if(s.secret){
        const {x,y}=s.secret;
        s.grid=s.grid.map((r,i)=>i===y?r.slice(0,x)+'0'+r.slice(x+1):r);
        s.pathCell='';
      }
      s.events.push({type:'perfect',text:'Vault open. Beetles asleep. +1 shield.'});
    } else s.events.push({type:right?'chime'+id:'miss',text:(right?'Next mark · ':'Try again · ')+sigils[s.order[s.notes]]});
  }
  s.lastPlate=id;
  for(const b of s.beetles) {
    b.hit=Math.max(0,b.hit-dt);
    if(s.solved||s.stun>0) continue;
    b.t+=dt*(1.4+s.floor*.25);
    const f=.5+.5*Math.cos(b.t); b.x=b.ax+b.dx*f; b.y=b.ay+b.dy*f;
    if(!b.hit && Math.hypot(b.x-s.x,b.y-s.y)<.32) {
      b.hit=4; s.stamina=0; s.winded=true; s.slow=1.1;
      s.events.push({type:'impact',text:'Beetle sting. Pulse to break free.'});
    }
  }
  if(s.pulseTime>0) route(s);
}
