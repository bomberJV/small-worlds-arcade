import pass from './pass.js';
import lunar from './lunar.js';
import harbor from './harbor.js';
import prism from './prism.js';
import pool from './pool.js';
import vault from './vault.js';
import fight from './fight.js';

export const games={pass,lunar,harbor,prism,pool,vault,fight};
for(const [i,game] of Object.values(games).entries()){
  game.eyebrow='CARTRIDGE '+String(i+4).padStart(2,'0')+' / '+game.title.toUpperCase();
  game.canvas=game.title+'. '+game.controls+' Escape pauses the game.';
  game.hint=game.controls.toUpperCase()+' · ESC TO PAUSE';
}
