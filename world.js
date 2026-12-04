/* Eternal Realms overworld engine: draws and collides the map in world/map.js.
   Ground: assets/ground (textured terraces kit). Buildings, trees and props: assets/world.
   Loaded after world/kit.js and world/map.js, before the main script in play.html.
   1 tile = 32 world pixels = 128 atlas pixels, so 1 world pixel = 1 art pixel.

   Terrain codes (one character per tile in MAP.terrain), see MATC below:
     g grass  m meadow  f forest floor  s snow  I ice  r volcanic rock  a ash  x sand  d badlands
     z plaza  c cobble road  p dirt path  S snow path  A ash path  X sand path        (walkable)
     w water  L lava  V chasm                                                          (blocked)
   Ground is drawn on a dual grid: each tile sits between four cells, picks a mask by which corners
   hold its material (NW+2NE+4SW+8SE) and fills it with the material's texture at world coordinates.
   Height comes from MAP.elevations: raised platforms with rims, 2-row cliff faces and stairs. */

const W=MAP.w,H=MAP.h,TS=32;
const I=(x,y)=>y*W+x,IN=(x,y)=>x>=0&&y>=0&&x<W&&y<H;
const hs=(x,y)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967295};
const ZN=["Elderwood Plains","Frostpeak Highlands","Ashfall Volcano","Dark Wastes","Aurelia, Kingdom Capital","Whispering Forest"];
const REG=new Uint8Array(W*H),TER=new Array(W*H);
for(let y=0;y<H;y++)for(let x=0;x<W;x++){REG[I(x,y)]=+MAP.region[y][x];TER[I(x,y)]=MAP.terrain[y][x]}

/* ---------- Atlas ---------- */
const IMG=KIT.sheets.map(f=>{const im=new Image();im.src="assets/world/"+f;return im});
// draw a whole asset with its top-left at world pixel (px,py)
function art(id,px,py){const a=KIT.a[id],im=IMG[a[0]];if(!im.complete)return;cx.drawImage(im,a[1],a[2],a[3],a[4],px,py,a[5]*TS,a[6]*TS)}
const frame=(anim,t)=>{const A=KIT.anim[anim];return A.f[Math.floor(t*1000/A.ms)%A.f.length]};

/* ---------- Ground (assets/ground: dual-grid masks and trims over world-aligned textures) ---------- */
// layout code -> ground material
const MATC={V:"chasm",L:"lava",w:"water",I:"ice",z:"plaza",c:"cobble-road",p:"dirt-path",S:"snow-path",A:"ash-path",X:"sand-path",
  d:"badlands",x:"sand",a:"ash",r:"volcanic-rock",s:"snow",f:"forest-floor",g:"grass",m:"meadow"};
const ORD=GKIT.order,RANK={};ORD.forEach((m,i)=>RANK[m]=i);
const LIQ=RANK.water,ICE=RANK.ice;   // ranks 0..LIQ are chasm, lava, water: drawn live under the static ground
const BLOCKT=new Set(["w","L","V"]);
const RK=new Uint8Array(W*H);for(let i=0;i<W*H;i++)RK[i]=RANK[MATC[TER[i]]];
const rk=(x,y)=>RK[I(Math.min(W-1,Math.max(0,x)),Math.min(H-1,Math.max(0,y)))];
// load every ground sheet once at 1 logical px per pixel (the kit is an exact 4x export)
const GIMG={};let gWait=0;
function gload(f,tile2){
  if(!f||GIMG[f])return;GIMG[f]=null;gWait++;const im=new Image();
  im.onload=()=>{const w=im.width/4,h=im.height/4,c=document.createElement("canvas");c.width=w*(tile2?2:1);c.height=h*(tile2?2:1);
    const g=c.getContext("2d");g.imageSmoothingEnabled=false;
    for(let j=0;j<(tile2?2:1);j++)for(let i=0;i<(tile2?2:1);i++)g.drawImage(im,i*w,j*h,w,h);
    GIMG[f]=c;gWait--};
  im.src="assets/ground/"+f;
}
for(const m in GKIT.mats){const M=GKIT.mats[m];gload(M.base,1);(M.frames||[]).forEach(f=>gload(f,1));
  for(const v of[M.soft,M.bank])if(v){gload(v[0]);gload(v[1])}}
for(const s of GKIT.stickers)gload(s[0]);for(const k in GKIT.cliffs)gload(GKIT.cliffs[k]);gload(GKIT.falls);
const gFrame=(m,t)=>{const M=GKIT.mats[m];return M.frames?M.frames[Math.floor(t*1000/M.ms)%M.frames.length]:M.base};
const mod=(v,n)=>((v%n)+n)%n;

/* ---------- Elevation: platforms, rims, cliff faces, stairs ---------- */
// LV: height level per cell, -1 on stairs (they join the levels above and below). COL: blocked cells.
const LV=new Int8Array(W*H),COL=new Uint8Array(W*H);
const CLIFF=new Array(W*H).fill(null);   // [cliff set, tile index 0..15] or [set, 6, "post"] (rim cut open for stairs)
const FALL=new Array(W*H).fill(null);    // "water" or "lava" falling over a cliff face
const PLATS=MAP.elevations.platforms;
for(const p of PLATS){const[x0,y0,w,h]=p.rect_tiles;for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++)if(IN(x,y))LV[I(x,y)]=p.level}
for(const p of PLATS){
  const[x0,y0,w,h]=p.rect_tiles,x1=x0+w-1,y1=y0+h-1,st=p.stairs_columns;
  for(let y=y0;y<=y1+2;y++)for(let x=x0;x<=x1;x++){
    if(!IN(x,y))continue;const i=I(x,y),c=TER[i];
    if(y<=y1){
      if(!(y===y0||y===y1||x===x0||x===x1))continue;
      if(BLOCKT.has(c))continue;                          // a stream or lava flow runs over the rim
      const top=y===y0,bot=y===y1,l=x===x0,r=x===x1;
      CLIFF[i]=[p.set,top?(l?0:r?2:1):bot?(l?5:r?7:6):l?3:4,bot&&st.includes(x)&&!l&&!r?"post":0];
    }else{
      const up=y===y1+1,s=st.includes(x);
      CLIFF[i]=[p.set,s?(up?14:15):up?(x===x0?8:x===x1?10:9):(x===x0?11:x===x1?13:12)];
      if(c==="w")FALL[i]="waterfall";else if(c==="L")FALL[i]="lava-fall";
      if(s){LV[i]=-1;COL[i]=0}else COL[i]=1;
    }
  }
}
// draw one dual-grid tile (between cells i-1..i, j-1..j) into g, at world (i*TS-16, j*TS-16) minus (ox, oy)
let TMP=null;
function dualTile(g,i,j,ox,oy){
  const c=[rk(i-1,j-1),rk(i,j-1),rk(i-1,j),rk(i,j)],wx=i*TS-16,wy=j*TS-16,dx=wx-ox,dy=wy-oy;
  const lo=Math.min(...c),sx=mod(wx,128),sy=mod(wy,128);
  for(let R=Math.max(lo,ICE);R<ORD.length;R++){
    if(!c.includes(R))continue;
    const M=GKIT.mats[ORD[R]],idx=(c[0]>=R)|(c[1]>=R)<<1|(c[2]>=R)<<2|(c[3]>=R)<<3;
    if(idx===15){g.drawImage(GIMG[M.base],sx,sy,TS,TS,dx,dy,TS,TS);continue}
    const below=c.some(v=>v<R&&v<=ICE),v=(below?M.bank||M.soft:M.soft||M.bank),mx=(idx&3)*TS,my=(idx>>2)*TS;
    if(!TMP){TMP=document.createElement("canvas");TMP.width=TMP.height=TS}
    const t=TMP.getContext("2d");t.globalCompositeOperation="copy";t.drawImage(GIMG[v[0]],mx,my,TS,TS,0,0,TS,TS);
    t.globalCompositeOperation="source-in";t.drawImage(GIMG[M.base],sx,sy,TS,TS,0,0,TS,TS);
    g.drawImage(TMP,dx,dy);g.drawImage(GIMG[v[1]],mx,my,TS,TS,dx,dy,TS,TS);
  }
}
// stickers: about one per 9 cells, only inside an even patch of one material, never on cliffs
const STK=[];
for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
  const i=I(x,y),m=MATC[TER[i]];if(CLIFF[i]||hs(x*7+3,y*13+1)>.11)continue;
  let even=true;for(let j=-1;j<=1&&even;j++)for(let k=-1;k<=1;k++)if(TER[I(x+k,y+j)]!==TER[i]||CLIFF[I(x+k,y+j)]){even=false;break}
  if(!even)continue;const ok=GKIT.stickers.filter(s=>s[3].includes(m));
  if(ok.length)STK.push([x,y,ok[Math.floor(hs(x,y*3+5)*ok.length)]]);
}
// the static ground is rendered once per 16x16-tile chunk
const CH=16,CHUNK={};
function chunk(cx_,cy_){
  const k=cx_+","+cy_;if(CHUNK[k])return CHUNK[k];if(gWait)return null;
  const c=document.createElement("canvas");c.width=c.height=CH*TS;const g=c.getContext("2d"),ox=cx_*CH*TS,oy=cy_*CH*TS;
  for(let j=cy_*CH;j<=cy_*CH+CH;j++)for(let i=cx_*CH;i<=cx_*CH+CH;i++)dualTile(g,i,j,ox,oy);
  for(const[x,y,s]of STK)if(x>=cx_*CH-1&&x<=cx_*CH+CH&&y>=cy_*CH-1&&y<=cy_*CH+CH)g.drawImage(GIMG[s[0]],s[1]*TS,s[2]*TS,TS,TS,x*TS-ox,y*TS-oy,TS,TS);
  for(let y=cy_*CH;y<cy_*CH+CH&&y<H;y++)for(let x=cx_*CH;x<cx_*CH+CH&&x<W;x++){
    const cl=CLIFF[I(x,y)];if(!cl)continue;const im=GIMG[GKIT.cliffs[cl[0]]],sx=(cl[1]&3)*TS,sy=(cl[1]>>2)*TS,dx=x*TS-ox,dy=y*TS-oy;
    if(cl[2]==="post"){g.drawImage(im,sx,sy,3,TS,dx,dy,3,TS);g.drawImage(im,sx+TS-3,sy,3,TS,dx+TS-3,dy,3,TS)}  // rim opened for the stairs
    else g.drawImage(im,sx,sy,TS,TS,dx,dy,TS,TS);
  }
  return CHUNK[k]=c;
}

/* ---------- Objects ---------- */
const FLAT=/bridge|rail-|stepping-stones|water-lily|roots|-tiles-/;
const ANIMOF={};for(const k in KIT.anim)ANIMOF[KIT.anim[k].f[0]]=k;
const OBJS=MAP.objects.map(([id,x,y])=>{const a=KIT.a[id];return{id,x,y,tw:a[5],th:a[6],flat:FLAT.test(id),anim:ANIMOF[id]||null}});
const FOOTS=o=>MAP.footprints[o.id]||KIT.a[o.id][7];
// trees, rocks, bushes and crystals block only at their trunk or base (a small box), not their whole tiles
const SOFT=/oak|blossom-tree|dark-tree|pine|charred-tree|dead-tree|giant-mushroom|rock|bush|crystal|brambles|stump/;
const HB={};   // cell index -> hit boxes [x0, y0, x1, y1] in world pixels
for(const o of OBJS){
  if(!FOOTS(o).length)continue;
  if(SOFT.test(o.id)){const w=o.tw>1?14:20,cxp=o.x*TS+o.tw*TS/2,b=(o.y+o.th)*TS-2,r=[cxp-w/2,b-10,cxp+w/2,b];
    const k=I(Math.floor(cxp/TS),Math.floor((b-1)/TS));(HB[k]=HB[k]||[]).push(r);continue}
  for(const[dx,dy]of FOOTS(o))if(IN(o.x+dx,o.y+dy))COL[I(o.x+dx,o.y+dy)]=1;
}
// buckets by the row an object stands on, for culling and depth sorting
const FLATROW=[],SORTROW=[];for(let y=0;y<=H;y++){FLATROW.push([]);SORTROW.push([])}
for(const o of OBJS)(o.flat?FLATROW[o.y]:SORTROW[Math.min(H-1,o.y+o.th-1)]).push(o);
const TALL=16; // the tallest sprite (Celestial Tower) in tiles, for culling
function drawObject(o,t){
  const px=o.x*TS,py=o.y*TS;
  art(o.anim?frame(o.anim,t):o.id,px,py);
  if(o.id==="t3-plains-buildings-windmill-tower")art(frame("windmill-sails",t),px,py);
  else if(o.id==="t7-wastes-buildings-forgotten-altar")art(frame("altar-flame",t),px+1.5*TS,py-6);
  else if(o.id==="t1-kit-objects-torch-post")art(frame("small-flame",t),px,py-6);
}
// soft blocky shadow at the base of solid objects (light from the top-left)
function drawShadow(o){
  if(o.flat||!FOOTS(o).length)return;
  const w=Math.round(o.tw*TS*.8),cxp=o.x*TS+o.tw*TS/2+3,b=(o.y+o.th)*TS-2,h=Math.min(10,4+o.th*2);
  cx.fillStyle="rgba(26,12,40,.22)";
  cx.fillRect(Math.round(cxp-w*.4),b-h,Math.round(w*.8),h);cx.fillRect(Math.round(cxp-w/2),b-Math.round(h*.66),w,Math.round(h*.33));
}

/* ---------- Water, lava, bridges, map border, hand overrides ---------- */
const BR=new Set(MAP.bridges.map(([x,y])=>I(x,y)));
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=I(x,y);
  if(BLOCKT.has(TER[i]))COL[i]=1;
  if(BR.has(i))COL[i]=0;
  if(!x||!y||x===W-1||y===H-1)COL[i]=1}

/* ---------- People, chests, places ---------- */
const NPCS=MAP.npcs.map(n=>({...n,px:n.x*TS+16,py:n.y*TS+24,i:0}));
const TIER=[[25,50],[60,120],[120,200]];
const CHESTS=MAP.chests.map(([x,y,t])=>{COL[I(x,y)]=1;return{tx:x,ty:y,x:x*TS+16,y:(y+1)*TS-4,open:false,r:TIER[t-1]}});
for(const[x,y,v]of MAP.collisionOverrides)COL[I(x,y)]=v;
const POIS=MAP.pois.map(p=>({n:p.n,l:p.l,heal:p.heal,poi:true,px:p.x*TS+16,py:p.y*TS+20}));
const SPAWN={x:MAP.spawn[0]*TS+16,y:MAP.spawn[1]*TS+24};
const ARENA={x:MAP.arena[0]*TS+16,y:MAP.arena[1]*TS+16};
const P={x:SPAWN.x,y:SPAWN.y,dir:0,mv:false,zone:-1};
const solid=(x,y)=>!IN(x,y)||COL[I(x,y)]===1;
// the player only walks between cells of its own height level; stairs (-1) join the levels
function blocked(px,py){
  const here=LV[I(Math.floor(P.x/TS),Math.floor((P.y-1)/TS))];
  for(const[dx,dy]of[[-5,-3],[5,-3],[-5,0],[5,0]]){const x=Math.floor((px+dx)/TS),y=Math.floor((py+dy)/TS);
    if(solid(x,y))return true;const l=LV[I(x,y)];if(here>=0&&l>=0&&l!==here)return true}
  const tx=Math.floor(px/TS),ty=Math.floor(py/TS);
  for(let j=ty-1;j<=ty+1;j++)for(let i=tx-1;i<=tx+1;i++)for(const r of HB[I(i,j)]||[])
    if(px+5>r[0]&&px-5<r[2]&&py>r[1]&&py-3<r[3])return true;
  return NPCS.some(n=>Math.hypot(px-n.px,py-n.py)<10);
}

/* ---------- Frame drawing, called by play.html ---------- */
// ground layer: terrain, cliffs, flat decorations, then shadows, for the visible tiles x0..x1, y0..y1
function drawGround(x0,y0,x1,y1,t){
  // live layer: chasm, lava and water fill every dual tile that has one of them in a corner
  for(let j=y0;j<=y1+1;j++)for(let i=x0;i<=x1+1;i++){
    const lo=Math.min(rk(i-1,j-1),rk(i,j-1),rk(i-1,j),rk(i,j));if(lo>LIQ)continue;
    const im=GIMG[gFrame(ORD[lo],t)];if(im)cx.drawImage(im,mod(i*TS-16,128),mod(j*TS-16,128),TS,TS,i*TS-16,j*TS-16,TS,TS);
  }
  // static layer: ground, banks, stickers, rims, cliff faces and stairs
  for(let cy_=Math.floor(y0/CH);cy_<=Math.floor((y1+1)/CH);cy_++)for(let cx_=Math.floor(x0/CH);cx_<=Math.floor((x1+1)/CH);cx_++){
    const c=chunk(cx_,cy_);if(c)cx.drawImage(c,cx_*CH*TS,cy_*CH*TS);
  }
  // waterfalls and lava falls run down both rows of a cliff face, one shared frame
  const fi=GIMG[GKIT.falls],f=Math.floor(t*1000/160)%4;
  if(fi)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const k=FALL[I(x,y)];if(k)cx.drawImage(fi,f*TS,k==="lava-fall"?TS:0,TS,TS,x*TS,y*TS,TS,TS)}
  for(let y=Math.max(0,y0-1);y<=y1;y++)for(const o of FLATROW[y])drawObject(o,t);
  for(let y=y0;y<=Math.min(H-1,y1+1);y++)for(const o of SORTROW[y])if(o.x+o.tw>=x0&&o.x<=x1+1)drawShadow(o);
}
// objects to depth-sort with characters: {y: ground-contact y in world pixels, d: draw}
function worldEnts(x0,y0,x1,y1,t,out){
  for(let y=y0;y<=Math.min(H-1,y1+TALL);y++)for(const o of SORTROW[y]){
    if(o.x+o.tw<x0||o.x>x1+1||o.y>y1+1)continue;
    out.push({y:(o.y+o.th)*TS-1,d:()=>drawObject(o,t)});
  }
  for(const c of CHESTS)if(c.tx>=x0-1&&c.tx<=x1+1&&c.ty>=y0-1&&c.ty<=y1+1)
    out.push({y:c.y,d:()=>art(c.open?"t1-kit-objects-chest-open":"t1-kit-objects-chest-closed",c.tx*TS,c.ty*TS)});
  return out;
}

/* ---------- Minimap ---------- */
const MMC={g:"#5e7f48",m:"#6f8a4c",f:"#4d6a3e",s:"#c9d6db",I:"#9cc4cf",r:"#6e5060",a:"#7a6470",x:"#c09a62",d:"#9a7458",z:"#8a7c84",c:"#7c6e78",
  p:"#b07c56",S:"#a8a4a8",A:"#9a7058",X:"#b08a5e",w:"#2f6a80",L:"#ff6a1a",V:"#241a2e"};
let MINI=null;
function worldMinimap(){
  if(MINI)return MINI;
  const c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d");
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=I(x,y),cl=CLIFF[i];
    g.fillStyle=cl&&cl[1]>=8&&!FALL[i]?"#2a1e3a":COL[i]&&!BLOCKT.has(TER[i])?"#1f3322":MMC[TER[i]];g.fillRect(x,y,1,1)}
  g.fillStyle="#ffd24a";for(const p of POIS)g.fillRect(p.px/TS|0,p.py/TS|0,1,1);
  return MINI=c;
}
