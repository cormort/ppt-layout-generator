function PLAYER(){
  const D=window.__DECK,N=D.slides.length,$=id=>document.getElementById(id);
  const svgOf=i=>D.slides[i].svg.replace(/@@IMG(\d+)@@/g,(m,k)=>D.imgs[+k]);
  let cur=0,pres=null,hideT=0,typed='';
  function go(i){
    cur=Math.max(0,Math.min(N-1,i));
    $('stage').innerHTML=svgOf(cur);$('num').textContent=(cur+1)+' / '+N;
    try{history.replaceState(null,'','#'+(cur+1))}catch(e){}
    if(pres&&!pres.closed&&pres.__sync)pres.__sync(cur);
  }
  const next=()=>go(cur+1),prev=()=>go(cur-1);
  function black(){const b=$('black');b.hidden=!b.hidden;if(pres&&!pres.closed&&pres.__black)pres.__black(!b.hidden)}
  function full(){if(document.fullscreenElement)document.exitFullscreen();else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>{})}
  function presenter(){
    if(pres&&!pres.closed){pres.focus();return}
    pres=window.open('','pptgen_presenter','width=1280,height=800');
    if(!pres){alert('瀏覽器擋住了彈出視窗：請允許這個頁面開新視窗，再按 P');return}
    pres.document.open();pres.document.write(D.presenterHtml);pres.document.close();
  }
  /* 總覽：所有頁面的縮圖，回答提問時直接跳頁；方向鍵選、Enter 前往 */
  let pick=0;const ov=$('ov'),thumbs=()=>[...ov.children];
  function mark(i){pick=Math.max(0,Math.min(N-1,i));thumbs().forEach((b,j)=>b.classList.toggle('on',j===pick));const b=ov.children[pick];b.focus({preventScroll:true});b.scrollIntoView({block:'nearest'})}
  function overview(on){
    if(on===undefined)on=ov.hidden;if(on===!ov.hidden)return;ov.hidden=!on;
    ov.innerHTML=on?D.slides.map((s,i)=>`<button data-i="${i}">${svgOf(i)}<span></span></button>`).join(''):'';
    if(!on)return;
    $('hint').classList.remove('show');
    thumbs().forEach((b,i)=>{b.lastChild.textContent=(i+1)+'　'+(D.slides[i].title||'')});mark(cur);
  }
  const pickGo=()=>{const i=pick;overview(false);go(i)};
  function ovKey(e){
    const k=e.key,cols=thumbs().filter(b=>b.offsetTop===ov.children[0].offsetTop).length;
    const d={ArrowRight:1,ArrowLeft:-1,ArrowDown:cols,ArrowUp:-cols,PageDown:1,PageUp:-1,Home:-N,End:N}[k];
    if(d){e.preventDefault();mark(pick+d)}
    else if(k==='Enter'||k===' '){e.preventDefault();pickGo()}
    else if(k==='Escape'||k==='o'||k==='O'){e.preventDefault();overview(false)}
  }
  function help(on){const h=$('help');h.hidden=on===undefined?!h.hidden:!on}
  /* 簡報者檢視的按鍵也送到這裡處理 */
  function key(e){
    if(e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key;
    if(/^\d$/.test(k)){typed+=k;return}
    if(k==='Enter'&&typed){e.preventDefault();overview(false);go(+typed-1);typed='';return}
    typed='';
    if(!ov.hidden){ovKey(e);return}
    if(['ArrowRight','ArrowDown','PageDown',' ','Enter','n','N'].includes(k)){e.preventDefault();next()}
    else if(['ArrowLeft','ArrowUp','PageUp','Backspace'].includes(k)){e.preventDefault();prev()}
    else if(k==='Home'){e.preventDefault();go(0)}else if(k==='End'){e.preventDefault();go(N-1)}
    else if(k==='f'||k==='F'){e.preventDefault();full()}
    else if(k==='p'||k==='P'){e.preventDefault();presenter()}
    else if(k==='b'||k==='B'||k==='.'||k==='w'||k==='W'){e.preventDefault();black()}
    else if(k==='o'||k==='O'){e.preventDefault();overview(true)}
    else if(k==='?'||k==='h'||k==='H'){e.preventDefault();help()}
    else if(k==='Escape')help(false);
  }
  window.__P={N,svgOf,go,next,prev,black,key,cur:()=>cur,notes:i=>D.slides[i].notes||'',title:i=>D.slides[i].title||'',deck:D.title};
  document.addEventListener('keydown',key);
  /* 匯出的「簡報者檢視」版：第一次點擊或按鍵就開第二視窗（彈出視窗需要使用者手勢才不會被擋） */
  if(D.pres){
    const arm=()=>{document.removeEventListener('click',arm);document.removeEventListener('keydown',arm);presenter()};
    document.addEventListener('click',arm,{once:true});
    document.addEventListener('keydown',arm,{once:true});
    /* 用播放器自己的說明列提示（不另外加元素） */
    help(true);setTimeout(()=>help(false),3200);
  }
  /* 滑鼠移動才顯示控制列與游標 */
  const wake=()=>{$('bar').classList.add('show');document.body.classList.remove('idle');clearTimeout(hideT);hideT=setTimeout(()=>{$('bar').classList.remove('show');document.body.classList.add('idle')},2500)};
  document.addEventListener('mousemove',wake);
  $('bar').addEventListener('click',e=>{e.stopPropagation();const a=e.target.closest('button')?.dataset.a;
    if(a==='prev')prev();else if(a==='next')next();else if(a==='full')full();else if(a==='pres')presenter();else if(a==='black')black();else if(a==='ov')overview();else if(a==='help')help()});
  ov.addEventListener('click',e=>{const b=e.target.closest('button');if(b){pick=+b.dataset.i;pickGo()}});
  ov.addEventListener('focusin',e=>{const b=e.target.closest('button');if(b&&+b.dataset.i!==pick)mark(+b.dataset.i)});
  $('help').addEventListener('click',e=>{e.stopPropagation();help(false)});
  $('black').addEventListener('click',e=>{e.stopPropagation();black()});
  /* 點畫面左邊四分之一回上一頁，其他地方下一頁；觸控可左右滑動 */
  let sx=null;
  document.addEventListener('pointerdown',e=>{sx=e.pointerType==='mouse'?null:e.clientX});
  document.addEventListener('pointerup',e=>{if(sx===null||!ov.hidden)return;const dx=e.clientX-sx;sx=null;if(Math.abs(dx)>60){dx<0?next():prev();e.preventDefault()}});
  $('stage').addEventListener('click',e=>{e.clientX<innerWidth*.25?prev():next()});
  addEventListener('pagehide',()=>{try{if(pres&&!pres.closed)pres.close()}catch(e){}});
  const h=parseInt((location.hash||'').slice(1),10);
  go(h>0?h-1:D.start||0);wake();
  $('hint').classList.add('show');setTimeout(()=>$('hint').classList.remove('show'),4000);
}
function PRESENTER(){
  const M=window.opener&&window.opener.__P,$=id=>document.getElementById(id);
  if(!M){document.body.textContent='請從簡報視窗按 P 開啟簡報者檢視。';return}
  let fz=22,acc=0,t0=0,running=false;
  const el=()=>acc+(running?(Date.now()-t0)/1000:0);
  const fmt=s=>{s=Math.floor(s);const h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=s%60;return(h?h+':':'')+String(m).padStart(2,'0')+':'+String(x).padStart(2,'0')};
  function start(){if(running)return;running=true;t0=Date.now();$('tPlay').textContent='暫停'}
  function pause(){if(!running)return;acc=el();running=false;$('tPlay').textContent='繼續'}
  function render(i){
    $('cur').innerHTML=M.svgOf(i);
    $('nxt').innerHTML=i+1<M.N?M.svgOf(i+1):'<div class="end">簡報結束</div>';
    $('nxtHd').textContent=i+1<M.N?`下一頁　${(M.title(i+1)||'').slice(0,24)}`:'下一頁';
    const n=M.notes(i);$('notes').textContent=n||'（這一頁沒有逐字稿）';
    /* textContent 已經跳脫過，再把 **重點** 換成粗體 */
    $('notes').innerHTML=$('notes').innerHTML.replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');$('notes').classList.toggle('none',!n);$('notes').scrollTop=0;
    $('cnt').textContent=(i+1)+' / '+M.N;$('ttl').textContent=M.title(i)||M.deck;
    if(i>0&&!running&&!acc)start();
  }
  window.__sync=render;window.__black=on=>$('blk').classList.toggle('on',on);
  document.addEventListener('keydown',e=>M.key(e));
  $('tPlay').onclick=()=>running?pause():start();
  $('tReset').onclick=()=>{acc=0;t0=Date.now()};
  $('prev').onclick=()=>M.prev();$('next').onclick=()=>M.next();
  $('fm').onclick=()=>{fz=Math.max(14,fz-2);$('notes').style.fontSize=fz+'px'};
  $('fp').onclick=()=>{fz=Math.min(48,fz+2);$('notes').style.fontSize=fz+'px'};
  setInterval(()=>{$('elapsed').textContent=fmt(el());$('clock').textContent=new Date().toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit',hour12:false})},500);
  render(M.cur());
}
/* U+2028／U+2029 在舊瀏覽器的 <script> 裡算換行，要跳脫 */
const jsSafe=v=>{const u=n=>String.fromCharCode(92)+'u'+n;return JSON.stringify(v).split('<').join(u('003c')).split(String.fromCharCode(0x2028)).join(u('2028')).split(String.fromCharCode(0x2029)).join(u('2029'))};
/* 每頁畫成完整 SVG（文字也在裡面）；同一張圖的 data URL 只存一次，用 @@IMGn@@ 代號 */
async function deckSlides(){
  const pages=await deckPages(),imgs=[],at=new Map();
  const slides=pages.map((p,i)=>{
    const svg=withState(p.ov,()=>renderSVG(p.tpl,p.imgs,'s'+i+'_')).replace(/href="(data:image\/[^"]+)"/g,(m,u)=>{let k=at.get(u);if(k===undefined){k=imgs.push(u)-1;at.set(u,k)}return`href="@@IMG${k}@@"`});
    return{svg,notes:p.notes||'',title:p.ov.title||''};
  });
  return{slides,imgs};
}
const PLAYER_FONT="'Microsoft JhengHei','PingFang TC','Noto Sans TC',system-ui,sans-serif";
function playerHtml(deck,{title='簡報',start=0,pres=false}={}){
  const presenterHtml=`<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><title>簡報者檢視・${esc(title)}</title><style>
*{box-sizing:border-box}body{margin:0;height:100vh;background:#1b1c1f;color:#e9e9e9;font:15px/1.5 ${PLAYER_FONT};display:grid;grid-template-columns:1.55fr 1fr;grid-template-rows:auto 1fr;gap:14px;padding:14px}
header{grid-column:1/3;display:flex;align-items:center;gap:14px;flex-wrap:wrap}
#ttl{font-weight:700;font-size:17px;margin-right:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:45vw}
.big{font-size:30px;font-weight:700;font-variant-numeric:tabular-nums}.lab{font-size:12px;color:#9a9a9a;margin-right:4px}
button{background:#33363c;color:#eee;border:1px solid #4a4e55;border-radius:8px;padding:6px 12px;font:inherit;cursor:pointer}button:hover{background:#41454c}
#left{display:flex;flex-direction:column;gap:10px;min-height:0}#cur{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;background:#000;border-radius:8px;overflow:hidden}
#cur svg,#nxt svg{width:100%;height:100%;display:block}#nav{display:flex;gap:8px;justify-content:center}
#right{display:flex;flex-direction:column;gap:8px;min-height:0}#nxt{aspect-ratio:${W}/${H};width:min(100%,calc(30vh * ${f1(W/H)}));max-height:34vh;align-self:center;flex:none;background:#000;border-radius:8px;overflow:hidden;opacity:.9}
.end{height:100%;display:grid;place-items:center;color:#888}
#nh{display:flex;align-items:center;gap:6px}#nh span{margin-right:auto}
#notes{flex:1;min-height:0;overflow:auto;background:#24262b;border-radius:8px;padding:14px 16px;font-size:22px;line-height:1.7;white-space:pre-wrap}#notes.none{color:#888}#notes b{color:#ffd27a}
#blk{display:none;background:#b03a2e;color:#fff;border-radius:6px;padding:2px 8px;font-size:13px}#blk.on{display:inline}
</style></head><body><header><span id="ttl"></span><span id="blk">黑幕中</span><span><span class="lab">頁</span><span id="cnt" class="big"></span></span>
<span><span class="lab">經過</span><span id="elapsed" class="big">00:00</span></span><button id="tPlay">開始</button><button id="tReset">歸零</button><span><span class="lab">時間</span><span id="clock" class="big"></span></span></header>
<div id="left"><div id="cur"></div><div id="nav"><button id="prev">◀ 上一頁</button><button id="next">下一頁 ▶</button></div></div>
<div id="right"><div class="lab" id="nxtHd">下一頁</div><div id="nxt"></div><div id="nh"><span class="lab">逐字稿</span><button id="fm" title="字小一點">A−</button><button id="fp" title="字大一點">A＋</button></div><div id="notes"></div></div>
<script>(${PRESENTER})()<\/script></body></html>`;
  return `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="generator" content="圖片排版產生器">
<title>${esc(title)}</title><style>
html,body{margin:0;height:100%;background:#000;overflow:hidden;font-family:${PLAYER_FONT}}body.idle{cursor:none}
#stage{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;touch-action:pan-y}#stage svg{width:100%;height:100%;display:block}
#ov{position:fixed;inset:0;z-index:5;overflow:auto;background:#17181b;padding:24px 24px 84px;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,${W>H?280:170}px),1fr));gap:16px;align-content:start}#ov[hidden]{display:none}
#ov button{background:none;border:0;padding:0;font:inherit;font-size:13px;color:#ddd;text-align:left;cursor:pointer;min-width:0}#ov svg{width:100%;height:auto;aspect-ratio:${W}/${H};display:block;border-radius:6px;outline:3px solid transparent}#ov .on svg{outline-color:#ffd27a}#ov button:focus{outline:none}#ov span{display:block;margin-top:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#black{position:fixed;inset:0;background:#000;z-index:5}
#bar{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);display:flex;gap:2px;align-items:center;background:rgba(24,24,24,.86);color:#fff;border-radius:999px;padding:5px 8px;font-size:14px;opacity:0;transition:opacity .3s;z-index:6;white-space:nowrap}
#bar.show{opacity:1}#bar button{background:none;border:0;color:#fff;font:inherit;padding:7px 11px;border-radius:999px;cursor:pointer}#bar button:hover{background:rgba(255,255,255,.16)}
#num{padding:0 8px;font-variant-numeric:tabular-nums}@media(max-width:480px){#bar{padding:4px;gap:0;font-size:13px}#bar button{padding:7px 6px}#num{padding:0 4px}}
#hint{position:fixed;top:18px;left:50%;transform:translateX(-50%);background:rgba(24,24,24,.86);color:#fff;border-radius:999px;padding:8px 16px;font-size:14px;opacity:0;transition:opacity .5s;pointer-events:none;z-index:6}#hint.show{opacity:1}
#help{position:fixed;inset:0;background:rgba(0,0,0,.72);color:#fff;display:grid;place-items:center;z-index:7}#help[hidden]{display:none}
#help div{background:#222;border-radius:14px;padding:22px 28px;line-height:2;font-size:16px}#help b{display:inline-block;min-width:150px;color:#ffd27a}
</style></head><body>
<div id="stage"></div><div id="ov" hidden></div><div id="black" hidden></div>
<div id="bar"><button data-a="prev" title="上一頁（←）">◀</button><span id="num"></span><button data-a="next" title="下一頁（→）">▶</button><button data-a="ov" title="總覽（O）">總覽</button><button data-a="full" title="全螢幕（F）">全螢幕</button><button data-a="pres" title="簡報者檢視（P）">簡報者檢視</button><button data-a="black" title="黑幕（B）">黑幕</button><button data-a="help" title="快捷鍵（?）">?</button></div>
<div id="hint">← → 翻頁　O 總覽　F 全螢幕　P 簡報者檢視（逐字稿＋計時）　B 黑幕　? 說明</div>
<div id="help" hidden><div><b>→ ↓ 空白 PgDn</b>下一頁<br><b>← ↑ PgUp</b>上一頁<br><b>數字＋Enter</b>跳到第幾頁<br><b>Home／End</b>第一頁／最後一頁<br><b>O</b>總覽：所有頁面縮圖，點了就跳過去<br><b>F</b>全螢幕<br><b>P</b>簡報者檢視：逐字稿、下一頁、計時<br><b>B 或 .</b>黑幕<br><b>點畫面</b>左側上一頁、其他下一頁（手機可左右滑）</div></div>
<script>window.__DECK=${jsSafe({title,start,pres,slides:deck.slides,imgs:deck.imgs,presenterHtml})}<\/script>
<script>(${PLAYER})()<\/script></body></html>`;
}
async function play(start){
  /* 先同步開視窗（避免被擋），再寫入內容 */
  const w=window.open('','_blank');if(!w){toast('瀏覽器擋住了新視窗，請允許本頁開彈出視窗');return}
  w.document.write('<p style="font:16px sans-serif;padding:24px">準備簡報中…</p>');
  try{storePage();const html=playerHtml(await deckSlides(),{title:deckName(),start});w.document.open();w.document.write(html);w.document.close()}
  catch(e){console.error(e);w.close();toast('播放失敗：'+e.message)}
}
$('playBtn').onclick=()=>play(S.cur);
/* 匯出的 HTML 把圖壓成 WebP：畫質看不出差別，檔案常常小一半以上（瀏覽器不支援就原樣留著） */
async function shrinkImgs(list,{max=1600,q=.82}={}){
  let before=0,after=0;const out=[];
  for(const src of list){
    before+=src.length;
    let next=src;
    try{
      const bmp=await createImageBitmap(await (await fetch(src)).blob());
      const sc=Math.min(1,max/Math.max(bmp.width,bmp.height));
      const cv=document.createElement('canvas');
      cv.width=Math.max(1,Math.round(bmp.width*sc));cv.height=Math.max(1,Math.round(bmp.height*sc));
      cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);
      if(bmp.close)bmp.close();
      const webp=cv.toDataURL('image/webp',q);
      if(webp.startsWith('data:image/webp'))next=webp;
    }catch(e){}
    out.push(next);after+=next.length;
  }
  return {imgs:out,before,after,saved:before-after};
}
/* 產生播放用 HTML（順便把圖壓小）：回傳 html 與壓縮前後的位元組數 */
async function deckHtml(deck,opts={}){
  const r=await shrinkImgs(deck.imgs||[]);
  const html=playerHtml({...deck,imgs:r.imgs},opts);
  return {html,before:r.before,after:r.after,bytes:new Blob([html]).size};
}
async function exportHtml(btn,{pres=false}={}){
  if(!askPhoto())return;
  btn.disabled=true;
  try{
    toast(pres?'產生「簡報者檢視」簡報中…':'產生 HTML 簡報中…');
    const deck=await deckSlides(),{html,before,after,bytes}=await deckHtml(deck,{title:deckName(),pres});
    const name=pres?`${deckName()}_簡報者檢視.html`:`${deckName()}_${deck.slides.length}頁.html`;
    saveBlob(new Blob([html],{type:'text/html;charset=utf-8'}),name);
    const mb=b=>b>=1048576?(b/1048576).toFixed(1)+' MB':Math.max(1,Math.round(b/1024))+' KB';
    const saved=before>0?Math.round((1-after/before)*100):0;
    const note=saved>=10?`，圖片壓成 WebP 後小約 ${saved}%`:'';
    toast(pres?`已匯出簡報者檢視（${deck.slides.length} 頁，${mb(bytes)}${note}）：開啟後點一下畫面就會多開一個講者視窗`
      :`已匯出 HTML 簡報（${deck.slides.length} 頁，${mb(bytes)}${note}）：用瀏覽器開啟即可播放`);
  }catch(e){console.error(e);toast('匯出失敗：'+e.message)}finally{btn.disabled=false}
}
$('htmlOut').onclick=()=>exportHtml($('htmlOut'));
$('presOut').onclick=()=>exportHtml($('presOut'),{pres:true});

