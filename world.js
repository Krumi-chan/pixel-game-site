/* Eternal Realms overworld engine: draws and collides the map in world/map.js with the art in assets/world/.
   Loaded after world/kit.js and world/map.js, before the main script in play.html.
   1 tile = 32 world pixels = 128 atlas pixels, so 1 world pixel = 1 art pixel.

   Terrain codes (one character per tile in MAP.terrain)
     ground:  g grass  f forest floor  s snow  a ash  x wasteland  m meadow  o moss  b basalt  d dark earth
              z plaza  h wheat  l farmland  n arena stone
     edged:   c cobble  p dirt path  q forest path  S snow path  A ash path  X waste path      (walkable)
              I ice (walkable)  w/W water  L lava  R ravine  V void                          (blocked)
   Edged cells blend into the ground around them with the kit's 13-piece edge sets. */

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
// draw part of a 1x1 tile asset: (sx,sy,sw,sh) in world pixels inside the tile
function artPart(id,px,py,sx,sy,sw,sh){const a=KIT.a[id],im=IMG[a[0]];if(!im.complete)return;cx.drawImage(im,a[1]+sx*4,a[2]+sy*4,sw*4,sh*4,px+sx,py+sy,sw,sh)}
const frame=(anim,t)=>{const A=KIT.anim[anim];return A.f[Math.floor(t*1000/A.ms)%A.f.length]};

/* ---------- Terrain ---------- */
const BASEMAT={g:"grass",f:"forest",s:"snow",a:"ash",x:"waste",m:"meadow",o:"moss",b:"basalt",d:"dark-earth",z:"plaza",h:"wheat",l:"farmland",n:"arena"};
const EDGE={c:"grass-to-cobble",p:"grass-to-dirt",q:"forest-to-forest-path",S:"snow-to-snow-path",A:"ash-to-ash-path",X:"waste-to-waste-path",
  I:"snow-to-ice",w:"grass-to-water",W:"forest-to-water",L:"ash-to-lava",R:"snow-to-ravine",V:"waste-to-void"};
// cells of one class join without a border: all path types join each other and the plaza
const CLASS={c:"road",p:"road",q:"road",S:"road",A:"road",X:"road",z:"road",w:"water",W:"water",I:"ice",L:"lava",R:"ravine",V:"void"};
const ANIMIN={water:"water",lava:"lava"};
const BLOCKT=new Set(["w","W","L","R","V"]);
// pick a ground variant: the first texture most often, its variants for detail
function variant(mat,x,y){const v=KIT.mats[mat];if(!v)return null;const h=hs(x*73+11,y*151+7);
  return v.length===4?v[h<.7?0:h<.8?1:h<.9?2:3]:v[h<.75?0:1]}
// mask bits: outside bands N S W E, then outside corner notches NW NE SW SE (concave corners)
const STD={5:0,1:1,9:2,4:3,0:4,8:5,6:6,2:7,10:8,16:9,32:10,64:11,128:12};
function edgeMask(x,y,cl){
  const ins=(dx,dy)=>{const X=x+dx,Y=y+dy;return !IN(X,Y)||CLASS[TER[I(X,Y)]]===cl};
  const n=ins(0,-1),s=ins(0,1),w=ins(-1,0),e=ins(1,0);let m=0;
  if(!n)m|=1;if(!s)m|=2;if(!w)m|=4;if(!e)m|=8;
  if(n&&w&&!ins(-1,-1))m|=16;if(n&&e&&!ins(1,-1))m|=32;if(s&&w&&!ins(-1,1))m|=64;if(s&&e&&!ins(1,1))m|=128;
  return m;
}
const MASK=new Uint8Array(W*H);
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const c=TER[I(x,y)];if(EDGE[c])MASK[I(x,y)]=edgeMask(x,y,CLASS[c])}
function drawTerrain(x,y,t){
  const i=I(x,y),c=TER[i],px=x*TS,py=y*TS;
  if(BASEMAT[c]){art(variant(BASEMAT[c],x,y),px,py);return}
  const set=KIT.edges[EDGE[c]],m=MASK[i],anim=ANIMIN[set.i],inner=m?set.a[4]:(variant(set.i,x,y)||set.a[4]);
  // one of the 13 stored shapes
  if(!anim&&STD[m]!==undefined){art(m?set.a[STD[m]]:inner,px,py);return}
  const fill=anim?frame(anim,t):inner;
  if(!m){art(fill,px,py);return}
  // composed mask (narrow paths, several concave corners, water and lava shores):
  // each 16 px quarter comes from the stored shape that matches its two sides,
  // so every shore keeps the kit's edge art; open quarters show the (animated) inside
  const A=set.a,h=TS/2,qd=(sx,sy,v,hz,cv,sv,hv,nv)=>artPart(v&&hz?cv:v?sv:hz?hv:m&nv?A[STD[nv]]:fill,px,py,sx,sy,h,h);
  qd(0,0,m&1,m&4,A[0],A[1],A[3],16);   // north-west quarter
  qd(h,0,m&1,m&8,A[2],A[1],A[5],32);   // north-east
  qd(0,h,m&2,m&4,A[6],A[7],A[3],64);   // south-west
  qd(h,h,m&2,m&8,A[8],A[7],A[5],128);  // south-east
  if(anim)bank(px,py,m);
}
// 2.5D depth for sunken water and lava: the bank's shadow falls on the north and west sides,
// a light rim catches the south and east; drawn inside the 8 px shore band
function bank(px,py,m){
  const B=8,x0=px+(m&4?B:0),x1=px+TS-(m&8?B:0),y0=py+(m&1?B:0),y1=py+TS-(m&2?B:0);
  cx.fillStyle="rgba(16,8,28,.32)";
  if(m&1)cx.fillRect(x0,y0,x1-x0,4);
  if(m&4)cx.fillRect(x0,y0+(m&1?4:0),2,y1-y0-(m&1?4:0));
  cx.fillStyle="rgba(255,255,240,.22)";
  if(m&2)cx.fillRect(x0,y1-1,x1-x0,1);
  if(m&8)cx.fillRect(x1-1,y0,1,y1-y0);
}

/* ---------- Cliffs: plateau rims, two-row walls, stairs, waterfalls and lava falls ---------- */
const CLIFF=new Array(W*H).fill(null); // asset id, "fall", "lavafall" or "skip"
const COL=new Uint8Array(W*H);
for(const[x0,y0,w,h,stairs,setId]of MAP.plateaus){
  const S=KIT.cliffs[setId],x1=x0+w-1,y1=y0+h-1;
  for(let y=y0;y<=y1+2;y++)for(let x=x0;x<=x1;x++){
    if(!IN(x,y))continue;const i=I(x,y),c=TER[i],st=stairs.includes(x);let id;
    if(y<=y1){
      const top=y===y0,bot=y===y1,l=x===x0,r=x===x1;
      if(!(top||bot||l||r))continue;
      if(BLOCKT.has(c))continue;                      // a stream or lava flow runs over the rim
      id=top?(l?S[0]:r?S[2]:S[1]):bot?(l?S[5]:r?S[7]:S[6]):l?S[3]:S[4];
      if(!(bot&&st))COL[i]=1;                         // rims block, except the top of the stairs
    }else{
      const up=y===y1+1;
      if(c==="w"||c==="W")id="fall";
      else if(c==="L")id=up?"lavafall":"skip";
      else id=st?S[up?14:15]:up?(x===x0?S[8]:x===x1?S[10]:S[9]):(x===x0?S[11]:x===x1?S[13]:S[12]);
      COL[i]=st?0:1;
    }
    CLIFF[i]=id;
  }
}
function drawCliff(x,y,t){
  const id=CLIFF[I(x,y)];if(!id||id==="skip")return;
  if(id==="fall")art(frame("waterfall",t),x*TS,y*TS);
  else if(id==="lavafall")art(frame("lava-fall",t),x*TS,y*TS);
  else art(id,x*TS,y*TS);
}

/* ---------- Objects ---------- */
const FLAT=/bridge|rail-|stepping-stones|water-lily|roots/;
const ANIMOF={};for(const k in KIT.anim)ANIMOF[KIT.anim[k].f[0]]=k;
const OBJS=MAP.objects.map(([id,x,y])=>{const a=KIT.a[id];return{id,x,y,tw:a[5],th:a[6],flat:FLAT.test(id),anim:ANIMOF[id]||null}});
const FOOTS=o=>MAP.footprints[o.id]||KIT.a[o.id][7];
for(const o of OBJS)for(const[dx,dy]of FOOTS(o))if(IN(o.x+dx,o.y+dy))COL[I(o.x+dx,o.y+dy)]=1;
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
function blocked(px,py){
  for(const[dx,dy]of[[-5,-3],[5,-3],[-5,0],[5,0]])if(solid(Math.floor((px+dx)/TS),Math.floor((py+dy)/TS)))return true;
  return NPCS.some(n=>Math.hypot(px-n.px,py-n.py)<10);
}

/* ---------- Frame drawing, called by play.html ---------- */
// ground layer: terrain, cliffs, flat decorations, then shadows, for the visible tiles x0..x1, y0..y1
function drawGround(x0,y0,x1,y1,t){
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)drawTerrain(x,y,t);
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)drawCliff(x,y,t);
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
const MMC={g:"#5d9a3c",f:"#3f6b2e",s:"#e9e4ef",a:"#4d3a4a",x:"#8e5a52",m:"#7fb04a",o:"#4f7a30",b:"#3a2f3c",d:"#6a4246",z:"#c9b08c",h:"#d9b24a",l:"#7a4e2e",n:"#6a5560",
  c:"#b9a090",p:"#c98a4a",q:"#b88048",S:"#c99a8a",A:"#a07a6a",X:"#c08878",I:"#7fd6d0",w:"#2a6f9a",W:"#2a6f9a",L:"#ff6a1a",R:"#241a3a",V:"#3a2266"};
let MINI=null;
function worldMinimap(){
  if(MINI)return MINI;
  const c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d");
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=I(x,y),cl=CLIFF[i];
    g.fillStyle=cl&&cl!=="fall"&&cl!=="lavafall"&&cl!=="skip"?"#2a1e3a":COL[i]&&!BLOCKT.has(TER[i])?"#1f3322":MMC[TER[i]];g.fillRect(x,y,1,1)}
  g.fillStyle="#ffd24a";for(const p of POIS)g.fillRect(p.px/TS|0,p.py/TS|0,1,1);
  return MINI=c;
}
