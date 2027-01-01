// Geometry, labels and WebGL2 drawing for the light store (see lite.mjs).
import {label} from "./order.mjs";

export const SECTIONS={fruit:"Mevalar",veg:"Sabzavotlar",herbs:"Ko‘katlar",non:"Non",bread:"Buxanka non",pastry:"Pishiriqlar",
  cake:"Tortlar",milk:"Sut",kefir:"Kefir, ayron",yogurt:"Yogurt",cream:"Qaymoq",cheese:"Pishloq",butter:"Sariyog‘",
  eggs:"Tuxum",sausage:"Kolbasa",meat:"Go‘sht",salads:"Salatlar",fish:"Baliq",dumplings:"Chuchvara",
  frozenveg:"Muzlatilgan",icecream:"Muzqaymoq",groats:"Yorma",pasta:"Makaron",noodles:"Ugra",flour:"Un, shakar",
  oil:"Yog‘",canned:"Konservalar",sauce:"Souslar",cereal:"Nonushta",tea:"Choy",coffee:"Qahva",chocolate:"Shokolad",
  cookies:"Pechenye",candy:"Konfetlar",gum:"Saqich",chips:"Chips",nuts:"Yong‘oqlar",popcorn:"Popkorn",water:"Suv",
  soda:"Gazli ichimlik",juice:"Sharbat",energy:"Energetik",oral:"Og‘iz gigiyenasi",hair:"Soch parvarishi",
  body:"Tana parvarishi",skin:"Teri parvarishi",deo:"Dezodorant",pads:"Gigiyena",laundry:"Kir yuvish",
  cleaning:"Tozalash",paper:"Qog‘oz",babyfood:"Bolalar ovqati",diapers:"Tagliklar",petfood:"Hayvon ozuqasi",
  stationery:"Kanselyariya",toys:"O‘yinchoqlar",kitchen:"Oshxona"};
export const EYE=1.6,AISLE=3.8,FRONT=7,LANE=1.8;
export const money=n=>n.toLocaleString("ru-RU")+" so‘m";
const BAY=1.6,PER_BAY=9,BAYS=12;

const GREEN=[.16,.48,.18],DARK=[.12,.34,.14],YELLOW=[.98,.85,0],ORANGE=[.91,.38,.14],WHITE=[.95,.95,.92],
  BLACK=[.1,.1,.11],SKIN=[.86,.66,.52],STEEL=[.62,.65,.66];
const PRODUCE=new Set(["fruit","veg","herbs"]),BOTTLES=new Set(["water","soda","energy","oil","sauce"]),
  CARTONS=new Set(["juice","milk","kefir"]);
// Fruit and vegetable colours, matched against the product id.
const COLOURS=[["banana",[1,.84,.1]],["semerenko",[.55,.78,.2]],["gala",[.92,.35,.18]],["apple",[.8,.1,.12]],
  ["pear",[.78,.8,.24]],["grape",[.32,.14,.38]],["orange|mandarin|apelsin",[1,.53,.04]],["lemon",[1,.9,.15]],
  ["peach|apricot",[.98,.55,.3]],["pomegranate",[.66,.06,.12]],["tomato",[.86,.12,.08]],["cucumber",[.18,.5,.14]],
  ["carrot",[.95,.45,.05]],["potato",[.7,.54,.32]],["onion",[.85,.62,.2]],["garlic",[.93,.9,.84]],
  ["beet",[.45,.05,.2]],["eggplant",[.25,.08,.3]],["pepper",[.85,.2,.08]],["cabbage",[.66,.82,.45]]];

function hsl(h,s,l){
  const f=n=>{const k=(n+h/30)%12;return l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1))};
  return [f(0),f(8),f(4)];
}

// Categories fill bays, bays fill both sides of each aisle.
function plan(products){
  const groups=new Map();
  for(const p of products){
    if(!groups.has(p.cat))groups.set(p.cat,[]);
    groups.get(p.cat).push(p);
  }
  const bays=[];
  for(const [cat,list] of groups)
    for(let i=0;i<list.length;i+=PER_BAY)bays.push({cat,first:i===0,list:list.slice(i,i+PER_BAY)});
  const aisles=Math.ceil(bays.length/(BAYS*2));
  bays.forEach((bay,i)=>{
    bay.side=Math.floor(i/BAYS)%2?1:-1;
    bay.x=Math.floor(i/(BAYS*2))*AISLE;
    bay.z=-(i%BAYS)*BAY-BAY/2;
  });
  return {bays,aisles,length:BAYS*BAY};
}

// One 4096 px texture. The top four rows hold the logo and shop signs, the rest
// holds one cell per product (package front above, price tag below).
function atlas(bays,logo){
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=4096;
  const g=canvas.getContext("2d");
  g.textAlign="center";g.textBaseline="middle";
  const rect=(x,y,w,h)=>[x/4096,y/4096,w/4096,h/4096];
  const panel=(x,y,w,h,back,lines)=>{
    g.fillStyle=back;g.fillRect(x,y,w,h);
    for(const [text,size,colour,at] of lines){
      g.fillStyle=colour;g.font="900 "+size+"px sans-serif";g.fillText(text,x+w/2,y+h*at,w-16);
    }
    return rect(x,y,w,h);
  };
  g.drawImage(logo,0,0,416,512);
  const art={
    logo:rect(0,0,416,512),
    slogan:panel(432,0,640,128,"#2f7d32",[["Bizda arzonroq",68,"#fadf00",.52]]),
    sale:panel(1088,0,320,400,"#e96023",[["CHEGIRMA",54,"#ffffff",.2],["−20%",130,"#fadf00",.54],["HAVAS",54,"#ffffff",.86]]),
    weekly:panel(1424,0,320,400,"#fadf00",[["HAFTA",70,"#2f7d32",.22],["NARXI",70,"#2f7d32",.44],["#xalqxizmatida",36,"#c63d12",.8]]),
    till1:panel(1760,0,384,128,"#2f7d32",[["KASSA 1",72,"#ffffff",.53]]),
    till2:panel(2160,0,384,128,"#2f7d32",[["KASSA 2",72,"#ffffff",.53]])
  };
  const wrap=(text,max,lines)=>{
    const out=[""];
    for(const word of text.split(" ")){
      const next=(out.at(-1)+" "+word).trim();
      if(g.measureText(next).width<=max||!out.at(-1))out[out.length-1]=next;
      else out.push(word);
    }
    return out.slice(0,lines);
  };
  let cell=32*4;
  const take=width=>{
    if(cell%32+width>32)cell+=32-cell%32;
    const x=cell%32*128,y=Math.floor(cell/32)*128;
    cell+=width;
    return [x,y];
  };
  const fronts=new Map(),tags=new Map(),signs=new Map();
  for(const bay of bays){
    for(const p of bay.list){
      const [x,y]=take(1),hue=(p.index*47)%360;
      g.fillStyle="hsl("+hue+" 62% 40%)";g.fillRect(x,y,128,96);
      g.fillStyle="#fffdf2";g.fillRect(x+5,y+14,118,68);
      g.fillStyle="#17301a";g.font="bold 19px sans-serif";
      wrap(label(p),110,3).forEach((line,i,all)=>g.fillText(line,x+64,y+49+(i-(all.length-1)/2)*21,110));
      fronts.set(p,rect(x,y,128,96));
      tags.set(p,panel(x,y+96,128,32,"#fadf00",[[money(p.price),21,"#17301a",.55]]));
    }
    if(bay.first){
      const [x,y]=take(2);
      signs.set(bay,panel(x,y,256,96,"#2f7d32",[[SECTIONS[bay.cat]||bay.cat,34,"#ffffff",.52]]));
    }
  }
  return {canvas,art,fronts,tags,signs};
}

export function buildScene(products,logo){
  const {bays,aisles,length}=plan(products),{canvas,art,fronts,tags,signs}=atlas(bays,logo);
  const boxes=[],balls=[],tubes=[],items=[],walls=[],tills=[],solids=[],spots=new Map();
  const add=list=>(x,y,z,w,h,d,color,extra)=>{
    const shape={at:[x,y,z],size:[w,h,d],color,...extra};
    list.push(shape);return shape;
  };
  const box=add(boxes),ball=add(balls),tube=add(tubes);
  const width=(aisles-1)*AISLE,door=width/2,left=-2.2,right=width+2.2,span=right-left,back=-length-3;

  // Floor, pavement and walls.
  box(door,-.06,(back+FRONT)/2,span,.1,FRONT-back,[.84,.83,.79]);
  box(door,-.09,(FRONT+19)/2,span+14,.1,19-FRONT,[.66,.66,.65]);
  for(const x of [left,right]){
    box(x,1.5,(back+FRONT)/2,.12,3,FRONT-back,WHITE);
    box(x,2.5,(back+FRONT)/2,.16,.24,FRONT-back,GREEN);
  }
  box(door,1.5,back,span,3,.12,WHITE);
  box(door,2.5,back+.05,span,.24,.08,GREEN);
  box(door,2.1,back+.1,1.5,1.85,.05,WHITE,{tex:art.logo,facing:2});

  // Shelves.
  for(const bay of bays){
    const {x,z,side}=bay,facing=-side,at=depth=>x+side*depth;
    const before=[boxes.length,balls.length,tubes.length];
    walls.push(box(at(1.6),1,z,.08,2,BAY,WHITE));
    box(at(1.6),2.04,z,.12,.1,BAY,GREEN);
    for(const edge of [-BAY/2,BAY/2])box(at(1.3),1,z+edge,.6,2,.03,STEEL);
    for(const y of [.1,.7,1.3]){
      box(at(1.28),y,z,.56,.05,BAY-.04,WHITE);
      box(at(.995),y-.015,z,.012,.09,BAY-.04,YELLOW);
    }
    bay.list.forEach((p,i)=>{
      const pz=z+(i%3-1)*.5,shelf=1.3-Math.floor(i/3)*.6,base=shelf+.03,hue=(p.index*47)%360;
      items.push({at:[at(1.25),base+.22,pz],size:[.52,.44,.48],p});
      spots.set(p,{aisle:x,x,z:pz,y:base+.2,yaw:side<0?Math.PI/2:-Math.PI/2,pitch:Math.atan2(base+.2-EYE,1.1)});
      box(at(.982),shelf-.015,pz,.01,.085,.38,YELLOW,{tex:tags.get(p),facing});
      const plate=(y,h)=>box(at(1.04),y,pz,.012,h,.38,WHITE,{tex:fronts.get(p),facing});
      if(PRODUCE.has(p.cat))crate(p,at,side,base,pz);
      else if(BOTTLES.has(p.cat)){
        const colour=hsl(hue,.6,.38);
        for(const dz of [-.14,0,.14])for(const depth of [1.14,1.3]){
          tube(at(depth),base+.14,pz+dz,.12,.28,.12,colour);
          tube(at(depth),base+.31,pz+dz,.05,.06,.05,colour);
          tube(at(depth),base+.35,pz+dz,.056,.025,.056,YELLOW);
        }
        plate(base+.13,.17);
      }else if(CARTONS.has(p.cat)){
        for(const dz of [-.14,0,.14]){
          box(at(1.2),base+.18,pz+dz,.24,.36,.125,hsl(hue,.55,.52));
          box(at(1.2),base+.375,pz+dz,.06,.03,.125,WHITE);
          tube(at(1.13),base+.4,pz+dz,.04,.03,.04,ORANGE);
        }
        plate(base+.17,.22);
      }else{
        box(at(1.22),base+.17,pz,.3,.34,.4,hsl(hue,.55,.45),{tex:fronts.get(p),facing});
        box(at(1.46),base+.17,pz,.14,.34,.4,hsl(hue,.5,.34));
      }
    });
    // Tag the bay's shapes with its aisle, so hidden aisles can be skipped.
    [boxes,balls,tubes].forEach((list,i)=>{for(const shape of list.slice(before[i]))shape.aisle=x/AISLE});
    if(bay.first)box(at(1.02),2.3,z,.04,.52,1.4,GREEN,{tex:signs.get(bay),facing});
  }

  // A green crate heaped with fruit or vegetables.
  function crate(p,at,side,base,pz){
    const colour=(COLOURS.find(([k])=>new RegExp(k).test(p.id))||[0,[.3,.62,.2]])[1],long=/banana|cucumber|carrot/.test(p.id);
    box(at(1.24),base+.01,pz,.5,.02,.47,DARK);
    box(at(1.48),base+.1,pz,.02,.18,.47,GREEN);
    box(at(1.0),base+.045,pz,.02,.07,.47,GREEN);
    for(const dz of [-.235,.235])box(at(1.24),base+.07,pz+dz,.5,.12,.018,GREEN);
    const size=long?[.17,.07,.07]:p.cat==="herbs"?[.12,.09,.1]:[.115,.11,.115];
    for(let row=0;row<3;row++)for(let col=0;col<4;col++){
      const tone=.9+((row*3+col)%4)*.05;
      ball(at(1.07+row*.15),base+.075+row*.04,pz-.17+col*.113,...size,colour.map(v=>Math.min(1,v*tone)));
    }
  }

  // Shopfront: yellow fascia, green windows, doors, signs and bunting.
  const out=FRONT+.14,flat=(x,y,w,h,color,extra)=>box(x,y,FRONT,w,h,.22,color,extra);
  const sign=(x,y,z,w,h,tex,facing=2)=>box(x,y,z,w,h,.04,WHITE,{tex,facing});
  flat(door,3.15,span,.9,YELLOW);
  box(door,3.75,FRONT+.1,span+.6,.3,.7,GREEN);
  for(const x of [left+.2,right-.2,door-1.6,door+1.6])flat(x,1.35,.4,2.7,YELLOW);
  for(const [from,to] of [[left+.4,door-1.8],[door+1.8,right-.4]]){
    const mid=(from+to)/2,w=to-from;
    flat(mid,.5,w,1,GREEN);
    flat(mid,2.62,w,.16,GREEN);
    for(let i=0;i<=Math.round(w/1.5);i++)flat(from+i*w/Math.round(w/1.5),1.35,.1,2.7,GREEN);
    sign(mid,.5,out,2.6,.52,art.slogan);
  }
  for(const x of [door-1.35,door+1.35])flat(x,1.35,.1,2.7,GREEN);
  flat(door,2.62,2.8,.16,GREEN);
  for(const dx of [-3,3]){
    sign(door+dx,1.85,out,.95,1.19,art.sale);
    sign(door+dx*1.6,1.85,out,.95,1.19,art.weekly);
  }
  for(const dx of [-6.6,6.6])sign(door+dx,1.9,out,1,1.23,art.logo);
  sign(door,3.95,FRONT+.52,1.55,1.9,art.logo);
  box(door,-.02,FRONT+.75,span,.08,1.1,[.78,.5,.47]);
  for(let i=0,x=left;x<=right;i++,x+=.42){
    const drop=Math.abs(Math.sin(i*.42))*.22;
    if(Math.abs(x-door)>1)box(x,4.35-drop,FRONT+.5,.16,.24,.02,[GREEN,YELLOW,WHITE][i%3]);
  }
  solids.push([left,door-1.35,FRONT-.25,FRONT+.25],[door+1.35,right,FRONT-.25,FRONT+.25]);

  // Two manned checkouts beside the entrance.
  for(const [i,x] of [door+3.2,door+6.4].entries()){
    const z=4.2;
    tills.push(box(x,.46,z,1.9,.92,.72,WHITE));
    box(x,.95,z,1.98,.06,.8,STEEL);
    box(x+.35,.99,z,1,.02,.46,BLACK);
    box(x,.1,z-.37,1.9,.2,.02,GREEN);
    sign(x,.6,z-.39,1,.33,i?art.till2:art.till1,3);
    box(x,2.75,z,.03,.8,.03,STEEL);
    sign(x,2.3,z,1.2,.4,i?art.till2:art.till1,3);
    // Monitor, card terminal and goods on the belt.
    box(x-.55,1.08,z+.1,.06,.2,.06,BLACK);
    box(x-.55,1.33,z+.1,.46,.32,.05,BLACK);
    box(x-.55,1.33,z+.07,.4,.26,.01,[.25,.55,.75]);
    box(x-.12,1.04,z-.18,.14,.12,.18,BLACK);
    box(x+.25,1.1,z,.14,.2,.14,ORANGE);
    ball(x+.55,1.06,z,.13,.12,.13,[.8,.1,.12]);
    // The cashier: green uniform and white headscarf.
    const cz=z+.72;
    box(x-.4,.45,cz,.34,.9,.24,BLACK);
    box(x-.4,1.17,cz,.46,.56,.28,GREEN);
    box(x-.4,1.17,cz-.15,.1,.56,.01,WHITE);
    for(const dx of [-.29,.29]){
      box(x-.4+dx,1.17,cz,.1,.5,.14,GREEN);
      ball(x-.4+dx,.9,cz,.1,.11,.1,SKIN);
    }
    ball(x-.4,1.66,cz+.03,.36,.4,.34,WHITE);
    ball(x-.4,1.65,cz-.06,.24,.28,.22,SKIN);
    for(const dx of [-.05,.05])ball(x-.4+dx,1.68,cz-.165,.035,.035,.02,BLACK);
    box(x-.4,1.44,cz-.03,.4,.14,.26,WHITE);
    solids.push([x-1.05,x+1.05,z-.45,cz+.3]);
  }
  const tillSpots=[door+3.2].map(x=>({aisle:x,x,z:2.7,yaw:Math.PI,pitch:-.2}));
  return {boxes,balls,tubes,aisleEnd:-length-.3,items,walls,tills,solids,spots,bays,width,length,door,till:tillSpots[0],image:canvas};
}

const VERTEX=`#version 300 es
layout(location=0) in vec3 pos; layout(location=1) in vec3 normal; layout(location=2) in vec2 uv;
layout(location=3) in vec3 center; layout(location=4) in vec3 size; layout(location=5) in vec3 color;
layout(location=6) in vec4 tex; layout(location=7) in float facing;
uniform mat4 view; out vec2 vUv; out vec3 vColor; out float vTex;
void main(){
  vec3 front=facing>2.5?vec3(0,0,-1):facing>1.5?vec3(0,0,1):facing>0.?vec3(1,0,0):vec3(-1,0,0);
  vTex=tex.z>0.&&dot(normal,front)>.9?1.:0.;
  vUv=tex.xy+uv*tex.zw;
  vec3 n=normalize(normal/size);
  vColor=color*(.76+.22*n.y+.1*abs(n.z)+.04*n.x);
  gl_Position=view*vec4(center+pos*size,1);
}`;
const FRAGMENT=`#version 300 es
precision mediump float;
in vec2 vUv; in vec3 vColor; in float vTex; uniform sampler2D map; out vec4 color;
void main(){ vec4 t=texture(map,vUv); color=vTex>.5?t:vec4(vColor,1); }`;

// Unit meshes as position, normal, uv.
function cube(){
  const faces=[[[1,0,0],[0,0,-1],[0,1,0]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,0,1],[1,0,0],[0,1,0]],
    [[0,0,-1],[-1,0,0],[0,1,0]],[[0,1,0],[1,0,0],[0,0,-1]],[[0,-1,0],[1,0,0],[0,0,1]]];
  const out=[];
  for(const [n,r,u] of faces)for(const [s,t] of [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]])
    out.push(...n.map((v,i)=>v/2+r[i]*(s-.5)+u[i]*(.5-t)),...n,s,t);
  return out;
}
function sphere(){
  const out=[],at=(i,j)=>{
    const a=i/6*Math.PI,b=j/9*2*Math.PI,n=[Math.sin(a)*Math.cos(b),Math.cos(a),Math.sin(a)*Math.sin(b)];
    return [...n.map(v=>v/2),...n,0,0];
  };
  for(let i=0;i<6;i++)for(let j=0;j<9;j++)
    out.push(...at(i,j),...at(i+1,j),...at(i+1,j+1),...at(i,j),...at(i+1,j+1),...at(i,j+1));
  return out;
}
function cylinder(){
  const out=[],point=(j,y,n)=>{
    const a=j/10*2*Math.PI,x=Math.cos(a),z=Math.sin(a);
    return [x/2,y,z/2,...(n||[x,0,z]),0,0];
  };
  for(let j=0;j<10;j++){
    out.push(...point(j,-.5),...point(j,.5),...point(j+1,.5),...point(j,-.5),...point(j+1,.5),...point(j+1,-.5));
    out.push(0,.5,0,0,1,0,0,0,...point(j,.5,[0,1,0]),...point(j+1,.5,[0,1,0]));
  }
  return out;
}

export function createRenderer(canvas,scene){
  const gl=canvas.getContext("webgl2",{antialias:false,powerPreference:"high-performance"});
  if(!gl)return null;
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,VERTEX],[gl.FRAGMENT_SHADER,FRAGMENT]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  function attributes(data,layout,stride,divisor){
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
    let offset=0;
    for(const [index,count] of layout){
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index,count,gl.FLOAT,false,stride*4,offset*4);
      gl.vertexAttribDivisor(index,divisor);
      offset+=count;
    }
  }
  const batches=[[cube(),scene.boxes],[sphere(),scene.balls],[cylinder(),scene.tubes]].flatMap(([mesh,list])=>
    [...Map.groupBy?.(list,b=>b.aisle)??[[undefined,list]]].map(([aisle,group])=>{
      const array=gl.createVertexArray();
      gl.bindVertexArray(array);
      attributes(mesh,[[0,3],[1,3],[2,2]],8,0);
      attributes(group.flatMap(b=>[...b.at,...b.size,...b.color,...(b.tex||[0,0,0,0]),b.facing||1]),
        [[3,3],[4,3],[5,3],[6,4],[7,1]],14,1);
      return {aisle,array,vertices:mesh.length/8,count:group.length};
    }));
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,scene.image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(.62,.78,.93,1);
  const view=gl.getUniformLocation(program,"view");
  return camera=>{
    // Old graphics chips are fill-rate bound, so cap the drawing resolution.
    const scale=Math.min(1,1100/canvas.clientWidth);
    const width=Math.round(canvas.clientWidth*scale),height=Math.round(canvas.clientHeight*scale);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
    gl.viewport(0,0,width,height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(view,false,matrix(camera,width/height));
    // Between the shelves, which are taller than the shopper, far aisles are hidden.
    const shelved=camera.z<=.3&&camera.z>=scene.aisleEnd;
    for(const batch of batches){
      if(shelved&&batch.aisle!==undefined&&Math.abs(batch.aisle-camera.x/AISLE)>1.3)continue;
      gl.bindVertexArray(batch.array);
      gl.drawArraysInstanced(gl.TRIANGLES,0,batch.vertices,batch.count);
    }
  };
}

export const TAN=Math.tan(35*Math.PI/180);
export function basis({yaw,pitch}){
  const s=Math.sin(yaw),c=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
  return {right:[c,0,-s],up:[s*sp,cp,c*sp],forward:[-s*cp,sp,-c*cp]};
}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// Column-major projection × view.
function matrix(camera,aspect){
  const {right,up,forward}=basis(camera),eye=[camera.x,EYE,camera.z];
  const near=.08,far=90,a=(far+near)/(far-near),b=-2*far*near/(far-near);
  const rows=[
    [...right.map(v=>v/(TAN*aspect)),-dot(right,eye)/(TAN*aspect)],
    [...up.map(v=>v/TAN),-dot(up,eye)/TAN],
    [...forward.map(v=>v*a),-dot(forward,eye)*a+b],
    [...forward,-dot(forward,eye)]
  ];
  return new Float32Array([0,1,2,3].flatMap(col=>rows.map(row=>row[col])));
}

// Distance along a ray to a box, or Infinity.
export function hit(origin,dir,box){
  let near=0,far=Infinity;
  for(let i=0;i<3;i++){
    const a=(box.at[i]-box.size[i]/2-origin[i])/dir[i],b=(box.at[i]+box.size[i]/2-origin[i])/dir[i];
    near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
  }
  return near<=far?near:Infinity;
}
