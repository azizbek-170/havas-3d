// Light WebGL2 store for devices without WebGPU. It reuses the main store's
// catalogue and cart, plus the voice and order modules. Open with ?lite to force it.
import {catalog,label,amount} from "./order.mjs";
import {Voice} from "./speech.mjs";
import {SECTIONS,EYE,AISLE,FRONT,LANE,TAN,money,buildScene,createRenderer,basis,hit} from "./lite-scene.mjs";

async function hasWebGPU(){
  try{return !!(navigator.gpu&&await navigator.gpu.requestAdapter())}catch{return false}
}

const STYLE=`
body>:not(#lite){display:none!important}
#lite{position:fixed;inset:0;z-index:2147483000;background:#dbe6d6;font:15px/1.4 system-ui,sans-serif;color:#17301a}
#lite canvas{width:100%;height:100%;display:block;touch-action:none;cursor:grab}
#lite button,#lite select,#lite input{font:inherit;color:inherit;border:1px solid #356c2d55;border-radius:10px;padding:8px 12px;background:#fff}
#lite button{cursor:pointer}
#lite button:disabled{opacity:.45;cursor:default}
#lite .go{background:#356c2d;color:#fff;font-weight:700}
#lite header{position:absolute;top:10px;left:10px;right:10px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;pointer-events:none}
#lite header>*{pointer-events:auto}
#lite header strong{background:#356c2d;color:#fff;border-radius:10px;padding:8px 14px}
#lite header small{background:#fffd;border-radius:8px;padding:5px 9px}
#lite nav{position:absolute;bottom:12px;left:0;right:0;display:flex;justify-content:center;gap:8px;flex-wrap:wrap}
#lite section{position:absolute;right:12px;bottom:68px;width:min(370px,calc(100% - 24px));max-height:calc(100% - 150px);overflow:auto;background:#fffdf4;border:2px solid #356c2d;border-radius:14px;padding:14px;box-sizing:border-box}
#lite section[hidden],#lite [hidden]{display:none}
#lite section input{width:100%;box-sizing:border-box}
#lite .row{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:7px 0}
#lite .row span{flex:1}
#lite footer{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:10px}
#lite .warn{color:#9a3b00}
#lite .receipt{background:#fff;border:1px dashed #999;border-radius:6px;padding:10px 12px;margin:8px 0;font:13px/1.5 Consolas,monospace;color:#222;white-space:pre-wrap}`;

function install(app,logo){
  const scene=buildScene(app.products,logo),{items,walls,tills,solids,spots,bays,width,length,door}=scene;

  const style=document.createElement("style");style.textContent=STYLE;
  const root=document.createElement("div");root.id="lite";
  root.innerHTML='<canvas aria-label="Havas do‘koni"></canvas>'+
    '<header><strong>Havas · yengil 3D</strong><select aria-label="Bo‘limga o‘tish"><option value="">Bo‘limga o‘tish…</option></select>'+
    '<small>W A S D yoki strelkalar · sichqoncha bilan suring · mahsulotni bosing</small></header>'+
    '<section id="product" hidden></section>'+
    '<section id="cart" hidden></section>'+
    '<section id="till" hidden></section>'+
    '<section id="voice" hidden><p id="status" role="status"></p><input maxlength="450" autocomplete="off" placeholder="Masalan, ikkita non va bir kilo olma" aria-label="Xarid ro‘yxati">'+
    '<div id="preview"></div><p class="warn"></p><footer><button id="listen">Gapirish</button><button id="stop" hidden>Bekor qilish</button><button id="start" class="go">Yig‘ishni boshlash</button></footer></section>'+
    '<nav><button id="forward">▲ Oldinga</button><button id="open-voice" class="go">🎤 Ovozli xarid (V)</button><button id="open-cart">Savat</button><button id="go-till">Kassa</button></nav>';
  const $=s=>root.querySelector(s);
  const draw=createRenderer($("canvas"),scene);
  if(!draw)return;
  document.head.append(style);document.body.append(root);

  const camera={x:door,z:14.5,yaw:0,pitch:.07},keys=new Set();
  const panels=["#product","#cart","#voice","#till"].map($);
  const show=panel=>{for(const s of panels)s.hidden=s!==panel};
  const el=(tag,text,className)=>Object.assign(document.createElement(tag),{textContent:text??"",className:className||""});
  const button=(text,onclick,className)=>Object.assign(el("button",text,className),{onclick,type:"button"});

  // Cart and product card.
  let selected;
  function productCard(){
    const p=selected,panel=$("#product"),count=app.cart.count(p.id);
    const row=el("div",null,"row");
    const minus=button("−",()=>{app.cart.remove(p.id);productCard()});
    minus.disabled=!count;
    row.append(el("span","Savatda: "+(count?amount(p,count):"yo‘q")),minus,button("+ Savatga",()=>{app.cart.add(p.id);productCard()},"go"));
    const foot=el("footer");foot.append(button("Yopish",()=>show()));
    panel.replaceChildren(el("strong",label(p)),el("div",(p.unit==="kg"?p.portion+" kg":p.size||"1 dona")+" · "+money(p.price)),row,foot);
  }
  function cartPanel(){
    const panel=$("#cart");
    panel.replaceChildren(el("strong","Savat"));
    for(const {product:p,count,sum} of app.cart.lines){
      const row=el("div",null,"row");
      row.append(el("span",label(p)+" · "+amount(p,count)+" · "+money(sum)),
        button("−",()=>app.cart.remove(p.id)),button("+",()=>app.cart.add(p.id)));
      panel.append(row);
    }
    const total=el("p",app.cart.empty?"Savat bo‘sh.":"Jami: "+money(app.cart.totals.sum));
    const pay=button("Kassaga borish",goTill,"go");
    pay.disabled=app.cart.empty;
    const foot=el("footer");foot.append(button("Yopish",()=>show()),pay);
    panel.append(total,foot);
  }
  // Checkout: pay at the counter, then get a receipt. No real money moves.
  function tillPanel(){
    const panel=$("#till"),foot=el("footer");
    foot.append(button("Yopish",()=>show()));
    panel.replaceChildren(el("strong","Kassa 1"));
    if(app.cart.empty)panel.append(el("p","Savat bo‘sh. Avval mahsulot oling."));
    else{
      for(const {product:p,count,sum} of app.cart.lines){
        const row=el("div",null,"row");
        row.append(el("span",label(p)+" · "+amount(p,count)),el("b",money(sum)));
        panel.append(row);
      }
      panel.append(el("p","To‘lanadi: "+money(app.cart.totals.sum)));
      foot.append(button("Naqd pul",()=>pay("Naqd pul"),"go"),button("Plastik karta",()=>pay("Plastik karta"),"go"));
    }
    panel.append(foot);
  }
  function pay(method){
    const {sum,vat}=app.cart.totals;
    if(app.cart.empty)return;
    const lines=app.cart.lines.map(({product:p,count,sum})=>label(p)+"\n  "+amount(p,count)+" = "+money(sum));
    const receipt=el("div",["HAVAS · demo chek",new Date().toLocaleString("ru-RU"),"",...lines,"",
      "JAMI: "+money(sum),"shu jumladan QQS: "+money(Math.round(vat)),"To‘lov turi: "+method,"",
      "Haqiqiy to‘lov olinmadi. Xaridingiz uchun rahmat!"].join("\n"),"receipt");
    app.cart.clear();
    const foot=el("footer");foot.append(button("Yopish",()=>show()));
    $("#till").replaceChildren(el("strong","To‘lov qabul qilindi (demo)"),receipt,foot);
  }
  function badge(){
    $("#open-cart").textContent=app.cart.empty?"Savat":"Savat · "+money(app.cart.totals.sum);
    if(!$("#cart").hidden)cartPanel();
  }
  app.cart.on(badge);badge();
  $("#go-till").onclick=goTill;
  $("#open-cart").onclick=()=>{cartPanel();show($("#cart"))};

  // Walking. Counters and the shopfront are solid; between shelves stay in the aisle.
  const shelved=z=>z<=.3&&z>=-length-.3;
  const aisleAt=x=>Math.max(0,Math.min(width,Math.round(x/AISLE)*AISLE));
  const inside=(x,z)=>x>-1.9&&x<width+1.9&&z>-length-2.5&&z<16&&
    !solids.some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d)&&(!shelved(z)||Math.abs(x-aisleAt(x))<.75);
  function walk(forward,strafe,dt){
    const s=Math.sin(camera.yaw),c=Math.cos(camera.yaw),step=2.8*dt;
    const x=camera.x+(-s*forward+c*strafe)*step,z=camera.z+(-c*forward-s*strafe)*step;
    if(inside(x,camera.z))camera.x=x;
    if(inside(camera.x,z))camera.z=z;
  }

  const jump=$("select");
  for(const bay of bays)if(bay.first){
    const option=el("option",SECTIONS[bay.cat]||bay.cat);
    option.value=bays.indexOf(bay);jump.append(option);
  }
  jump.onchange=()=>{
    const bay=bays[jump.value];
    if(bay&&!route)Object.assign(camera,{x:bay.x,z:bay.z,yaw:bay.side<0?Math.PI/2:-Math.PI/2,pitch:-.15});
    jump.value="";jump.blur();
  };

  // Walking on autopilot: to shelves for the list, then to the checkout.
  let route;
  function pathTo(spot){
    const points=[],here=aisleAt(camera.x),inAisle=shelved(camera.z)&&Math.abs(camera.x-here)<1;
    if(inAisle&&here===spot.aisle)return [{x:here,z:camera.z},{x:spot.x,z:spot.z}];
    if(camera.z>FRONT-.3)points.push({x:door,z:FRONT+1.2},{x:door,z:FRONT-1.5},{x:door,z:LANE});
    else if(camera.z>.3)points.push({x:camera.x,z:LANE});
    else points.push({x:here,z:camera.z},{x:here,z:LANE});
    points.push({x:spot.aisle,z:LANE},{x:spot.x,z:spot.z});
    return points;
  }
  function travel(spot,wait,arrive){
    route.spot=spot;route.points=pathTo(spot);route.wait=wait;route.arrive=arrive;
  }
  function busy(on){
    $("#stop").hidden=!on;input.disabled=on;$("#listen").disabled=on;if(on)$("#start").disabled=true;
  }
  function nextStop(){
    const row=route.rows[route.index];
    if(!row){
      const done=route.done;
      finishRoute("Tayyor: "+done+" ta mahsulot savatga qo‘shildi.");
      if(done)goTill();
      return;
    }
    travel(spots.get(row.p),.7,()=>{
      route.index++;
      route.done+=app.cart.add(row.p.id,row.count)||0;
      nextStop();
    });
    $("#status").textContent=label(row.p)+" · "+amount(row.p,row.count)+" ga ketyapmiz…";
  }
  function goTill(){
    if(route||listening)return;
    route={};busy(true);
    show($("#voice"));$("#status").textContent="Kassaga ketyapmiz…";
    travel(scene.till,.2,()=>{finishRoute("Kassaga yetib keldik.");tillPanel();show($("#till"))});
  }
  function finishRoute(message){
    route=null;busy(false);
    refresh();$("#status").textContent=message;
  }
  const turn=(target,dt)=>{
    camera.yaw+=Math.atan2(Math.sin(target-camera.yaw),Math.cos(target-camera.yaw))*Math.min(1,dt*8);
  };
  function autopilot(dt){
    const point=route.points[0];
    if(point){
      const dx=point.x-camera.x,dz=point.z-camera.z,d=Math.hypot(dx,dz),step=3.8*dt;
      if(d<=step){camera.x=point.x;camera.z=point.z;route.points.shift();return}
      camera.x+=dx/d*step;camera.z+=dz/d*step;
      turn(Math.atan2(-dx,-dz),dt);camera.pitch+=(-.08-camera.pitch)*Math.min(1,dt*5);
      return;
    }
    turn(route.spot.yaw,dt);
    camera.pitch+=(route.spot.pitch-camera.pitch)*Math.min(1,dt*6);
    if((route.wait-=dt)<=0)route.arrive();
  }

  // Voice and typed list. Nothing starts until the button is pressed.
  const parse=catalog(app.products),voice=new Voice(),input=$("#voice input");
  let command,listening,finish;
  function refresh(){
    command=parse(input.value);
    $("#preview").replaceChildren(...command.rows.map(r=>{
      const row=el("div",null,"row");row.append(el("span",label(r.p)),el("b",amount(r.p,r.count)));return row;
    }));
    $("#voice .warn").textContent=command.issues.join(" · ");
    $("#start").disabled=!!listening||!!route||!command.rows.length;
  }
  function openVoice(){
    if(!route){$("#status").textContent="Ro‘yxatni ayting yoki yozing, so‘ng «Yig‘ishni boshlash»ni bosing.";refresh()}
    show($("#voice"));
  }
  function cancelListening(){listening?.abort();listening=null;finish=null;input.readOnly=false;$("#listen").textContent="Gapirish"}
  async function listen(){
    openVoice();
    if(route)return;
    if(listening){if(finish)finish();else{cancelListening();refresh()}return}
    const current=listening=new AbortController();
    input.readOnly=true;input.value="";refresh();
    $("#status").textContent="Mikrofon va nutq modeli tayyorlanyapti…";$("#listen").textContent="Bekor qilish";
    try{
      const text=await voice.listen({
        signal:current.signal,
        ready:stop=>{finish=stop;$("#status").textContent="Tinglayapman… Ro‘yxatni ayting.";$("#listen").textContent="Tugatish"},
        partial:text=>{input.value=text},
        finishing:()=>{finish=null;$("#status").textContent="Ro‘yxatni tekshiryapman…"}
      });
      if(listening!==current)return;
      input.value=text;
      $("#status").textContent=text?"Ro‘yxatni tekshiring va «Yig‘ishni boshlash»ni bosing.":"Nutq eshitilmadi. Yana ayting yoki yozing.";
    }catch(error){
      if(listening!==current)return;
      input.value="";
      $("#status").textContent=error.name==="NotAllowedError"?"Mikrofonga ruxsat berilmadi. Ro‘yxatni yozishingiz mumkin.":
        error.name==="NotFoundError"?"Mikrofon topilmadi. Ro‘yxatni yozing.":"Mikrofon yoki nutq modeli ishlamadi. Yozib ko‘ring.";
    }finally{
      if(listening===current){listening=null;finish=null;input.readOnly=false;$("#listen").textContent="Gapirish";refresh()}
    }
  }
  $("#open-voice").onclick=openVoice;
  $("#listen").onclick=listen;
  input.oninput=refresh;
  input.onkeydown=e=>{if(e.key==="Enter")$("#start").click()};
  $("#start").onclick=()=>{
    if(!command?.rows.length||listening||route)return;
    route={rows:command.rows,index:0,done:0};
    input.blur();busy(true);
    nextStop();
  };
  $("#stop").onclick=()=>finishRoute("Yig‘ish bekor qilindi. Olingan mahsulotlar savatda qoldi.");

  // Input. Keys are handled here only, so the hidden store never sees them.
  window.addEventListener("keydown",e=>{
    e.stopImmediatePropagation();
    if(e.code==="Escape"){
      if(route)$("#stop").click();
      cancelListening();show();return;
    }
    if(e.target.matches?.("input,select"))return;
    if(e.code==="KeyV"&&!e.repeat&&!e.ctrlKey&&!e.metaKey)listen();
    if(/^(Key[WASD]|Arrow)/.test(e.code)){e.preventDefault();keys.add(e.code)}
  },true);
  window.addEventListener("keyup",e=>keys.delete(e.code),true);
  window.addEventListener("blur",()=>keys.clear());
  const forward=$("#forward");
  forward.onpointerdown=e=>{forward.setPointerCapture(e.pointerId);keys.add("KeyW")};
  forward.onpointerup=forward.onpointercancel=()=>keys.delete("KeyW");

  const canvas=$("canvas");
  let drag;
  canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,moved:0};canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{
    if(!drag)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    drag.x=e.clientX;drag.y=e.clientY;drag.moved+=Math.abs(dx)+Math.abs(dy);
    if(route)return;
    camera.yaw+=dx*.005;
    camera.pitch=Math.max(-1,Math.min(.8,camera.pitch+dy*.004));
  };
  canvas.onpointercancel=()=>{drag=null};
  canvas.onpointerup=e=>{
    const click=drag&&drag.moved<8;drag=null;
    if(!click||route)return;
    const r=canvas.getBoundingClientRect();
    const sx=((e.clientX-r.left)/r.width*2-1)*TAN*r.width/r.height,sy=(1-(e.clientY-r.top)/r.height*2)*TAN;
    const {right,up,forward}=basis(camera),origin=[camera.x,EYE,camera.z];
    const dir=forward.map((v,i)=>v+right[i]*sx+up[i]*sy);
    let best=walls.reduce((d,w)=>Math.min(d,hit(origin,dir,w)),6),found;
    for(const item of items){const d=hit(origin,dir,item);if(d<best){best=d;found=item}}
    if(found){selected=found.p;productCard();show($("#product"))}
    else if(tills.some(t=>hit(origin,dir,t)<best)){tillPanel();show($("#till"))}
  };

  // Redraw only when something changed, which keeps weak machines cool.
  let last=performance.now(),seen="";
  function frame(now){
    const dt=Math.min(.1,(now-last)/1000);last=now;
    if(route)autopilot(dt);
    else{
      const press=(...codes)=>codes.some(c=>keys.has(c))?1:0;
      const move=press("KeyW","ArrowUp")-press("KeyS","ArrowDown"),side=press("KeyD")-press("KeyA");
      camera.yaw+=(press("ArrowLeft")-press("ArrowRight"))*dt*2;
      if(move||side)walk(move,side,dt);
    }
    const state=[camera.x,camera.z,camera.yaw,camera.pitch,canvas.clientWidth,canvas.clientHeight].join();
    if(state!==seen){seen=state;draw(camera)}
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

window.addEventListener("DOMContentLoaded",async()=>{
  if(!new URLSearchParams(location.search).has("lite")&&await hasWebGPU())return;
  if(!window.app?.products)return;
  const logo=new Image();
  logo.src=new URL("./brand/havas.svg",import.meta.url);
  await logo.decode();
  install(window.app,logo);
},{once:true});
