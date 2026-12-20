// Shared drawing primitives. The games draw in CSS pixels or in their own fitted playfield.
export const tau = 2 * Math.PI;
export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export const mix = (a, b, t) => a + (b - a) * t;
export const wave = x => Math.sin(x * 1.37) * .5 + Math.sin(x * .52) * .32 + Math.sin(x * 3.6) * .18;
export const hash = n => { const f = Math.sin(n * 123.456 + 3) * 48271; return f - Math.floor(f); };
export function poly(c, fill, ...p) {
  c.beginPath(); c.moveTo(p[0],p[1]);
  for (let i=2;i<p.length;i+=2) c.lineTo(p[i],p[i+1]);
  c.closePath(); c.fillStyle=fill; c.fill();
}
export function line(c, stroke, width, ...p) {
  c.strokeStyle=stroke; c.lineWidth=width; c.beginPath(); c.moveTo(p[0],p[1]);
  for (let i=2;i<p.length;i+=2) c.lineTo(p[i],p[i+1]);
  c.stroke();
}
export function oval(c, color, x,y,rx,ry=rx) {
  c.fillStyle=color; c.beginPath(); c.ellipse(x,y,Math.abs(rx),Math.abs(ry),0,0,tau); c.fill();
}
export function ring(c,color,x,y,r,thickness=1,start=0,end=tau) {
  c.strokeStyle=color; c.lineWidth=thickness; c.beginPath(); c.arc(x,y,r,start,end); c.stroke();
}
export function rect(c,color,x,y,w,h) { c.fillStyle=color; c.fillRect(x,y,w,h); }
export function shade(c,y1,y2,...colors) {
  const g=c.createLinearGradient(0,y1,0,y2);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
export function glow(c,color,x,y,r) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00');
  rect(c,g,x-r,y-r,r*2,r*2);
}
export function label(c,txt,x,y,px=12,color='#fff5df',align='center') {
  c.fillStyle=color; c.font='bold '+px+'px ui-monospace, monospace'; c.textAlign=align; c.fillText(txt,x,y);
}
export function stars(c,w,h,n=100) {
  for(let i=0;i<n;i++) {
    const x=w*hash(i+931), y=h*hash(i*4.2), r=hash(i*2.8);
    oval(c,r>.83?'#fff9d6':'#c1d7ff93',x,y,.4+r*.85);
    if(r>.96) glow(c,'#b5d9ff8a',x,y,7);
  }
}
export function ridge(c,w,y,h,step,offset,color) {
  const p=[0,y+h];
  for(let x=0;x<w+step;x+=step) p.push(x,y+wave((x+offset)/step*.45)*h*.46);
  poly(c,color,...p,w,y+h);
}
export function burst(s,x,y,color,n=14,scale=1) {
  for(let i=0;i<n;i++){
    const a=tau*hash(i+s.elapsed), v=(.2+hash(2*i+s.elapsed)) * scale;
    s.fx.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.28+hash(i)*.46,color});
  }
}
export function sparks(c,s,size=2) {
  for(const p of s.fx) oval(c,p.color,p.x,p.y,p.life*size);
}
export function notice(s,text,type='hit'){s.events.push({type,text});}
export function base(mode,difficulty) {
  return {mode,difficulty,easy:difficulty==='relaxed',phase:'ready',elapsed:0,score:0,events:[],fx:[]};
}
export function advance(s,dt) {
  s.elapsed+=dt;
  if(s.fx.length) s.fx=s.fx.filter(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;return p.life>0});
}
export function fit(w,h,W,H,top=0,bottom=0){
  const k=Math.min(w/W,Math.max(1,h-top-bottom)/H);
  return {x:(w-k*W)/2,y:top+(h-top-bottom-k*H)/2,k};
}
export function local(p,f) {return {x:(p.x-f.x)/f.k,y:(p.y-f.y)/f.k};}
export function place(c,f){c.translate(f.x,f.y);c.scale(f.k,f.k);}
