
(function(){
"use strict";
var el=document.getElementById("intro");
var I=window.__intro={active:true,ready:false,cbs:[],onReady:function(f){I.ready?f():I.cbs.push(f)}};
function fireReady(){ if(I.ready)return; I.ready=true; var c=I.cbs; I.cbs=[]; c.forEach(function(f){try{f()}catch(e){if(window.console)console.log(e)}}); }
if(document.body.hasAttribute("data-skip-intro")||/[?&]nointro/.test(location.search)||location.hash==="#cake"){ el.parentNode.removeChild(el); I.active=false; I.ready=true; return; }
window.__introHold=true;
var COLS=[["#dbecfa","#c9e1f7"],["#f7dfeb","#f2cfe0"],["#f6f1d4","#f0e6b8"],["#e9e1f9","#dccff5"],["#d9f2e9","#c5e9dc"],["#f9e5de","#f4d6cb"]];
var TEXTS=[["生日快乐", ""], ["希望你天天开心", "永远幸福"], ["今天也要开心呀", ""], ["所有的期待都如愿", ""], ["愿你每天都有好心情", ""], ["愿你被世界温柔以待", ""], ["今天是属于你的日子", "生日快乐 天天快乐"], ["新的一岁快乐", ""], ["岁岁平安", "年年有今朝"], ["愿你一直闪闪发光", ""], ["今天你最大", "心想事成"], ["好运常在", ""]];
var stage=document.getElementById("iStage"),scene=document.getElementById("iScene"),cal=document.getElementById("iCal"),center=document.getElementById("iCenter"),go=document.getElementById("iGo");
var N=0,cards=[],L={},T0=0,PATH=[];
// Equal-distance placement along a five-point star, starting at the top tip.
function star(t){
  var u=(t/(Math.PI*2))*10, k=Math.floor(u)%10, f=u-Math.floor(u);
  function point(i){ var a=-Math.PI/2+i*Math.PI/5,r=i%2?8.5:16;return {x:Math.cos(a)*r,y:Math.sin(a)*r}; }
  var a=point(k),b=point((k+1)%10);return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};
}
var PERIM=(function(){var M=2000,t=0,a=star(0);for(var i=1;i<=M;i++){var b=star(2*Math.PI*i/M);t+=Math.hypot(b.x-a.x,b.y-a.y);a=b;}return t;})();
function buildPath(n){
  var M=3000,P=[],acc=[0],prev=star(0);P.push(prev);
  for(var i=1;i<=M;i++){ var p=star(2*Math.PI*i/M); acc.push(acc[i-1]+Math.hypot(p.x-prev.x,p.y-prev.y)); P.push(p); prev=p; }
  var total=acc[M],out=[],j=0;
  for(var k=0;k<n;k++){ var tg=total*(.012+.976*k/(n-1)); while(acc[j]<tg)j++;
    var a=P[Math.max(0,j-6)],b=P[Math.min(M,j+6)]; out.push({x:P[j].x,y:P[j].y,ang:Math.atan2(b.y-a.y,b.x-a.x)}); }
  return out;
}
function layout(){
  var W=window.innerWidth,H=window.innerHeight,desk=W>=900&&W/H>=1;
  // star outer width about 88% of a phone screen (about 30% of a wide screen), card width about a quarter of it
  var starW=desk?Math.min(W*.58,H*.86):Math.min(W*.94,H*.66);
  var cw=Math.round(starW*.16), ch=Math.round(cw*.62);
  var s=(starW-cw)/32;
  var cy=H*(desk?.49:.46);
  L={W:W,H:H,cw:cw,ch:ch,s:s,cy:cy,cx:W/2};
  stage.style.setProperty("--cw",cw+"px"); stage.style.setProperty("--cr",Math.max(4,Math.round(cw*.06))+"px");
  var zh=cal.querySelector(".zh"),en=cal.querySelector(".en"),st=cal.querySelector(".stroke");
  var zfs=Math.round(Math.min(starW*.073,W*.09)); zh.style.fontSize=zfs+"px"; en.style.fontSize=Math.round(zfs*.6)+"px"; en.style.top=Math.round(zfs*1.12)+"px";
  st.style.top=Math.round(zfs*.6)+"px"; st.style.height=Math.round(zfs*1.1)+"px"; st.style.marginLeft=Math.round(-zfs*.75)+"px"; st.style.width=Math.max(2,Math.round(zfs*.035))+"px";
  cal.style.top=(cy-zfs*1.12)+"px";
  center.style.width=Math.min(W-40,Math.max(250,Math.round(starW*.62)))+"px"; center.style.height=Math.max(112,Math.round(starW*.27))+"px"; center.style.top=(H/2)+"px";
  center.querySelector("b").style.fontSize=Math.round(starW*.068)+"px"; center.querySelector("small").style.fontSize=Math.max(10,Math.round(starW*.032))+"px";
  el.style.setProperty("--zs",desk?"1.18":"1.0");
  cards.forEach(place);
}
function target(c){
  var p=PATH[c.k],x=L.cx+p.x*L.s,y=L.cy+p.y*L.s;
  // cards stay mostly level, leaning a little with the curve like a fanned deck
  var a=p.ang; while(a>Math.PI/2)a-=Math.PI; while(a<-Math.PI/2)a+=Math.PI;
  var r=Math.max(-7,Math.min(7,a*180/Math.PI*.07))+c.jit;
  return {x:x,y:y,r:r};
}
function place(c){
  var st=c.el.style; st.width=L.cw+"px"; st.height=L.ch+"px";
  var q=target(c),sc=""; st.setProperty("--fx",((q.x-L.cx)*.3).toFixed(1)+"px");st.setProperty("--fy",((q.y-L.cy)*.3-30).toFixed(1)+"px");st.setProperty("--t","translate("+(q.x-L.cw/2).toFixed(1)+"px,"+(q.y-L.ch/2).toFixed(1)+"px) rotate("+q.r.toFixed(2)+"deg)"+sc);
}
function makeCard(k){
  var d=document.createElement("div"); d.className="c"; var col=COLS[(k*5+(k>>2))%COLS.length];
  d.style.background="linear-gradient(100deg,#fbfbfe 0%,"+col[0]+" 45%,"+col[1]+" 100%)";
  var tx=TEXTS[(k*7+3)%TEXTS.length];
  d.innerHTML='<i class="hl">✦</i><i class="xx">×</i><b>'+tx[0]+(tx[1]?'<small>'+tx[1]+'</small>':'')+'</b>';
  var c={el:d,k:k,jit:(Math.random()-.5)*1.6,shown:false,t:0}; d.style.zIndex=String(10+k); return c;
}
function build(){
  var desk=window.innerWidth>=900&&window.innerWidth/window.innerHeight>=1;
  var W=window.innerWidth,H=window.innerHeight,hw=desk?Math.min(W*.58,H*.86):Math.min(W*.94,H*.66),cw=hw*.16,sc=(hw-cw)/32;
  N=90; PATH=buildPath(N);
  for(var k=0;k<N;k++){ var c=makeCard(k); c.t=DEAL0+(DEAL1-DEAL0)*Math.pow(k/(N-1),.97); cards.push(c); }
}
// Keep the completed star, then follow the reference's 3.2-second card fill.
// Allow the final wish to finish its entrance and remain readable before leaving.
var DEAL0=.2,DEAL1=4.2,PRE=0,UNR0=6.6,UNR1=7.1,FILL0=6.85,FILL1=10.05,centerT=10.3,zoomT=10.15,goT=12.7,shown=false,unr=0;
/* ---------- after the star: little cards pop up everywhere until the screen is full (canvas, pooled sprites) ---------- */
var FCOL=["#4fd3ee","#ff86c8","#d9ec4a","#ffb04a","#b892f2","#a3dbf8","#79e2b9","#ff9e9e","#f9d65c"];
var FTXT=["顺顺利利", "保持好心情", "好好照顾自己", "天冷了多穿衣服", "早点休息", "万事胜意", "平安喜乐", "天天开心", "生日快乐", "永远幸福", "所愿皆成真", "岁岁平安", "心想事成", "好运常在", "闪闪发光", "新的一岁快乐", "前程似锦", "一直做自己"];
var fc=document.getElementById("iFill"),fx=fc.getContext("2d"),fBase=document.createElement("canvas"),fbx=fBase.getContext("2d"),FC=[],fSpr={},fDone=0,fStatic=0,fDpr=1,fW=0,fH=0,exitT=0;
function fSprite(ci,ti){ var key=ci+"_"+ti; if(fSpr[key])return fSpr[key];
  // drawn exactly like the star cards (#intro .c): pastel gradient, white rim, ✦ and ×, bold wish with a soft second line
  var w=F.cw,h=F.ch,pd=Math.ceil(w*.08),d=fDpr,c=document.createElement("canvas"); c.width=Math.ceil((w+pd*2)*d); c.height=Math.ceil((h+pd*2)*d);
  var x=c.getContext("2d"); x.scale(d,d); x.translate(pd,pd); var r=Math.max(4,Math.round(w*.06)),col=COLS[ci],tx=TEXTS[ti];
  function rr(x0,y0,ww,hh,ra){ x.beginPath(); x.moveTo(x0+ra,y0); x.arcTo(x0+ww,y0,x0+ww,y0+hh,ra); x.arcTo(x0+ww,y0+hh,x0,y0+hh,ra); x.arcTo(x0,y0+hh,x0,y0,ra); x.arcTo(x0,y0,x0+ww,y0,ra); x.closePath(); }
  var a=100*Math.PI/180,dx=Math.sin(a),dy=-Math.cos(a),hl=(Math.abs(w*dx)+Math.abs(h*dy))/2,g=x.createLinearGradient(w/2-dx*hl,h/2-dy*hl,w/2+dx*hl,h/2+dy*hl);
  g.addColorStop(0,"#fbfbfe"); g.addColorStop(.45,col[0]); g.addColorStop(1,col[1]);
  x.save(); x.shadowColor="rgba(150,80,120,.12)"; x.shadowBlur=10; x.shadowOffsetY=4; rr(0,0,w,h,r); x.fillStyle=g; x.fill(); x.restore();
  x.save(); x.shadowColor="rgba(110,60,95,.2)"; x.shadowBlur=2; x.shadowOffsetY=1; rr(0,0,w,h,r); x.fillStyle=g; x.fill(); x.restore();
  rr(.5,.5,w-1,h-1,r); x.strokeStyle="rgba(255,255,255,.9)"; x.lineWidth=1; x.stroke();
  var fi=w*.095; x.fillStyle="rgba(92,78,90,.85)"; x.font=fi.toFixed(1)+"px -apple-system,PingFang SC,Hiragino Sans GB,Microsoft YaHei,sans-serif"; x.textBaseline="top";
  x.textAlign="left"; x.fillText("✦",w*.06,w*.045); x.textAlign="right"; x.fillText("×",w-w*.06,w*.045);
  var fs=w*.11; x.textAlign="center"; x.textBaseline="top"; x.fillStyle="#3b3238"; x.font="700 "+fs.toFixed(1)+"px -apple-system,PingFang SC,Hiragino Sans GB,Microsoft YaHei,sans-serif";
  if(x.letterSpacing!==undefined)x.letterSpacing=(fs*.04).toFixed(2)+"px";
  var ty=h*.40+fs*.125; x.fillText(tx[0],w/2,ty);
  if(tx[1]){ var f2=fs*.7; x.font="500 "+f2.toFixed(1)+"px -apple-system,PingFang SC,Hiragino Sans GB,Microsoft YaHei,sans-serif"; x.fillStyle="rgba(80,70,78,.5)"; x.fillText(tx[1],w/2,ty+fs*1.25+f2*.25); }
  return fSpr[key]={c:c,pd:pd}; }
var F={};
function fillLayout(){
  var W=L.W,H=L.H; fDpr=Math.min(2,window.devicePixelRatio||1); fW=W; fH=H;
  fc.width=Math.round(W*fDpr); fc.height=Math.round(H*fDpr); fBase.width=fc.width; fBase.height=fc.height;
  // The star needs small cards to preserve its points; the full-screen wishes
  // use the reference's larger card scale so their text remains legible.
  F.cw=Math.max(90,Math.round(L.cw*1.53)); F.ch=Math.round(F.cw*.62); fSpr={};
  // a jittered grid in shuffled order: random-looking like the reference, but it is guaranteed to cover the whole screen
  var gx=F.cw*.62,gy=F.ch*.62,nx=Math.ceil((W+F.cw*.4)/gx),ny=Math.ceil((H+F.ch*.4)/gy),P=[];
  for(var j=0;j<ny;j++)for(var i=0;i<nx;i++)P.push([i*gx-F.cw*.3+(Math.random()-.5)*gx*.24,j*gy-F.ch*.3+(Math.random()-.5)*gy*.24]);
  for(var e=0;e<Math.round(P.length*.35);e++)P.push([Math.random()*W-F.cw*.5,Math.random()*H-F.ch*.5]);
  for(i=P.length-1;i>0;i--){ var k=(Math.random()*(i+1))|0,tmp=P[i];P[i]=P[k];P[k]=tmp; }
  var n=Math.min(P.length,700); FC=[];
  for(i=0;i<n;i++){ var u=i/(n-1); FC.push({x:P[i][0],y:P[i][1],ci:(Math.random()*COLS.length)|0,ti:(Math.random()*TEXTS.length)|0,t:FILL0+(FILL1-FILL0)*Math.pow(u,.62),r:Math.random()}); }
  fDone=0; fStatic=0; fbx.setTransform(1,0,0,1,0,0); fbx.clearRect(0,0,fBase.width,fBase.height); window.__intro.fillN=n;
}
function fDraw(x,c,sc,al,dx,dy,rot){ var s=fSprite(c.ci,c.ti),w=s.c.width/fDpr,h=s.c.height/fDpr; x.save(); x.globalAlpha=al; x.translate((c.x+F.cw/2+(dx||0))*fDpr,(c.y+F.ch/2+(dy||0))*fDpr); if(rot)x.rotate(rot); x.scale(sc*fDpr,sc*fDpr); x.drawImage(s.c,-w/2,-h/2,w,h); x.restore(); }
function pop(k){ if(k>=1)return 1; if(k<=0)return .55; var e=1-Math.pow(1-k,3); return .55+.45*e+Math.sin(k*Math.PI)*.08; }
function fillFrame(t,now){
  if(t<FILL0-.05&&!exitT)return;
  while(fDone<FC.length&&FC[fDone].t+.2<=t){ fDraw(fbx,FC[fDone],1,1); fDone++; }
  if(!exitT&&fDone>=FC.length){ if(fStatic)return; fStatic=1; } else fStatic=0;
  fx.setTransform(1,0,0,1,0,0); fx.clearRect(0,0,fc.width,fc.height);
  if(exitT){ // the cards scatter outward into the light
    var e=Math.min(1,(now-exitT)/1150),ei=e*e*(3-2*e);
    for(var i=0;i<fDone;i++){ var c=FC[i],vx=c.x+F.cw/2-fW/2,vy=c.y+F.ch/2-fH/2,dd=Math.hypot(vx,vy)||1,sp=(.9+c.r*.8)*Math.max(fW,fH)*.9*ei*ei;
      fDraw(fx,c,1+ei*.35,Math.max(0,1-ei*1.15),vx/dd*sp,vy/dd*sp-ei*20*c.r,(c.r-.5)*ei*.9); }
    return; }
  fx.drawImage(fBase,0,0);
  for(var j=fDone;j<FC.length&&FC[j].t<=t;j++){ var k=(t-FC[j].t)/.2; fDraw(fx,FC[j],pop(k),Math.min(1,k*3)); }
}
build(); layout(); fillLayout(); window.__intro.n=N; window.addEventListener("resize",function(){ layout(); fillLayout(); });
// the starting pile: the first few cards already sit at the top of the star
function show(c,anim){ if(c.shown)return; c.shown=true; place(c); if(anim)c.el.classList.add("in"); stage.appendChild(c.el); }
for(var k=0;k<PRE;k++)show(cards[k],false);
var started=false,next=PRE;
function frame(now){
  if(!started){ T0=0; requestAnimationFrame(frame); return; }
  if(!T0)T0=now; var t=(now-T0)/1000+cards[PRE].t;
  if(I.paused){ requestAnimationFrame(frame); return; }
  while(next<N&&cards[next].t<=t){ show(cards[next],t-cards[next].t<.3); next++; }
  if(t>=UNR0){ cal.classList.add("star-finished"); var ug=Math.min(N,Math.floor(N*Math.min(1,(t-UNR0)/(UNR1-UNR0)))); while(unr<ug){ cards[unr].el.classList.remove("in"); cards[unr].el.classList.add("gone"); unr++; } }
  fillFrame(t,now);
   if(t>=4.2)fireReady();
  if(t>=zoomT&&!el.classList.contains("zoom"))el.classList.add("zoom");
  if(t>=centerT-.15&&!el.classList.contains("settle"))el.classList.add("settle");
  if(t>=centerT&&!center.classList.contains("on"))center.classList.add("on");
  if(t>=goT&&!shown){ shown=true; exit(); }
  if(I.active||exitT&&now-exitT<1400)requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
function begin(){ if(started)return; started=true; T0=0; el.classList.add("started"); try{ if(window.__introAudio)window.__introAudio.start(); }catch(e){} }
I.begin=begin;
document.getElementById("iTap").addEventListener("click",function(e){ e.stopPropagation(); begin(); });
el.addEventListener("click",function(){ if(!started)begin(); });
I.seek=function(sec){ if(!started){ started=true; el.classList.add("started"); } T0=performance.now()-(sec-cards[PRE].t)*1000; };
function exit(){
  if(!I.active||!started)return; I.active=false; window.__introHold=false; fireReady(); try{if(window.__introAudio)window.__introAudio.toCake();}catch(e){}
  // cinematic exit: the card swells into light, the little cards scatter outward, the light opens onto the cake
  exitT=performance.now(); el.classList.add("leave"); try{ document.documentElement.classList.add("fromIntro"); }catch(e){}
  setTimeout(function(){ el.classList.add("out"); try{ document.documentElement.classList.add("fromIntroGo"); }catch(e){} },520);
  setTimeout(function(){ if(el.parentNode)el.parentNode.removeChild(el); try{ document.documentElement.classList.remove("fromIntro","fromIntroGo"); }catch(e){} document.dispatchEvent(new CustomEvent("birthday:intro-finished")); },2200);
}
I.exit=exit;
go.addEventListener("click",function(e){ e.stopPropagation(); exit(); });
})();
