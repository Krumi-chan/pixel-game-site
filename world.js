/* Eternal Realms world: 160x120 tiles of 16 px (about 4.7x the old 64x64 map).
   Built from the six region concept sheets. Everything is drawn in code, no image files.
   Layers: G = ground, O = one-tile props, STRS = multi-tile structures, COL = collision.
   play.html loads this file first; drawing functions use its cx, T and drawChar at call time. */

const W=160,H=120,TS=16;
const hs=(x,y)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967295};
const vn=(x,y)=>{const xi=Math.floor(x),yi=Math.floor(y),sm=t=>t*t*(3-2*t),u=sm(x-xi),v=sm(y-yi),a=hs(xi,yi),b=hs(xi+1,yi),c=hs(xi,yi+1),d=hs(xi+1,yi+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v};
const I=(x,y)=>y*W+x,IN=(x,y)=>x>=0&&y>=0&&x<W&&y<H;

/* ---------- Regions ---------- */
const PLAINS=0,FROST=1,VOLC=2,WASTE=3,CITY=4,FOREST=5;
const ZN=["Elderwood Plains","Frostpeak Highlands","Ashfall Volcano","Dark Wastes","Aurelia, Kingdom Capital","Whispering Forest"];
const CITYR={x0:64,y0:46,x1:96,y1:68}; // Aurelia's wall ring, inclusive
function region(x,y){
  if(x>=CITYR.x0&&x<=CITYR.x1&&y>=CITYR.y0&&y<=CITYR.y1)return CITY;
  const n=(vn(x*.12,y*.12)-.5)*8;
  if(y>92+n)return WASTE;
  if(x>116+n&&y>20+n)return VOLC;
  if(y<34+n)return FROST;
  if(x<44+n)return FOREST;
  return PLAINS;
}
const REG=new Uint8Array(W*H);
for(let y=0;y<H;y++)for(let x=0;x<W;x++)REG[I(x,y)]=region(x,y);

/* ---------- Ground types ---------- */
const GR=0,FG=1,SN=2,AS=3,WA=4,DI=5,CO=6,WT=7,LV=8,IC=9,CL=10,BR=11,ST=12,WH=13,FL=14,CH=15,FI=16,SP=17,AP=18,XP=19,PZ=20,SO=21,FA=22;
const BASE=[GR,SN,AS,WA,GR,FG];          // by region
const PATHG=[DI,SP,AP,XP,CO,DI];         // road surface by region
const BLOCKG=new Set([WT,LV,CL,CH,FI,FA]);
const G=new Uint8Array(W*H),O=new Uint8Array(W*H),KEEP=new Uint8Array(W*H);
for(let i=0;i<W*H;i++)G[i]=BASE[REG[i]];

/* ---------- Props (one tile, drawn upward from their tile) ---------- */
const OAK=1,PINE=2,SPINE=3,DEAD=4,BLOS=5,ROCK=6,SROCK=7,OBSI=8,RCRY=9,PCRY=10,BCRY=11,BUSH=12,FLWR=13,LANT=14,FENCE=15,WALL=16,MUSH=17,PILL=18,VENT=19,BONE=20,SIGN=21,FTREE=22,LOG=23,TGRASS=24,RUBB=25,CRATE=26,STAT=27;
const SOLIDO=new Set([OAK,PINE,SPINE,DEAD,BLOS,ROCK,SROCK,OBSI,RCRY,PCRY,BCRY,BUSH,LANT,FENCE,WALL,MUSH,PILL,VENT,SIGN,FTREE,LOG,CRATE,STAT]);

/* ---------- Painting helpers (coordinates in tiles) ---------- */
function ell(cx,cy,rx,ry,f,rough=0){
  for(let y=Math.floor(cy-ry-2);y<=Math.ceil(cy+ry+2);y++)for(let x=Math.floor(cx-rx-2);x<=Math.ceil(cx+rx+2);x++){
    if(!IN(x,y))continue;const d=Math.hypot((x+.5-cx)/rx,(y+.5-cy)/ry)+(rough?(vn(x*.35,y*.35)-.5)*rough:0);if(d<=1)f(x,y,d)}
}
function stroke(pts,r,f){
  const seen=new Set();
  for(let k=0;k<pts.length-1;k++){const[ax,ay]=pts[k],[bx,by]=pts[k+1],len=Math.hypot(bx-ax,by-ay),n=Math.max(1,Math.ceil(len*3));
    for(let s=0;s<=n;s++){const px=ax+(bx-ax)*s/n,py=ay+(by-ay)*s/n;
      for(let y=Math.floor(py-r-1);y<=Math.ceil(py+r);y++)for(let x=Math.floor(px-r-1);x<=Math.ceil(px+r);x++){
        if(IN(x,y)&&!seen.has(I(x,y))&&Math.hypot(x+.5-px,y+.5-py)<=r){seen.add(I(x,y));f(x,y)}}}}
}
const setG=g=>(x,y)=>{G[I(x,y)]=g};
const water=(pts,r)=>stroke(pts,r,setG(WT));
const lava=(pts,r)=>stroke(pts,r,setG(LV));
// a cliff line: where it meets water it becomes a waterfall
const cliffLine=pts=>stroke(pts,.55,(x,y)=>{const i=I(x,y);G[i]=G[i]===WT?FA:G[i]===LV?LV:CL});
// a raised plateau: cliff ring, inside left as is
const plateau=(cx,cy,rx,ry)=>ell(cx,cy,rx,ry,(x,y,d)=>{if(d>1-1.4/Math.min(rx,ry)&&G[I(x,y)]!==WT)G[I(x,y)]=CL});
function path(pts,r){stroke(pts,r,(x,y)=>{const i=I(x,y),g=G[i];
  if(g===WT||g===LV||g===CH||g===FI||g===FA)G[i]=BR;else if(g===CL)G[i]=ST;else if(g!==BR&&g!==ST&&g!==PZ)G[i]=PATHG[REG[i]];
  O[i]=0;KEEP[i]=1})}
const keep=(cx,cy,rx,ry)=>ell(cx,cy,rx,ry,(x,y)=>{KEEP[I(x,y)]=1;O[I(x,y)]=0});
const prop=(o,x,y)=>{if(IN(x,y)){O[I(x,y)]=o;KEEP[I(x,y)]=1}};
function ringProps(cx,cy,rx,ry,o,step=1){for(let a=0;a<6.283;a+=step/Math.max(rx,ry)){const x=Math.round(cx+Math.cos(a)*rx-.5),y=Math.round(cy+Math.sin(a)*ry-.5);if(IN(x,y)&&!KEEP[I(x,y)]&&!BLOCKG.has(G[I(x,y)]))O[I(x,y)]=o}}

/* ---------- Structures, points of interest, chests, NPCs ---------- */
const STRS=[],POIS=[],CHESTS=[];
// foot: list of [x,y,w,h] blocking rectangles relative to the structure; default is the whole thing
function put(t,x,y,w,h,foot,extra){
  STRS.push({t,x,y,w,h,foot:foot||[[0,0,w,h]],...extra});
  for(let j=-1;j<=h;j++)for(let i=-1;i<=w;i++)if(IN(x+i,y+j)){O[I(x+i,y+j)]=0;KEEP[I(x+i,y+j)]=1}
}
function poi(n,tx,ty,l,extra){POIS.push({n,px:tx*TS+8,py:ty*TS+14,l,poi:true,...extra});O[I(tx,ty)]=0;KEEP[I(tx,ty)]=1}
function chest(tx,ty,hidden){const d=Math.hypot(tx-80,ty-57);
  CHESTS.push({x:tx*TS+8,y:ty*TS+12,open:false,r:hidden?[120,200]:d>40?[80,160]:[25,50]});O[I(tx,ty)]=0;KEEP[I(tx,ty)]=1}

/* ===== FROSTPEAK HIGHLANDS (north) ===== */
for(let x=-2;x<W;x+=6)put("peak",x,0,6,5+(hs(x,1)*2|0));
for(let x=0;x<44;x+=7)put("peak",x+2,5,6,5);
for(let x=118;x<140;x+=7)put("peak",x,5,6,5);
plateau(150,11,9.5,8.5);put("ctower",147,0,6,16);                 // Celestial Tower, out of reach
plateau(82,15,11.5,7.5);ell(82,15,9,5,setG(IC),.25);              // frozen lake in a cliff bowl
stroke([[82.5,22],[82.5,33.5]],1.5,setG(CH));                     // central ravine
plateau(58,11,8,5);put("icecave",55,6,5,3,[[0,0,5,2]]);           // NW elevated ice cave
put("icecave",50,28,5,3,[[0,0,5,2]]);                             // SW ice cave
put("cabin",51,20,4,3);put("tent",56,19,3,2);put("tent",56,24,3,2);put("watchtower",105,6,3,5,[[0,4,3,1]]);
ell(113,21,2.6,1.6,setG(WT));ringProps(113,21,5,3.6,SROCK);keep(113,21,4,2.8);
for(const[a,b]of[[95,25],[101,25],[95,30],[101,30],[98,24]])prop(PILL,a,b);keep(98,27.5,2.5,2);
ell(98,27.5,2.2,1.6,setG(ST));

/* ===== AURELIA (center) ===== */
put("castle",75,46,12,9);
put("smith",65,49,5,4);put("hall",88,48,7,5);
for(const[a,b]of[[65,60],[69,60],[88,60],[92,60],[65,64],[69,64],[88,64],[92,64]])put("house",a,b,4,3);
for(const[a,b,c]of[[73,65,0],[76,65,1],[82,65,2],[85,65,0]])put("stall",a,b,3,2,null,{c});
ell(80.5,60.5,7,4.6,setG(PZ));put("fountain",79,59,3,2);
for(const x of[78,79,80,81,82,83])G[I(x,55)]=ST;
for(const[a,b]of[[63,45],[95,45],[63,67],[95,67]])put("tower",a,b,2,2);
for(const[a,b]of[[69,45],[73,45],[78,67],[82,67],[64,54],[64,59],[96,54],[96,59]])put("gatepost",a,b,1,2);
for(let x=CITYR.x0;x<=CITYR.x1;x++)for(const y of[CITYR.y0,CITYR.y1])if(!STRS.some(s=>s.t==="castle"&&x>=s.x&&x<s.x+s.w&&y===s.y))O[I(x,y)]=WALL;
for(let y=CITYR.y0;y<=CITYR.y1;y++)for(const x of[CITYR.x0,CITYR.x1])O[I(x,y)]=WALL;
ell(81,42.5,5,2.6,setG(FL),.3);ringProps(81,42.5,6.5,3.8,BLOS,1.6);keep(81,42.5,5,2.6);  // hidden royal garden

/* ===== ELDERWOOD PLAINS (around Aurelia) ===== */
put("windmill",48,36,3,5,[[0,3,3,2]]);put("house",52,38,4,3);
for(let y=42;y<=45;y++)for(let x=47;x<=56;x++)G[I(x,y)]=WH;
for(let x=47;x<=56;x++)prop(FENCE,x,46);
cliffLine([[95,35],[112,35]]);water([[103.5,34],[103.5,37]],1.1);ell(103.5,40,6,3.4,setG(WT),.2);
put("shrine",110,40,3,2,[[0,1,1,1],[2,1,1,1]]);
put("shrine",106,53,3,2,[[0,1,1,1],[2,1,1,1]]);prop(LANT,105,55);prop(LANT,109,55);
ell(80.5,79,5.5,3.2,setG(PZ));put("well",83,77,2,2);
for(const[a,b]of[[72,75],[85,75],[72,81],[85,81]])put("house",a,b,4,3);
put("stall",76,82,3,2,null,{c:1});put("stall",82,82,3,2,null,{c:2});
for(const[x0,y0]of[[92,76],[101,76],[92,84],[101,84]]){for(let y=y0;y<y0+(y0===76?5:4);y++)for(let x=x0;x<x0+7;x++)G[I(x,y)]=WH;for(let x=x0;x<x0+7;x++)prop(FENCE,x,y0-1)}
put("house",103,71,4,3);
water([[44,64],[50,70],[54,78],[58,86],[60,91]],1.2);ell(60,91,2.2,1.6,setG(WT));
ell(48,86,3,2.4,setG(FL),.3);ringProps(48,86,4.6,3.8,OAK,1.2);keep(48,86,3.2,2.6);     // hidden flower glade
for(const[a,b]of[[76,69],[84,69]])prop(STAT,a,b);

/* ===== WHISPERING FOREST (west) ===== */
water([[24,34],[24,44],[21,52],[22,60]],1);ell(22,63,4,3,setG(WT),.25);water([[21,66],[18,76],[22,86],[24,93]],1);
cliffLine([[4,49],[34,49]]);cliffLine([[6,70],[28,70]]);
put("gianttree",8,38,8,8,[[3,6,2,2]]);prop(LANT,6,45);prop(LANT,17,45);
plateau(32,40.5,9,6);put("temple",28,35,9,5,[[0,0,9,4]]);
keep(34,76,5,4);ringProps(34,76,5.6,4.4,MUSH,1.4);
ell(8,85,1.6,1.1,setG(WT));keep(8,84,4,3);ringProps(8,84,5,3.8,FTREE,1);

/* ===== ASHFALL VOLCANO (east) ===== */
put("volcano",130,26,16,10,[[2,3,12,7]]);
lava([[136,36],[134,48],[136,60],[132,72],[136,93]],1.3);lava([[146,36],[150,44]],.9);lava([[152,58],[148,72],[152,84],[156,93]],1.2);
plateau(147,50.5,11,8);ell(147,50.5,9.2,6.2,(x,y)=>{G[I(x,y)]=AP;KEEP[I(x,y)]=1;O[I(x,y)]=0});   // boss arena
put("nest",145,44,5,2,[]);
plateau(124,44,6.5,4.5);put("tent",120,42,3,2);put("tent",125,41,3,2);for(const[a,b]of[[128,44],[128,45]])prop(CRATE,a,b);
put("firetemple",120,60,9,5,[[0,0,9,4]]);
put("mine",124,82,5,3,[[0,0,5,2]]);put("mine",146,80,5,3,[[0,0,5,2]]);
put("magmacave",154,64,4,3,[[0,0,4,2]]);ringProps(155.5,67,4,3,OBSI,1);keep(155.5,67.5,2.4,1.6);
for(const[a,b]of[[140,62],[131,66],[142,74],[129,52]])prop(VENT,a,b);

/* ===== DARK WASTES (south) ===== */
cliffLine([[0,117.5],[W,117.5]]);
put("dungeon",76,100,10,6,[[0,0,10,5]]);
put("temple",48,95,9,5,[[0,0,9,4]]);
put("altar",106,96,4,3,[[1,0,2,2]]);
put("ribs",42,104,6,3,[[0,1,1,2],[5,1,1,2]]);put("skull",112,104,5,3,[[0,0,5,2]]);
ell(40,113.5,5.5,2,setG(FI),.35);
put("ruinwall",108,112,6,2);for(const[a,b]of[[106,115],[115,113],[118,116],[104,112]])prop(PILL,a,b);

/* ---------- Roads (bridges over water and lava, stairs through cliffs) ---------- */
// Aurelia
path([[71.5,46],[71.5,54],[75,57.5]],1.5);path([[64,57.5],[75,57.5]],1.5);path([[86,57.5],[96.9,57.5]],1.5);path([[80.5,64],[80.5,68.9]],1.5);
path([[71.5,45],[71.5,43],[75.5,42.5]],.9);                         // narrow way to the royal garden
// Plains
path([[71.5,46],[71.5,33]],1.5);path([[63.5,57.5],[44,57.5]],1.5);path([[97,57.5],[116.5,57.5]],1.5);path([[80.5,69],[80.5,92.5]],1.5);
path([[71.5,40.5],[60,40.5],[54,41.5]],1);path([[71.5,38],[90,38],[97,40.5]],1);path([[103.5,44],[110.5,42.5]],.8);
path([[82,79],[100,82]],1);path([[100,82],[108,82]],1);path([[56,58.5],[53,64],[50,71],[47,80],[48,84.5]],.9);
// Forest
path([[44,57.5],[30,57.5]],1.2);path([[33,57.5],[32,52],[32,40.5]],1);path([[30,57.5],[24,56],[18,52],[12,46.5]],1);
path([[31,58],[33,66],[34,72]],1);path([[30,78],[20,82],[11.5,84.5]],.9);
// Frost
path([[71.5,34],[71.5,29],[68,25],[60,23]],1.2);path([[62,22],[62,16],[57.5,9.5]],1);path([[66,27],[58,30],[52.5,31.5]],.8);
path([[71.5,30],[90,28],[98,27.5]],1);path([[90,28],[100,20],[106.5,11.5]],1);path([[100,20],[108,22],[111,23]],.9);path([[76,26],[80,22],[82,18]],.8);
// Volcano
path([[116,57.5],[130,57.5]],1.2);path([[118,57.5],[118,66],[124,66]],1);path([[128,57.5],[126,50],[124,46.5]],1);
path([[126,46],[132,47],[136,50],[140,50.5]],1.2);path([[124,66],[126,75],[126,85.5]],1);path([[128,86],[138,86],[148,84]],1);
path([[148,85],[154,85],[156,80],[156,68.5]],.9);path([[130,57.5],[142,62],[149,62]],1);
// Wastes
path([[80.5,92],[80.5,97.5],[73,98],[72,107],[81,107.5]],1.2);path([[73,98],[60,99.5],[52.5,100.5]],1);
path([[80.5,97],[88,98],[100,98.5],[107.5,99.5]],1);path([[81,107.5],[100,110],[110,113.5]],1);path([[100,110],[114.5,107.5]],1);
path([[72,107],[60,110],[48,111],[42,110.5]],1);path([[66,108],[52,107],[45.5,107.5]],.8);

/* ---------- Points of interest, chests, people ---------- */
poi("Royal Castle",80,56,["The royal castle of Aurelia. The king's guards bar the doors for now.","(Main story quests begin here in a later update.)"]);
poi("Elder's Hall",91,53,["Scrolls of every land line the walls. Elder Aldric waits outside."]);
poi("Windmill Farm",50,41,["The sails creak in the wind. Sacks of flour are stacked by the door.","(Farming quests and materials are coming soon.)"]);
poi("Lilypond",97,41,["Lilies drift on the clear pond under the waterfall.","(Fishing and gathering are coming soon.)"]);
poi("Pond Shrine",111,42,["A quiet shrine hidden behind the pond. The air feels calm here."]);
poi("Roadside Shrine",107,55,["You pray at the roadside shrine. Your wounds close and your strength returns."],{heal:1});
poi("Ancient Tree",11,46,["The oldest tree in the realm. Lanterns hang from its roots.","It hums softly. You feel the forest is watching over you."],{heal:1});
poi("Forest Temple",32,40,["Moss covers the old temple stairs. Strange runes glow on the door.","(Temple puzzles and relics are coming soon.)"]);
poi("Mushroom Ring",34,76,["A perfect ring of giant mushrooms. Something tiny giggles and hides."]);
poi("Spirit Spring",10,84,["The spring glows silver. Drinking from it fills you with light."],{heal:1});
poi("Upper Ice Cave",57,9,["Cold wind howls out of the cave. Blue crystals line the walls."]);
poi("Lower Ice Cave",52,31,["A narrow ice cave. Icicles drip in the dark."]);
poi("Frozen Lake",82,18,["The lake is frozen solid. Rare frost lilies grow at the edges."]);
poi("Watchtower",106,11,["From the top you see all four lands: forest, volcano, wastes and the capital.","Far to the northeast, the Celestial Tower glows over the mountains."]);
poi("Ancient Ruins",98,27,["A ring of old pillars. The carvings show seven dragons."]);
poi("Hidden Hot Spring",113,23,["Steam rises from the warm water. You rest and feel fully healed."],{heal:1});
poi("Ruined Fire Temple",124,65,["Flames still burn on the temple braziers, though no one tends them.","(Fire puzzles and relics are coming soon.)"]);
poi("Lava Mine",126,86,["An old mine. Glowing ore glints between the rails."]);
poi("Deep Mine",148,84,["The mine goes deep into the mountain. Hot air blows out."]);
poi("Inferno Dragon's Nest",146,46,["Huge eggs rest in a nest of bones. The ground is warm.","Something enormous is close."]);
poi("Sealed Dungeon",81,106,["A giant door sealed with a glowing purple sigil.","It will not open. Not yet."]);
poi("Ancient Temple",52,100,["A forgotten temple. Faded murals show a tower reaching the sky."]);
poi("Forgotten Altar",108,99,["A purple flame floats over the altar. It whispers in no language you know."]);
poi("Giant Ribs",45,107,["The ribs of a beast larger than any dragon alive today."]);
poi("Giant Skull",114,107,["An enormous skull, half buried. Its empty eyes face the sealed dungeon."]);
poi("Void Fissure",42,110,["A crack in the earth glows violet. You hear wind from very far away."]);
for(const[x,y,h]of[[81,42,1],[48,86,1],[14,46,0],[36,41,0],[36,77,0],[6,83,1],[60,9,0],[54,31,0],[86,16,0],[101,29,0],[115,19,1],[156,68,1],[128,86,0],[150,85,0],[110,100,0],[47,108,0],[116,108,0],[46,114,1],[87,78,0],[58,24,0]])chest(x,y,h);
const NPCS=[
{n:"Garron the Blacksmith",x:67,y:54,out:"#7a3b1e",hair:"#333",ac:"#ff8a3a",w:"axe",l:["Hah! Fresh face. I forge the finest steel in Aurelia.","Bring me dragon scales and I’ll make you a legend.","(Weapon upgrades are coming in the next update!)"]},
{n:"Mira the Merchant",x:77,y:64,out:"#2eaa6a",hair:"#e0306b",ac:"#ffd24a",w:"staff",l:["Potions, relics, fine silks! Everything a hero needs.","Rare costumes are said to drop from the deepest dungeons."]},
{n:"Elder Aldric",x:91,y:54,out:"#e8e8f0",hair:"#e8e8f0",ac:"#4aa3ff",w:"staff",l:["The Void Dragon stirs beyond the Celestial Tower.","Seven dungeons guard its path: fire, frost, shadow and more.","An Inferno Dragon nests in Ashfall Volcano, far to the east. Fight with Space, dodge with Q, parry its fireballs with K, use your skill with F.","Explore the four lands, young one. Chests hide in far places."]},
{n:"Captain Lyra",x:83,y:70,out:"#c1272d",hair:"#f2d16b",ac:"#ff5c4a",w:"spear",l:["Halt! Oh, an adventurer. Welcome to the capital.","Four gates lead out: north to the snow, west to the forest, east to the volcano, south to the wastes."]},
{n:"Farmer Bram",x:57,y:41,out:"#8a6a40",hair:"#b05a2a",ac:"#4ec46a",w:"staff",l:["Good harvest this year! The windmill hasn't stopped turning.","They say flowers bloom in a hidden glade past the river, to the southwest."]},
{n:"Tilly",x:77,y:79,out:"#e0a800",hair:"#2b1b17",ac:"#e0306b",w:"dagger",l:["Welcome to Meadow Village!","The road south leads to the Dark Wastes. Nobody comes back from there smiling."]},
{n:"Hilda of the Camp",x:61,y:24,out:"#3a86ff",hair:"#e8e8f0",ac:"#4aa3ff",w:"bow",l:["Warm yourself by the fire, traveler.","Cross the rope bridge east for the old ruins. Some say a hot spring hides beyond them."]},
{n:"Scout Rook",x:122,y:46,out:"#2b2b3a",hair:"#c1272d",ac:"#ff8a3a",w:"spear",l:["You made it to the Ashen Outpost. Rest while you can.","The dragon's nest is east, past the lava bridge. Parry its fireballs back at it!"]}
].map(n=>({...n,px:n.x*TS+8,py:n.y*TS+14,i:0}));
for(const n of NPCS){O[I(n.x,n.y)]=0;KEEP[I(n.x,n.y)]=1}

/* ---------- Scatter trees, rocks and plants ---------- */
for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=I(x,y);if(KEEP[i]||O[i]||G[i]!==BASE[REG[i]])continue;
  const h=hs(x,y),h2=hs(y,x),n=vn(x*.13,y*.13),edge=x<3||y<3||x>W-4||y>H-4;
  switch(REG[i]){
    case PLAINS:if(edge||(n>.6&&h<.4))O[i]=h2<.12?BLOS:OAK;else if(h<.02)O[i]=ROCK;else if(h<.07)O[i]=FLWR;else if(h<.09)O[i]=BUSH;else if(h<.12)O[i]=TGRASS;break;
    case FOREST:if(edge||h<.2+n*.45)O[i]=h2<.06?BLOS:h2<.5?FTREE:OAK;else if(h<.72&&h>.69)O[i]=MUSH;else if(h>.95)O[i]=FLWR;else if(h>.9)O[i]=TGRASS;break;
    case FROST:if(edge||(n>.45&&h<.3)||h<.06)O[i]=SPINE;else if(h<.09)O[i]=SROCK;else if(h<.1)O[i]=BCRY;break;
    case VOLC:if(edge||h<.06)O[i]=OBSI;else if(h<.08)O[i]=RCRY;else if(h<.11)O[i]=ROCK;else if(h<.13)O[i]=BONE;break;
    case WASTE:if(edge||h<.045)O[i]=DEAD;else if(h<.065)O[i]=PCRY;else if(h<.09)O[i]=BONE;else if(h<.12)O[i]=RUBB;else if(h<.125)O[i]=PILL;break;
    case CITY:if(h<.06)O[i]=FLWR;else if(h<.075)O[i]=BUSH;break;
  }
}
for(const[a,b]of[[76,61],[85,61],[77,55],[84,55],[70,57],[97,56]])if(!O[I(a,b)])O[I(a,b)]=LANT;

/* ---------- Collision ---------- */
const COL=new Uint8Array(W*H);
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=I(x,y);if(BLOCKG.has(G[i])||SOLIDO.has(O[i])||x===0||y===0||x===W-1||y===H-1)COL[i]=1}
for(const s of STRS)for(const[fx,fy,fw,fh]of s.foot)for(let j=0;j<fh;j++)for(let i=0;i<fw;i++)if(IN(s.x+fx+i,s.y+fy+j))COL[I(s.x+fx+i,s.y+fy+j)]=1;
const solid=(x,y)=>!IN(x,y)||COL[I(x,y)]===1;
const SPAWN={x:80.5*TS,y:63*TS};
const P={x:SPAWN.x,y:SPAWN.y,dir:0,mv:false,zone:-1};
function blocked(px,py){
  for(const[dx,dy]of[[-5,-3],[5,-3],[-5,0],[5,0]])if(solid(Math.floor((px+dx)/TS),Math.floor((py+dy)/TS)))return true;
  return NPCS.some(n=>Math.hypot(px-n.px,py-n.py)<10);
}
const ARENA={x:147*TS+8,y:51*TS}; // Inferno Dragon home

/* ---------- Drawing: ground ---------- */
const CLIFFC=[["#6a5a6a","#4e4254"],["#8a88aa","#6a6890"],["#3a2430","#2a1a22"],["#4a2e44","#3a2236"],["#7a7270","#5e5654"],["#4a3a4a","#3a2c3c"]];
const TOPC=["#4e9a3c","#e8f1f7","#4a3236","#5e4054","#4e9a3c","#2f6b34"];
function drawTile(x,y){
  const i=I(x,y),g=G[i],h=hs(x,y),ox=x*TS,oy=y*TS,R=(c,a,b,w,hh)=>{cx.fillStyle=c;cx.fillRect(ox+a,oy+b,w,hh)};
  const nb=(dx,dy)=>IN(x+dx,y+dy)?G[I(x+dx,y+dy)]:g;
  switch(g){
    case GR:R(h>.5?"#58a644":"#4e9a3c",0,0,16,16);if(h<.25){R("#3c7e2f",3,5,1,3);R("#3c7e2f",4,4,1,2)}if(h>.94)R("#ffe9a8",10,9,1,1);break;
    case FG:R(h>.5?"#2f6b34":"#295f30",0,0,16,16);if(h<.3){R("#22502a",5,6,1,3);R("#22502a",6,5,1,2)}if(h>.9)R("#3d5a6a",9,10,2,1);break;
    case SN:R(h>.5?"#e8f1f7":"#dde8f2",0,0,16,16);if(h<.3)R("#b8c8e8",4,9,2,1);if(h>.9)R("#ffffff",11,4,1,1);break;
    case AS:R(h>.5?"#4a3236":"#3d2a30",0,0,16,16);if(h<.25)R("#2a1a20",3,7,5,1);if(h>.95)R("#ff6a1a",9,10,2,1);break;
    case WA:R(h>.5?"#5e4054":"#54384c",0,0,16,16);if(h<.3){R("#3e2a3a",2,6,6,1);R("#3e2a3a",7,7,1,3)}if(h>.93)R("#b06bff",12,3,1,1);break;
    case DI:R(h>.5?"#c9a06a":"#bf9460",0,0,16,16);if(h<.3)R("#a9804e",5,9,2,1);break;
    case SP:R(h>.5?"#cfc8dc":"#c2bcd2",0,0,16,16);if(h<.3)R("#a8a2bc",6,8,2,1);break;
    case AP:R(h>.5?"#6a5560":"#5f4b56",0,0,16,16);if(h<.3)R("#4a3a44",4,10,3,1);break;
    case XP:R(h>.5?"#9a7470":"#8e6a66",0,0,16,16);if(h<.3)R("#7a5652",8,5,2,1);break;
    case CO:R("#a9a39a",0,0,16,16);cx.fillStyle="#8a847c";for(let r=0;r<4;r++){cx.fillRect(ox,oy+r*4+3,16,1);cx.fillRect(ox+((r+y)%2?3:11),oy+r*4,1,3)}break;
    case PZ:R("#c8b89c",0,0,16,16);cx.fillStyle="#a8987c";for(let r=0;r<2;r++){cx.fillRect(ox,oy+r*8+7,16,1);cx.fillRect(ox+((r+x+y)%2?4:12),oy+r*8,1,7)}break;
    case WT:{R("#2f6fd6",0,0,16,16);R("#3a86ff",0,4,16,6);const s=(T*2+h*6)%4|0;R("#9fd0ff",(h*12|0),3+s*3,3,1);
      if(nb(0,-1)!==WT&&nb(0,-1)!==FA)R("#cfe8ff",0,0,16,1);if(nb(0,1)!==WT)R("#1d4ea0",0,14,16,2);if(nb(-1,0)!==WT)R("#1d4ea0",0,0,1,16);if(nb(1,0)!==WT)R("#1d4ea0",15,0,1,16);break}
    case FA:{R("#6fb0ff",0,0,16,16);const s=(T*40)%8|0;for(let k=0;k<4;k++)R("#e8f6ff",k*4+1,(s+k*3)%16,2,5);break}
    case LV:{R("#e0461a",0,0,16,16);R("#ff7a2a",0,5,16,5);const s=(T*3+h*9)%14|0;R("#ffd27a",s,(h*10|0)+2,2,2);
      if(nb(0,-1)!==LV)R("#2a1a20",0,0,16,2);if(nb(0,1)!==LV)R("#7a1f1a",0,14,16,2);break}
    case IC:R(h>.5?"#b5e2f7":"#a6d8f0",0,0,16,16);if(h<.4){R("#e8f8ff",3,4,4,1);R("#e8f8ff",7,5,3,1)}break;
    case CL:{const c=CLIFFC[REG[i]];R(c[1],0,0,16,16);R(c[0],0,0,16,9);R(c[1],(h*12|0)+2,2,1,10);R("#00000030",0,13,16,3);
      if(nb(0,-1)!==CL)R(TOPC[REG[i]],0,0,16,3);break}
    case ST:R("#8a8094",0,0,16,16);R("#6e6478",0,3,16,1);R("#6e6478",0,8,16,1);R("#6e6478",0,13,16,1);R("#a8a0b4",0,4,16,1);break;
    case BR:{const under=REG[i]===FROST&&(nb(1,0)===CH||nb(-1,0)===CH);
      R(under?"#120a2e":"#2f6fd6",0,0,16,16);R("#8a5a2b",0,1,16,14);for(let k=0;k<4;k++)R("#5a3a1e",0,k*4+1,16,1);R("#4a2e18",0,0,16,1);R("#4a2e18",0,15,16,1);break}
    case WH:{R("#b08838",0,0,16,16);cx.fillStyle="#e0b84a";for(let k=0;k<5;k++){const sw=Math.round(Math.sin(T*2+x*.7+k)*1);cx.fillRect(ox+k*3+1+sw,oy+2,1,10);cx.fillRect(ox+k*3+sw,oy+1,3,3)}break}
    case FL:R("#58a644",0,0,16,16);R(["#f2a6c8","#ffe9a8","#b06bff","#fff"][h*4|0],(h*11|0)+2,(hs(y,x)*11|0)+2,2,2);R("#f2a6c8",(hs(x+1,y)*12|0)+1,(hs(x,y+1)*12|0)+1,1,1);break;
    case CH:R("#120a2e",0,0,16,16);if(nb(0,-1)!==CH)R("#8a88aa",0,0,16,3);R("#2a1e4a",(h*12|0),6,2,8);break;
    case FI:{R("#2a0f3a",0,0,16,16);const a=.5+.4*Math.sin(T*3+h*6);cx.globalAlpha=a;R("#b06bff",3,(h*8|0)+3,10,3);R("#ff9aff",6,(h*8|0)+4,4,1);cx.globalAlpha=1;break}
    case SO:R("#6b4a30",0,0,16,16);R("#4a3220",0,4,16,2);R("#4a3220",0,11,16,2);break;
  }
}

/* ---------- Drawing: props ---------- */
function drawObj(o,x,y){
  const ox=x*TS,oy=y*TS,R=(c,a,b,w,h)=>{cx.fillStyle=c;cx.fillRect(ox+a,oy+b,w,h)},h=hs(x,y);
  switch(o){
    case OAK:R("#5a3a22",7,8,3,8);R("#245e23",1,-4,15,13);R("#2f7a2c",2,-6,13,12);R("#46a23c",4,-4,6,4);break;
    case FTREE:R("#3a2618",6,8,4,8);R("#183a24",-1,-8,18,17);R("#1f4d2c",0,-10,16,15);R("#2f6b34",3,-8,7,5);R("#3d5a6a",1,4,14,2);break;
    case BLOS:R("#5a3a22",7,8,3,8);R("#c86a98",1,-4,15,13);R("#f2a6c8",2,-6,13,11);R("#ffd0e4",4,-4,5,3);break;
    case PINE:R("#5a3a1e",7,11,2,5);R("#1e5a3a",2,7,12,5);R("#1e5a3a",4,2,8,6);R("#1e5a3a",6,-2,4,5);R("#2a7a4a",5,3,2,3);break;
    case SPINE:R("#5a3a1e",7,11,2,5);R("#1e4a3a",2,7,12,5);R("#1e4a3a",4,2,8,6);R("#1e4a3a",6,-2,4,5);R("#fff",4,2,8,1);R("#fff",2,7,4,1);R("#fff",10,7,4,1);R("#fff",6,-2,4,1);break;
    case DEAD:R("#4a2e30",7,2,2,14);R("#4a2e30",3,5,4,2);R("#4a2e30",9,3,4,2);R("#4a2e30",2,3,2,2);R("#4a2e30",12,1,2,2);break;
    case ROCK:R("#7b7580",2,6,12,9);R("#9a94a0",4,4,8,4);R("#5e5864",2,13,12,2);break;
    case SROCK:R("#7a7a9a",2,6,12,9);R("#f2f6fa",3,4,10,4);break;
    case OBSI:R("#1e1220",4,2,4,13);R("#2a1a2e",8,6,4,9);R("#5b2a6e",5,3,1,8);R("#1e1220",2,9,3,6);break;
    case RCRY:R("#8a1e3a",5,4,3,11);R("#e0306b",6,2,2,10);R("#ff9ab8",6,3,1,3);R("#c1272d",9,8,3,7);break;
    case PCRY:R("#5b2a6e",5,4,3,11);R("#b06bff",6,2,2,10);R("#e8c8ff",6,3,1,3);R("#7a3fbf",9,8,3,7);break;
    case BCRY:R("#2a5a9a",5,4,3,11);R("#6fd6ff",6,2,2,10);R("#e8f8ff",6,3,1,3);R("#3a86ff",9,8,3,7);break;
    case BUSH:R("#245e23",2,6,12,9);R("#2f7a2c",3,5,10,7);R("#46a23c",5,6,3,2);break;
    case FLWR:R(["#f2a6c8","#ffe9a8","#b06bff","#e0306b"][h*4|0],4,10,2,2);R("#ffe9a8",10,6,2,2);R("#2f7a2c",5,12,1,2);break;
    case TGRASS:R("#3c7e2f",4,8,1,6);R("#3c7e2f",7,6,1,8);R("#46a23c",10,8,1,6);break;
    case LANT:{R("#3a2a2a",7,0,2,16);R("#2a1a1a",5,-2,6,3);const f=.75+.25*Math.sin(T*9+h*20);cx.globalAlpha=.25*f;R("#ffd27a",2,-5,12,12);cx.globalAlpha=1;R("#ffd27a",6,1,4,4);break}
    case FENCE:R("#8a5a2b",0,6,16,2);R("#8a5a2b",0,11,16,2);R("#6b4423",2,4,2,11);R("#6b4423",12,4,2,11);break;
    case WALL:R("#6e6466",0,-6,16,22);R("#9a8f8a",1,-5,14,19);R("#6e6466",0,2,16,1);R("#6e6466",0,8,16,1);R("#6e6466",7,-5,1,7);R("#6e6466",4,3,1,5);R("#6e6466",11,9,1,5);R("#6e6466",4,-9,4,4);R("#6e6466",10,-9,4,4);R("#9a8f8a",5,-8,2,3);R("#9a8f8a",11,-8,2,3);break;
    case MUSH:R("#f2e6d8",6,6,4,10);R("#a81e2a",0,-1,16,8);R("#d8323a",1,-3,14,8);R("#fff",3,-1,2,2);R("#fff",9,0,2,2);R("#fff",6,-3,2,1);break;
    case PILL:R("#6e6478",4,-10,8,26);R("#8a8094",5,-10,6,26);R("#a8a0b4",3,-12,10,3);R("#6e6478",3,13,10,3);break;
    case VENT:{R("#3a2a30",2,8,12,8);R("#ff6a1a",6,8,4,2);const s=(T*.8+h)%1;cx.globalAlpha=.5*(1-s);R("#b8a8b8",5-s*4,-s*18,6+s*8,5+s*4);cx.globalAlpha=1;break}
    case BONE:R("#e8e0d0",3,10,10,2);R("#e8e0d0",2,9,2,4);R("#e8e0d0",12,9,2,4);break;
    case SIGN:R("#6b4423",7,6,2,10);R("#8a5a2b",2,3,12,6);R("#5a3a1e",4,5,8,1);break;
    case LOG:R("#6b4423",1,8,14,6);R("#8a5a2b",1,8,3,6);break;
    case RUBB:R("#6e5a6e",3,11,4,3);R("#7e6a7e",9,9,4,4);break;
    case CRATE:R("#6b4423",2,4,12,12);R("#8a5a2b",3,5,10,10);R("#6b4423",3,9,10,1);break;
    case STAT:R("#6e6478",3,8,10,8);R("#a8a0b4",5,-10,6,18);R("#a8a0b4",3,-12,10,4);R("#8a8094",6,-8,4,10);break;
  }
}

/* ---------- Drawing: structures ---------- */
function roof(px,py,w,h,c,dk,hl){ // stepped pixel roof
  for(let r=0;r<h;r++){const iw=Math.round(w*(.55+.45*r/(h-1||1))),ix=px+Math.round((w-iw)/2);cx.fillStyle=c;cx.fillRect(ix,py+r,iw,1)}
  cx.fillStyle=dk;cx.fillRect(px,py+h-2,w,2);cx.fillStyle=hl;cx.fillRect(px+Math.round(w*.3),py+2,Math.round(w*.4),1);
}
function peakShape(px,py,pw,ph,c1,c2,cap,cap2="#c8d4ec"){
  for(let r=0;r<ph;r++){const hw=Math.round((r+1)/ph*pw/2),mx=px+pw/2;
    cx.fillStyle=r<ph*.35?cap:c1;cx.fillRect(mx-hw,py+r,hw,1);cx.fillStyle=r<ph*.35?cap2:c2;cx.fillRect(mx,py+r,hw,1)}
}
function drawStruct(s){
  const px=s.x*TS,py=s.y*TS,pw=s.w*TS,ph=s.h*TS,R=(c,a,b,w,h)=>{cx.fillStyle=c;cx.fillRect(px+a,py+b,w,h)};
  const glow=(c,a,b,w,h,sp=4)=>{const f=.7+.3*Math.sin(T*sp+s.x);cx.globalAlpha=.35*f;R(c,a-2,b-2,w+4,h+4);cx.globalAlpha=1;R(c,a,b,w,h)};
  switch(s.t){
    case "peak":peakShape(px-8,py-10,pw+16,ph+10,"#5b4a7a","#3e3060","#f2f6fa");break;
    case "volcano":{peakShape(px,py-8,pw,ph+8,"#4a3038","#2a1a22","#4a3038","#2a1a22");R("#120a2e",pw/2-22,-6,44,6);glow("#ff6a1a",pw/2-18,-6,36,4,3);
      R("#ff7a2a",pw/2-4,0,6,ph*.6);R("#e0461a",pw/2+14,6,4,ph*.4);const t=(T*.5)%1;cx.globalAlpha=.4*(1-t);R("#8a7a8a",pw/2-10-t*20,-20-t*40,20+t*40,14+t*10);cx.globalAlpha=1;break}
    case "ctower":{const f=.6+.4*Math.sin(T*1.5);cx.globalAlpha=.18*f;R("#b06bff",-16,-40,pw+32,ph+40);cx.globalAlpha=1;
      R("#c8c0e8",pw/2-14,40,28,ph-40);R("#e8e0ff",pw/2-10,40,14,ph-40);for(let k=0;k<6;k++)R("#9a90c8",pw/2-14,60+k*30,28,3);
      R("#e8e0ff",pw/2-8,-10,16,52);R("#ffffff",pw/2-3,-36,6,28);glow("#e8c8ff",pw/2-4,-44,8,8,2);for(let k=0;k<5;k++)R("#ffe9a8",pw/2-2,70+k*30,4,6);break}
    case "castle":{R("#8a7e78",0,40,pw,ph-40);R("#c8b8a8",4,44,pw-8,ph-50);for(let k=0;k<pw;k+=12)R("#c8b8a8",k,34,7,8);
      for(const tx of[0,pw-32]){R("#a8988a",tx,10,32,ph-10);R("#c8b8a8",tx+4,14,24,ph-20);roof(px+tx-4,py-22,40,34,"#c1272d","#8a1e22","#e0463c");R("#3a2a2a",tx+12,40,8,12);R("#ffd27a",tx+13,42,6,8)}
      R("#a8988a",pw/2-34,-4,68,ph+4);R("#d8c8b8",pw/2-30,0,60,ph-6);roof(px+pw/2-40,py-44,80,46,"#c1272d","#8a1e22","#e0463c");
      R("#3a2a2a",pw/2-14,ph-46,28,46);R("#5a3a2a",pw/2-10,ph-42,20,42);R("#ffd24a",pw/2-1,ph-42,2,42);
      for(const bx of[pw/2-28,pw/2+20])R("#c1272d",bx,20,8,26),R("#ffd24a",bx+3,28,2,6);
      for(const wx of[pw/2-24,pw/2+16])R("#ffd27a",wx,58,8,10);R("#ffd24a",pw/2-1,-60,2,18);R("#c1272d",pw/2+1,-60,10,6);break}
    case "tower":R("#6e6466",0,-4,pw,ph+4);R("#9a8f8a",2,-2,pw-4,ph);roof(px-4,py-22,pw+8,20,"#c1272d","#8a1e22","#e0463c");break;
    case "gatepost":R("#6e6466",0,-8,16,ph+8);R("#9a8f8a",1,-6,14,ph+4);roof(px-2,py-20,20,14,"#c1272d","#8a1e22","#e0463c");R("#c1272d",4,0,8,14);R("#ffd24a",7,4,2,4);break;
    case "house":case "smith":case "hall":case "cabin":{
      const snow=s.t==="cabin",wall=snow?"#8a5a2b":"#e8d4b4",rh=Math.round(ph*.5);
      R("#6b4a30",0,rh-2,pw,ph-rh+2);R(wall,2,rh,pw-4,ph-rh-2);if(!snow)for(let k=10;k<pw-6;k+=14)R("#8a6a48",k,rh,2,ph-rh-2);
      R("#4a2e18",pw/2-5,ph-16,10,16);R("#6b4423",pw/2-4,ph-15,8,15);
      for(const wx of[8,pw-18])R("#ffd27a",wx,rh+6,8,8),R("#6b4a30",wx+3,rh+6,1,8);
      roof(px-4,py-10,pw+8,rh+10,snow?"#e8f1f7":"#b3332e",snow?"#a8b8d8":"#8a2622",snow?"#ffffff":"#d94a3f");R("#6e6466",pw-18,-14,6,12);
      if(s.t==="smith"){glow("#ff8a3a",pw-14,ph-14,10,8,8);R("#3a3a44",4,ph-8,10,4);R("#3a3a44",6,ph-12,6,4)}
      if(s.t==="hall"){R("#a8a0b4",pw/2-14,ph-4,28,4);R("#ffd27a",pw/2-22,rh+4,6,14);R("#ffd27a",pw/2+16,rh+4,6,14)}break}
    case "stall":{const c=[["#e0306b","#fff"],["#ffd24a","#fff"],["#3a86ff","#ffd24a"]][s.c||0];R("#6b4423",2,8,3,ph-8);R("#6b4423",pw-5,8,3,ph-8);
      R("#8a5a2b",0,ph-12,pw,8);R("#e0463c",4,ph-14,6,3);R("#ffd24a",14,ph-14,5,3);R("#4ec46a",24,ph-14,6,3);for(let k=0;k<pw;k+=8){R(c[0],k,0,4,10);R(c[1],k+4,0,4,10)}R("#00000040",0,10,pw,2);break}
    case "fountain":{R("#6e6466",0,4,pw,ph-4);R("#9a948c",2,6,pw-4,ph-10);const s2=(T*3)%3|0;R("#3a86ff",5,9,pw-10,ph-16);R("#9fd0ff",8+s2*4,10,6,1);
      R("#9a948c",pw/2-3,-6,6,14);R("#9fd0ff",pw/2-1,-12,2,8);R("#cfe8ff",pw/2-5+s2,-10,2,2);R("#cfe8ff",pw/2+3-s2,-10,2,2);break}
    case "well":R("#6e6466",2,10,pw-4,ph-10);R("#2f6fd6",6,12,pw-12,6);R("#6b4423",4,-6,2,18);R("#6b4423",pw-6,-6,2,18);roof(px,py-12,pw,8,"#b3332e","#8a2622","#d94a3f");break;
    case "windmill":{R("#b8a080",4,16,pw-8,ph-16);R("#e8d4b4",6,18,pw-12,ph-20);R("#4a2e18",pw/2-4,ph-12,8,12);R("#ffd27a",pw/2-3,30,6,6);
      roof(px+2,py+4,pw-4,14,"#b3332e","#8a2622","#d94a3f");const hx=px+pw/2,hy=py+14,a0=T*1.4;
      for(let b=0;b<4;b++){const a=a0+b*Math.PI/2,ca=Math.cos(a),sa=Math.sin(a);for(let k=3;k<26;k+=2){cx.fillStyle=k>8?"#f2e6d8":"#6b4423";cx.fillRect(Math.round(hx+ca*k)-1,Math.round(hy+sa*k)-1,k>8?3:2,k>8?3:2)}}
      R("#4a2e18",pw/2-2,12,4,4);break}
    case "shrine":{R("#c1272d",2,-10,4,ph+10);R("#c1272d",pw-6,-10,4,ph+10);R("#2a1a1a",-4,-16,pw+8,4);R("#c1272d",-2,-12,pw+4,3);R("#c1272d",0,-4,pw,2);
      R("#8a8094",pw/2-4,ph-12,8,12);glow("#ffd27a",pw/2-2,ph-10,4,4);break}
    case "gianttree":{R("#4a2e18",pw/2-20,ph-14,40,14);R("#5a3a22",pw/2-14,40,28,ph-40);R("#6b4423",pw/2-6,44,6,ph-50);R("#2a1a10",pw/2-5,ph-22,10,14);glow("#ffd27a",pw/2-3,ph-18,6,8,2);
      for(const[a,b,w,h,c]of[[-6,-16,pw+12,60,"#1f4d2c"],[0,-28,pw,40,"#2f6b34"],[10,-36,pw-20,24,"#3f8a3c"],[-10,4,30,26,"#245e23"],[pw-20,2,30,26,"#245e23"],[20,-30,24,10,"#58a644"]])R(c,a,b,w,h);
      for(const[a,b]of[[6,30],[pw-12,26],[pw/2+18,40]]){R("#3a2a2a",a+2,b-8,1,8);glow("#ffd27a",a,b,5,6,5)}break}
    case "temple":{const purple=REG[I(s.x,s.y)]===WASTE,st=purple?"#5e4a6e":"#8a8094",dk=purple?"#3e2e4e":"#6e6478",ac=purple?"#b06bff":"#46a23c";
      R(dk,0,ph-20,pw,20);for(let k=0;k<3;k++)R(st,8+k*6,ph-20+k*6,pw-16-k*12,4);R(dk,10,10,pw-20,ph-30);R(st,14,14,pw-28,ph-36);
      for(let k=0;k<4;k++)R(st,14+k*(pw-36)/3,0,8,ph-24),R(dk,14+k*(pw-36)/3,0,8,3);R(dk,6,-10,pw-12,12);R(st,10,-8,pw-20,8);
      R("#1a1020",pw/2-10,ph-46,20,22);glow(ac,pw/2-4,ph-40,8,8,2);R(ac,20,-8,10,3);R(ac,pw-40,ph-24,12,3);break}
    case "icecave":R("#6a6890",0,8,pw,ph-8);R("#8a88aa",4,4,pw-8,ph-10);R("#f2f6fa",2,0,pw-4,8);R("#1a1a3a",pw/2-14,ph-26,28,26);R("#2a2a5a",pw/2-10,ph-22,20,22);
      for(const a of[8,pw-14,pw/2+16])R("#6fd6ff",a,ph-18,4,14),R("#e8f8ff",a+1,ph-16,1,6);break;
    case "tent":R("#a8804e",0,ph-4,pw,4);for(let r=0;r<ph+8;r++){const hw=Math.round((r+1)/(ph+8)*pw/2);cx.fillStyle="#c9a06a";cx.fillRect(px+pw/2-hw,py-8+r,hw,1);cx.fillStyle="#a8804e";cx.fillRect(px+pw/2,py-8+r,hw,1)}
      R("#3a2a1a",pw/2-4,ph-14,8,14);R("#6b4423",pw/2,-16,1,10);R("#c1272d",pw/2+1,-16,8,5);break;
    case "watchtower":R("#6b4a30",4,20,4,ph-20);R("#6b4a30",pw-8,20,4,ph-20);R("#8a5a2b",6,40,pw-12,2);R("#8a5a2b",6,60,pw-12,2);
      R("#6b4a30",0,10,pw,12);R("#8a5a2b",2,-6,pw-4,18);R("#ffd27a",pw/2-4,0,8,6);roof(px-2,py-20,pw+4,16,"#b3332e","#8a2622","#d94a3f");R("#6b4423",pw/2,-34,1,14);R("#c1272d",pw/2+1,-34,9,5);break;
    case "firetemple":{R("#2a1a22",0,ph-18,pw,18);R("#3a2a30",4,8,pw-8,ph-24);for(let k=0;k<5;k++)R("#4a3a40",6+k*(pw-20)/4,-6,8,ph-20);R("#2a1a22",0,-12,pw,10);
      R("#120a12",pw/2-12,ph-46,24,28);const f=Math.sin(T*10);R("#ff6a1a",pw/2-6,ph-40,12,20);R("#ffd27a",pw/2-3+f,ph-34,6,12);
      for(const bx of[4,pw-12]){R("#3a2a30",bx,ph-24,8,10);glow("#ff8a3a",bx+1,ph-30+f,6,6,10)}break}
    case "mine":R("#2a1a22",0,0,pw,ph);R("#120a12",pw/2-14,8,28,ph-8);R("#6b4a30",pw/2-18,4,6,ph-4);R("#6b4a30",pw/2+12,4,6,ph-4);R("#8a5a2b",pw/2-20,0,40,6);
      R("#8a8094",pw/2-8,ph-10,2,10);R("#8a8094",pw/2+6,ph-10,2,10);for(let k=0;k<3;k++)R("#6b4423",pw/2-10,ph-9+k*3,20,1);glow("#ff6a1a",pw/2-2,18,4,4);break;
    case "magmacave":R("#1e1220",0,4,pw,ph-4);R("#2a1a2e",4,0,pw-8,ph-8);R("#120a12",pw/2-10,ph-22,20,22);glow("#ff6a1a",pw/2-6,ph-14,12,8,3);break;
    case "nest":R("#6b4a30",0,ph-14,pw,14);R("#8a5a2b",4,ph-18,pw-8,8);for(const[a,b]of[[16,ph-26],[30,ph-28],[44,ph-25]])R("#f2e6d8",a,b,10,12),R("#e0c8a8",a+2,b+8,6,3);
      for(const a of[2,pw-10])R("#e8e0d0",a,ph-34,3,24),R("#e8e0d0",a+3,ph-36,4,3);break;
    case "dungeon":{R("#2a1e3a",0,ph-12,pw,12);R("#3a2a4a",4,6,pw-8,ph-18);R("#4a3a5a",10,10,pw-20,ph-24);for(let k=0;k<4;k++)R("#5e4a6e",8+k*(pw-24)/3,-8,8,ph-12);
      R("#2a1e3a",0,-16,pw,12);R("#5e4a6e",6,-12,pw-12,6);R("#1a1026",pw/2-24,ph-62,48,50);R("#2a1e3a",pw/2-20,ph-58,40,46);
      const f=.6+.4*Math.sin(T*2);cx.globalAlpha=f;cx.fillStyle="#b06bff";for(let a=0;a<6.283;a+=.2)cx.fillRect(Math.round(px+pw/2+Math.cos(a)*14),Math.round(py+ph-36+Math.sin(a)*14),2,2);
      cx.fillRect(px+pw/2-1,py+ph-50,2,28);cx.fillRect(px+pw/2-12,py+ph-37,24,2);cx.globalAlpha=1;for(let k=0;k<3;k++)R("#5e4a6e",pw/2-28+k*4,ph-12+k*4,56-k*8,4);
      for(const bx of[18,pw-24])R("#e8e0d0",bx,ph-22,4,8),glow("#b06bff",bx+1,ph-26,2,3,9);break}
    case "altar":{R("#3e2e4e",0,ph-10,pw,10);R("#5e4a6e",8,ph-24,pw-16,14);R("#7a6a8a",6,ph-26,pw-12,4);const f=Math.sin(T*6);glow("#b06bff",pw/2-5,ph-40+f,10,12,3);R("#ff9aff",pw/2-2,ph-36+f,4,6);break}
    case "ribs":for(let k=0;k<5;k++){const bx=4+k*18;cx.fillStyle="#e8e0d0";for(let a=0;a<3.1;a+=.15)cx.fillRect(Math.round(px+bx+Math.cos(a)*8),Math.round(py+ph-4-Math.sin(a)*30),3,3)}R("#d8d0c0",0,ph-6,pw,4);break;
    case "skull":R("#d8d0c0",6,10,pw-12,ph-10);R("#e8e0d0",10,4,pw-20,ph-14);R("#2a1a2a",20,16,14,12);R("#2a1a2a",pw-34,16,14,12);R("#2a1a2a",pw/2-4,30,8,6);for(let k=0;k<6;k++)R("#e8e0d0",14+k*9,ph-8,5,8);break;
    case "ruinwall":R("#3e2e4e",0,0,pw,ph);R("#5e4a6e",2,-10,pw*.4,ph+6);R("#5e4a6e",pw*.55,-4,pw*.4,ph);R("#3e2e4e",pw*.45,6,8,ph-6);break;
  }
}

/* ---------- Minimap ---------- */
const MMC={[GR]:"#4e9a3c",[FG]:"#2a5f30",[SN]:"#e8f1f7",[AS]:"#3d2a30",[WA]:"#5e4054",[DI]:"#c9a06a",[CO]:"#a9a39a",[WT]:"#3a86ff",[LV]:"#ff6a1a",[IC]:"#a6d8f0",[CL]:"#2a1e3a",[BR]:"#8a5a2b",[ST]:"#8a8094",[WH]:"#e0b84a",[FL]:"#f2a6c8",[CH]:"#120a2e",[FI]:"#b06bff",[SP]:"#c2bcd2",[AP]:"#6a5560",[XP]:"#9a7470",[PZ]:"#c8b89c",[SO]:"#6b4a30",[FA]:"#cfe8ff"};
let MINI=null;
function worldMinimap(){
  if(MINI)return MINI;
  const c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d");
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=I(x,y);g.fillStyle=O[i]&&SOLIDO.has(O[i])&&O[i]!==WALL?"#1f3d22":O[i]===WALL?"#6e6466":MMC[G[i]];g.fillRect(x,y,1,1)}
  g.fillStyle="#2a1e3a";for(const s of STRS)g.fillRect(s.x,s.y,s.w,s.h);
  g.fillStyle="#ffd24a";for(const p of POIS)g.fillRect(p.px/TS|0,p.py/TS|0,1,1);
  return MINI=c;
}
