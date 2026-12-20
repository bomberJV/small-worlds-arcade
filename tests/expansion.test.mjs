import {test} from 'node:test';
import assert from 'node:assert/strict';
import {games} from '../arcade/games.js';
import {drops,earn,rewards,move,unpack,waiting,pick,validateIsland} from '../arcade/island.js';
import {createMaze,stepMaze,recordKey,updateRecord,validateRecords} from '../arcade/engine.js';
import {pulseMaze} from '../arcade/garden.js';
import {rotate} from '../arcade/prism.js';
import {shoot} from '../arcade/pool.js';

const dt=1/90;
const paces=['standard','relaxed'];
function play(name,pace,control){
  const g=games[name],s=g.create(pace),map={};
  s.phase='playing';
  for(let i=0;i<90*120&&s.phase==='playing';i++){
    g.step(s,control(s,g)||{},dt);
    earn(map,s);
    s.events.length=0;
  }
  assert.equal(s.phase,'won',name+' on '+pace);
  assert.equal(Object.keys(map).length,3);
  assert.equal(earn(map,s).length,0);
  const records={};
  assert.ok(updateRecord(records,s));
  assert.equal(validateRecords(records)[recordKey(s)],s.score);
  return s;
}

for(const pace of paces){
  test('route to a crystal and optional seal puzzle on every floor · '+pace,()=>{
    for(let seed=1;seed<=40;seed++){
      const s=createMaze(pace,seed);
      assert.equal(pulseMaze(s),false);
      s.phase='playing';
      for(let floor=0;floor<3;floor++){
        const walkTo=p=>{s.x=p.x;s.y=p.y;stepMaze(s,{},dt);};
        assert.equal(s.floor,floor);
        assert.ok(s.beetles.length&&s.props.length);
        assert.ok(pulseMaze(s));
        assert.equal(pulseMaze(s),false);
        assert.ok(s.path.length>1);
        assert.ok(s.path.every(p=>s.grid[Math.floor(p.y)][Math.floor(p.x)]==='0'));
        const dest=s.path.at(-1);
        assert.ok(s.gems.some(p=>p.x===dest.x&&p.y===dest.y));
        walkTo(s.plates[s.order[1]]);assert.equal(s.notes,0);
        const wall=s.secret;
        assert.equal(s.grid[wall.y][wall.x],'1');
        for(const id of s.order)walkTo(s.plates[id]);
        assert.equal(s.wards,floor+1);
        assert.equal(s.grid[wall.y][wall.x],'0');
        for(const id of s.order)walkTo(s.plates[id]);
        assert.equal(s.wards,floor+1);
        for(const gem of s.gems)walkTo(gem);
        assert.deepEqual(s.path.at(-1),s.exit);
        walkTo(s.exit);
      }
      assert.equal(s.phase,'won');
      assert.equal(earn({},s).length,3);
    }
  });
  test('three mountain gates by steering and using turbo · '+pace,()=>{
    play('pass',pace,s=>({x:Math.sign(.3-s.x),boost:s.boost>.02}));
  });
  test('land with gravity, decreasing fuel and crosswinds · '+pace,()=>{
    const cap=(x,m)=>Math.max(-m,Math.min(x,m));
    play('lunar',pace,s=>{
      const want=cap((s.pad-s.x)*1.1,45);
      const a=cap((want-s.vx)*.09-s.wind/28,.7);
      const v=cap((283-s.y)*.8+11,Math.abs(s.pad-s.x)>65?17:32);
      return {x:s.a<a-.026?1:s.a>a+.026?-1:Math.sign(a),boost:s.vy>v};
    });
  });
  test('drag aim and lead moving targets across all waves · '+pace,()=>{
    const s=play('harbor',pace,(s,g)=>{
      const b=s.bots.toSorted((a,b)=>a.r-b.r)[0];
      if(!b)return;
      const a=b.a+(b.n%2?1:-1)*(b.kind===2?.54:.1)*b.r/430;
      g.pointer(s,'move',{w:450,h:480,x:225+110*Math.cos(a),y:244+110*Math.sin(a)});
    });
    assert.equal(s.kills,48);
  });
  test('each optical layout is solvable with its existing mirrors · '+pace,()=>{
    play('prism',pace,s=>{
      if(s.delay>0)return;
      const id=Object.keys(s.solution).find(k=>s.solution[k]!==s.mirrors[k]);
      assert.ok(id!=null);rotate(s,+id);
    });
  });
  test('three bouts with timed parries, punches and charged attacks · '+pace,()=>{
    play('fight',pace,s=>({x:1,boost:true,y:s.rival.wind&&s.rival.wind<.2?-1:s.charge===3?1:0}));
  });
  test('all keys, checkpoints, lifts and gates are reachable · '+pace,()=>{
    let index=1;
    play('vault',pace,s=>{
      if(s.deck)index=s.platforms.indexOf(s.deck)+1;
      const next=s.platforms[index]||s.platforms.at(-1);
      const remaining=next.x+(next.type==='saw'?12:next.w/2)-s.x;
      const p=s.deck;
      const jump=p?p.type!=='gate'&&(p.type==='saw'||s.x>p.x+p.w*.68)&&!(p.type==='key'&&!p.taken):s.air&&s.vy>=80&&!s.held;
      return {x:remaining>15?1:remaining< -15?-1:0,boost:jump};
    });
  });
  test('three racks can be cleared with legal cue shots · '+pace,()=>{
    // Replay direction in radians and normalized power, including bank shots.
    const shots=pace==='standard'?
      [[-.367174,.5],[.698132,.9],[-1.995245,.75],[.799326,.75],[-.50268,.99],[.907943,.5],[.032214,.5],[-1.011112,.99],[-1.538608,.75],[-.887449,.99],[-.756025,.99],[-1.797392,.75],[3.700098,.9]]:
      [[-.367174,.5],[2.056232,.5],[-1.995245,.5],[-.026731,.75],[1.802695,.5],[-.157881,.99],[.032214,.5],[-1.011112,.99],[-1.935954,.5],[.330989,.75],[2.13051,.99],[-2.196872,.99],[2.933719,.75]];
    const s=play('pool',pace,s=>{
      if(!s.moving){[s.angle,s.power]=shots.shift();shoot(s);}
    });
    assert.equal(s.potted,12);
  });
}

test('the shield from a seal puzzle prevents one warden catch',()=>{
  const s=createMaze();s.phase='playing';
  for(let i=0;i<2;i++)for(const p of [...s.gems,s.exit]){
    s.x=p.x;s.y=p.y;stepMaze(s,{},dt);
  }
  for(const id of s.order){
    const p=s.plates[id];s.x=p.x;s.y=p.y;stepMaze(s,{},dt);
  }
  assert.equal(s.wards,1);
  s.warden.x=s.x;s.warden.y=s.y;stepMaze(s,{},dt);
  assert.equal(s.sparks,3);assert.equal(s.wards,0);assert.ok(s.stun>0);
});

test('pause freezes every new game and interruptions disarm held actions',()=>{
  for(const g of Object.values(games)){
    const s=g.create('standard');s.phase='playing';
    g.pointer?.(s,'down',{w:366,h:390,x:100,y:95});
    g.cancel?.(s);s.phase='paused';
    const before=structuredClone(s);g.step(s,{x:1,y:1,boost:true},dt);
    assert.deepEqual(s,before);assert.ok(!s.firing&&!s.drag);
  }
});

test('controls matter in timed games and an unguarded punch streak is punishable',()=>{
  for(const game of ['fight','harbor','lunar','pass']){
    const g=games[game],s=g.create('standard');s.phase='playing';
    while(s.phase==='playing'&&s.elapsed<90)g.step(s,game==='fight'?{x:1,boost:true}:{},dt);
    assert.equal(s.phase,'lost',game);
  }
});

test('all thirty rewards fit and survive a save, move, swap, replay and malformed data',()=>{
  assert.equal(Object.keys(drops).length,10);
  assert.equal(new Set(rewards).size,30);
  const map={};
  const s={mode:'maze',crystals:1,phase:'lost'};
  assert.deepEqual(earn(map,s),['Moon fern']);
  assert.deepEqual(earn(map,s),[]);
  for(const name of rewards)map[name]=-1;
  assert.equal(waiting(map).size,30);
  for(const [tile,name] of waiting(map)){
    assert.equal(unpack(map),name);
    assert.equal(map[name],tile);
  }
  assert.equal(unpack(map),undefined);
  assert.equal(new Set(Object.values(map)).size,30);
  const [a,b]=rewards,x=map[a],y=map[b];
  move(map,a,y);assert.equal(map[b],x);assert.equal(map[a],y);
  assert.deepEqual(validateIsland(JSON.parse(JSON.stringify(map))),map);
  assert.deepEqual(validateIsland({[a]:5,[b]:5,extra:9,[rewards[2]]:88}),{[a]:5,[b]:-1});
  for(let i=0;i<6;i++)for(let j=0;j<6;j++)assert.equal(pick(336+51*(i-j),103+25*(i+j)),j*6+i);
  assert.equal(pick(0,0),-1);
});
