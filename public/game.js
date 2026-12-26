const canvas=document.getElementById('game'), ctx=canvas.getContext('2d');
let W,H,gameStarted=false,shooting=false, last=0, time=105, kills=0;
const player={x:500,y:450,a:0,hp:100,ammo:30,reserve:90,reload:0};
let enemies=[]; const walls=[];
const joystick={active:false,x:0,y:0};

function resize(){W=canvas.width=innerWidth*devicePixelRatio;H=canvas.height=innerHeight*devicePixelRatio;canvas.style.width=innerWidth+'px';canvas.style.height=innerHeight+'px'}
addEventListener('resize',resize); resize();

const map={x:-650,y:-650,w:1300,h:1300};
function addWalls(){
  walls.push({x:-300,y:-280,w:180,h:420},{x:80,y:-400,w:420,h:150},{x:-620,y:-80,w:220,h:180},{x:260,y:120,w:300,h:170},{x:-120,y:300,w:230,h:150},{x:-580,y:430,w:260,h:130},{x:520,y:-260,w:180,h:200});
}
addWalls();
for(let i=0;i<5;i++) spawnEnemy();
function spawnEnemy(){
  let x,y,tries=0; do{x=(Math.random()*1000)-500;y=(Math.random()*1000)-500;tries++}while(distance(x,y,player.x,player.y)<300&&tries<100);
  enemies.push({x,y,hp:100,alive:true,angle:0,fire:Math.random()*1.5,flash:0,hit:0});
}
function distance(ax,ay,bx,by){return Math.hypot(ax-bx,ay-by)}

const joy=document.getElementById('joystick'), stick=document.getElementById('stick');
function joyMove(e){const r=joy.getBoundingRect(); const t=e.touches?e.touches[0]:e; const cx=r.left+r.width/2,cy=r.top+r.height/2; let dx=t.clientX-cx,dy=t.clientY-cy; const d=Math.hypot(dx,dy),m=48;if(d>m){dx*=m/d;dy*=m/d}stick.style.transform=`translate(${dx}px,${dy}px)`;joystick.x=dx/m;joystick.y=dy/m}
joy.addEventListener('pointerdown',e=>{joystick.active=true;joy.setPointerCapture(e.pointerId);joyMove(e)}); joy.addEventListener('pointermove',e=>{if(joystick.active)joyMove(e)}); joy.addEventListener('pointerup',()=>{joystick.active=false;joystick.x=0;joystick.y=0;stick.style.transform='translate(0,0)'});

let aimX=0,aimY=0;
canvas.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){aimX=e.clientX-innerWidth/2;aimY=e.clientY-innerHeight/2}});
canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')shooting=true});
canvas.addEventListener('pointerup',()=>shooting=false);
document.getElementById('fire').addEventListener('pointerdown',e=>{e.preventDefault();shooting=true});
document.getElementById('fire').addEventListener('pointerup',()=>shooting=false);
document.getElementById('reload').addEventListener('click',reload);
function reload(){if(player.ammo<30&&player.reserve>0&&!player.reload){player.reload=.95}}

document.getElementById('startBtn').onclick=()=>{gameStarted=true;document.getElementById('startScreen').style.opacity='0';setTimeout(()=>document.getElementById('startScreen').style.display='none',350)};

function shoot(){
  if(!gameStarted||player.ammo<=0||player.reload>0)return;
  player.ammo--; const spread=(Math.random()-.5)*.035;
  const angle=player.a+spread; let best=null,bestD=999;
  enemies.forEach(en=>{if(!en.alive)return;const dx=en.x-player.x,dy=en.y-player.y;const ang=Math.atan2(dy,dx);let diff=((ang-angle+Math.PI*3)%(Math.PI*2))-Math.PI;if(Math.abs(diff)<.12){const d=Math.hypot(dx,dy);if(d<bestD){best=en;bestD=d}}});
  if(best){best.hp-=34;best.hit=.12;if(best.hp<=0){best.alive=false;kills++;killFeed(best)}}
}
let shotCd=0;
function killFeed(en){const el=document.createElement('div');el.className='kill';el.innerHTML='<b>YOU</b>  AK-47  <i>☠ enemy</i>';document.getElementById('killFeed').prepend(el);setTimeout(()=>el.remove(),3500);setTimeout(spawnEnemy,1800)}

function update(dt){
  if(!gameStarted)return; time-=dt;if(time<0){time=105;kills=0}
  let sx=joystick.x,sy=joystick.y;
  const speed=170*dt; let nx=player.x+sx*speed,ny=player.y+sy*speed;
  if(!collides(nx,player.y))player.x=nx;if(!collides(player.x,ny))player.y=ny;
  if(innerWidth>700&&aimX!==0)player.a=Math.atan2(aimY,aimX); else {
    // Face nearest visible enemy on touch devices
    let closest=null,dd=1e9;enemies.forEach(e=>{if(e.alive){let d=distance(e.x,e.y,player.x,player.y);if(d<dd){dd=d;closest=e}}});if(closest)player.a=Math.atan2(closest.y-player.y,closest.x-player.x);
  }
  shotCd-=dt;if(shooting&&shotCd<=0){shoot();shotCd=.11}
  if(player.reload>0){player.reload-=dt;if(player.reload<=0){let n=Math.min(30-player.ammo,player.reserve);player.ammo+=n;player.reserve-=n}}
  enemies.forEach(e=>{if(!e.alive)return;e.hit-=dt;e.flash-=dt;e.angle=Math.atan2(player.y-e.y,player.x-e.x);const d=distance(e.x,e.y,player.x,player.y);if(d>180){const s=38*dt,nx=e.x+Math.cos(e.angle)*s,ny=e.y+Math.sin(e.angle)*s;if(!collides(nx,e.y))e.x=nx;if(!collides(e.x,ny))e.y=ny}else{e.fire-=dt;if(e.fire<=0){e.fire=.7+Math.random()*1.1;e.flash=.08;player.hp-=7;if(player.hp<=0){player.hp=100;player.x=500;player.y=450}document.getElementById('damageFlash').style.background='rgba(180,0,0,.22)';setTimeout(()=>document.getElementById('damageFlash').style.background='rgba(180,0,0,0)',100)}}});
  document.getElementById('health').textContent=player.hp;document.getElementById('ammo').textContent=player.ammo;document.querySelector('.ammo span').textContent='/ '+player.reserve;
  document.getElementById('timer').textContent=Math.floor(time/60)+':'+String(Math.floor(time%60)).padStart(2,'0');
}
function collides(x,y){if(x<map.x+20||x>map.x+map.w-20||y<map.y+20||y>map.y+map.h-20)return true;return walls.some(w=>x>w.x-20&&x<w.x+w.w+20&&y>w.y-20&&y<w.y+w.h+20)}

function worldToScreen(x,y){const scale=Math.min(W/innerWidth,H/innerHeight);return {x:W/2+(x-player.x)*scale,y:H/2+(y-player.y)*scale}}
function draw(){ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);ctx.clearRect(0,0,innerWidth,innerHeight);
  ctx.fillStyle='#b9a27f';ctx.fillRect(0,0,innerWidth,innerHeight);
  const sc=Math.min(innerWidth,innerHeight)/700;
  ctx.save();ctx.translate(innerWidth/2,innerHeight/2);ctx.rotate(-.01);ctx.scale(sc,sc);ctx.translate(-player.x,-player.y);
  // grid and sandy texture
  ctx.fillStyle='#bba981';ctx.fillRect(map.x,map.y,map.w,map.h);ctx.strokeStyle='rgba(85,70,45,.12)';ctx.lineWidth=1;for(let x=map.x;x<map.x+map.w;x+=55){ctx.beginPath();ctx.moveTo(x,map.y);ctx.lineTo(x,map.y+map.h);ctx.stroke()}for(let y=map.y;y<map.y+map.h;y+=55){ctx.beginPath();ctx.moveTo(map.x,y);ctx.lineTo(map.x+map.w,y);ctx.stroke()}
  // map markings
  ctx.fillStyle='rgba(70,65,54,.13)';ctx.fillRect(-420,-600,260,45);ctx.fillRect(300,370,220,45);ctx.font='bold 28px Arial';ctx.fillStyle='rgba(70,65,54,.3)';ctx.fillText('A',-310,-560);ctx.fillText('B',390,390);
  walls.forEach(w=>{ctx.fillStyle='#8c8066';ctx.fillRect(w.x,w.y,w.w,w.h);ctx.fillStyle='#9d9277';ctx.fillRect(w.x,w.y,w.w,18);ctx.fillStyle='#686253';ctx.fillRect(w.x,w.y+w.h-12,w.w,12);ctx.strokeStyle='#514e42';ctx.lineWidth=3;ctx.strokeRect(w.x,w.y,w.w,w.h);for(let x=w.x+30;x<w.x+w.w;x+=55){ctx.fillStyle='rgba(55,52,43,.18)';ctx.fillRect(x,w.y+20,3,w.h-32)}});
  // enemies
  enemies.forEach(e=>{if(!e.alive)return;ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.angle);ctx.fillStyle=e.hit>0?'#fff':'#8f4d3f';ctx.beginPath();ctx.arc(0,0,18,0,Math.PI*2);ctx.fill();ctx.fillStyle='#313940';ctx.fillRect(4,-7,31,14);ctx.fillStyle='#d69a67';ctx.beginPath();ctx.arc(-3,0,9,0,Math.PI*2);ctx.fill();ctx.fillStyle='#222';ctx.fillRect(18,-3,28,6);if(e.flash>.02){ctx.fillStyle='#ffb52e';ctx.beginPath();ctx.arc(52,0,10,0,Math.PI*2);ctx.fill()}ctx.restore();ctx.fillStyle='rgba(0,0,0,.5)';ctx.fillRect(e.x-22,e.y-30,44,5);ctx.fillStyle='#c94d40';ctx.fillRect(e.x-22,e.y-30,44*(e.hp/100),5)});
  ctx.restore();
  // player weapon and hands at bottom center
  ctx.save();ctx.translate(innerWidth/2,innerHeight/2);ctx.rotate(player.a);ctx.fillStyle='#252a2a';ctx.beginPath();ctx.moveTo(10,20);ctx.lineTo(innerWidth*.22,4);ctx.lineTo(innerWidth*.22,-12);ctx.lineTo(18,-35);ctx.closePath();ctx.fill();ctx.fillStyle='#5c4030';ctx.fillRect(-25,22,70,18);ctx.restore();
}
function loop(t){let dt=Math.min((t-last)/1000,.05);last=t;update(dt);draw();requestAnimationFrame(loop)}requestAnimationFrame(loop);
