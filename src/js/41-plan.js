/* ---------- 計畫與佐證：甘特圖、檢核清單、雷達圖、單圖完整呈現 ----------
   版型種類參考 html-ppt-skill（MIT）的 gantt／todo-checklist／chart-radar／image-single，畫法是自己的。 */

/* 甘特圖資料：第二欄是「起-迄」。第一列若是時間軸的欄名（工作項目|1月|2月…）就照它排；
   沒有欄名列時，由數字與單位（月、週、W…）自己長出時間軸。「114年10月-115年3月」這種帶年份的也認得 */
const GSEP=/\s*[-–—－~～〜至]\s*/;
function ganttData(items){
  const rows=chartRows(items);
  const ends=v=>{const p=String(v||'').split(GSEP).filter(Boolean);return p.length&&p.length<=2?p:null};
  const num=v=>/\d/.test(v);
  let head=null;
  if(rows.length>1&&rows[0].length>=3&&rows[0][1]){
    const f=rows[0].slice(1),e=ends(f[0]);
    /* 「概算|3月|說明」是一項工作，「工作項目|1月|2月」才是欄名 */
    if(!e||!e.every(num)||f.every(v=>num(v)&&(ends(v)||[]).length===1))head=rows.shift();
  }
  let labels=head?head.slice(1):null;
  const YM=/(\d+)\s*年\s*(\d+)\s*月/,abs=!labels&&rows.some(r=>YM.test(r[1]||''));
  const at=v=>{
    if(labels){const i=labels.indexOf(v);return i>=0?i+1:/^\d+$/.test(v)?+v:null}
    if(abs){const m=v.match(YM);return m?+m[1]*12+ +m[2]:null}
    return numOf(v)};
  let bars=rows.map(r=>{
    const p=ends(r[1])||[''],a=at(p[0]);let b=at(p[p.length-1]);
    if(a!==null&&b===null&&abs&&/^\d+\s*月$/.test(p[1]||''))b=Math.floor((a-1)/12)*12+numOf(p[1]);
    if(a===null||b===null)return{name:r[0],a:null,b:null,note:r.slice(1).filter(Boolean).join('　')};
    /* 「11月-2月」是跨年；其他情況的迄小於起，當成寫反 */
    const over=b<a&&!labels&&/月/.test(r[1]);
    return{name:r[0],a:over?a:Math.min(a,b),b:over?b+12:Math.max(a,b),note:r.slice(2).filter(Boolean).join('　')}});
  /* 沒有任何起迄時畫示意長條，版型縮圖才看得出是什麼圖 */
  const sample=!bars.some(o=>o.a!==null);
  if(sample)bars=(bars.length?bars:[{name:'項目一'},{name:'項目二'},{name:'項目三'}]).map((o,i)=>({name:o.name,note:o.note||'',a:i+1,b:i+2}));
  if(labels&&!sample)return{axis:head[0],bars,labels,lo:1};
  const ok=bars.filter(o=>o.a!==null),lo=Math.floor(Math.min(...ok.map(o=>o.a))),hi=Math.ceil(Math.max(...ok.map(o=>o.b)));
  const raw=rows.map(r=>String(r[1]||'')).join(' '),u=sample?'月':(raw.match(/月|週|周|季|年|天|日/)||[''])[0],pre=u?'':(raw.match(/[WQD](?=\d)/i)||[''])[0].toUpperCase();
  labels=[...Array(Math.min(400,hi-lo+1))].map((_,i)=>{const n=lo+i,mo=(n-1)%12+1;
    return abs?(i===0||mo===1?`${Math.floor((n-1)/12)}/${mo}`:mo+'月'):pre+(u==='月'?mo:n)+u});
  return{axis:head?head[0]:'',bars,labels,lo};
}
def({id:'tGantt',cat:'biz',name:'文字・甘特圖',hint:'不用照片；項目填「工作|1月-3月|說明」，第一列可放時間軸「工作項目|1月|2月|3月」',ratios:ALLR,render(c){
  const h=hdr(c,{tMax:60}),k=FS,P=PAD(),d=ganttData(c.t.items),bars=d.bars.slice(0,12),n=Math.max(1,bars.length),nc=d.labels.length;
  const accInk=lumOf(c.col.acc)>150?c.col.dark:'#ffffff',grid=c.col.dk?'rgba(255,255,255,.16)':'#dfe2e7';
  const bot=H-Math.max(P*.75,footH()?footH()+24:0)-(c.t.body?34*k:0),axH=52*k,rh=Math.min(W>H?112:150,(bot-h.y-axH)/n);
  let ls=Math.max(16,Math.min(28,rh*.36/k));
  const lw=Math.min(W*(W>H?.26:.34),Math.max(tw(d.axis,20*k,c.bf,600),...bars.map(o=>tw(o.name,ls*k,c.tf,700)))+36),x0=P+lw,x1=W-P,cw=(x1-x0)/nc;
  const top=h.y+Math.max(0,(bot-h.y-axH-rh*n)*.3),y0=top+axH,every=Math.max(1,Math.ceil(nc/(W>H?24:12)));
  let s=bg(c.col.paper||'#ffffff')+h.s;
  const as=Math.max(13,Math.min(22,cw*every*.36));
  if(d.axis)s+=T(wrap(d.axis,lw-16,20,c.bf,600).slice(0,1),{x:P,y:y0-16,size:20,fill:c.col.mute,font:c.bf,weight:600});
  d.labels.forEach((t,i)=>{const x=x0+cw*i;
    if(i%every===0)s+=`<line x1="${f1(x)}" y1="${f1(y0)}" x2="${f1(x)}" y2="${f1(y0+rh*n)}" stroke="${grid}" stroke-width="1.5"/>`
      +T(wrap(t,cw*every-4,as,c.bf,600).slice(0,1),{x:x+cw*Math.min(every,nc-i)/2,y:y0-16,size:as,fill:c.col.mute,font:c.bf,weight:600,anchor:'middle'})});
  s+=`<line x1="${P}" y1="${f1(y0)}" x2="${x1}" y2="${f1(y0)}" stroke="${c.col.main}" stroke-width="3"/>`;
  bars.forEach((o,i)=>{const y=y0+rh*i,cy=y+rh/2,bh=Math.min(56,rh*.58);
    let nl=wrap(o.name,lw-24,ls,c.tf,700),z=ls;while(z>14&&nl.length*z*k*1.2>rh*.92){z-=1;nl=wrap(o.name,lw-24,z,c.tf,700)}
    s+=`<line x1="${P}" y1="${f1(y+rh)}" x2="${x1}" y2="${f1(y+rh)}" stroke="${grid}" stroke-width="1.5"/>`
      +T(nl,{x:P,y:cy-(nl.length-1)*z*k*.6+z*k*.35,size:z,lh:1.2,fill:c.col.ink,font:c.tf,weight:700});
    const ns=Math.max(14,Math.min(22,ls*.8));
    if(o.a===null){if(o.note)s+=T(wrap(o.note,x1-x0-20,ns,c.bf).slice(0,1),{x:x0+14,y:cy+ns*k*.35,size:ns,fill:c.col.mute,font:c.bf});return}
    const a=Math.max(0,Math.min(nc-.2,o.a-d.lo)),b=Math.max(a+.2,Math.min(nc,o.b-d.lo+1)),bx=x0+a*cw+3,bw=(b-a)*cw-6,odd=i%2,ink=odd?accInk:'#ffffff';
    s+=`<rect x="${f1(bx)}" y="${f1(cy-bh/2)}" width="${f1(bw)}" height="${f1(bh)}" rx="${f1(Math.min(12,bh/2))}" fill="${odd?c.col.acc:c.col.main}"/>`;
    if(!o.note)return;
    /* 說明放得進長條就放裡面，否則放右邊，再不行放左邊；三邊都放不下就取最寬的一邊截斷 */
    const w=tw(o.note,ns*k,c.bf,600)+4,rR=x1-(bx+bw)-14,rL=bx-x0-14,ty=cy+ns*k*.35;
    const put=(room,x,anchor,fill)=>T(wrap(o.note,room,ns,c.bf,600).slice(0,1),{x,y:ty,size:ns,fill,font:c.bf,weight:600,anchor});
    if(w<=bw-28||(bw-28>=rR&&bw-28>=rL))s+=put(bw-28,bx+14,'start',ink);
    else if(w<=rR||rR>=rL)s+=put(rR,bx+bw+12,'start',c.col.mute);
    else s+=put(rL,bx-12,'end',c.col.mute)});
  if(c.t.body)s+=T(wrap(c.t.body,W-2*P,20,c.bf).slice(0,1),{x:P,y:bot+30*k,size:20,fill:c.col.mute,font:c.bf});
  return s;
}});

/* 檢核清單：- [x] 完成、- [~] 進行中、- [ ] 未完成；沒寫記號就是未完成 */
const CHKRE=/^\[\s*([xXvV✓✔~～\-]?)\s*\]\s*/;
const checkState=s=>{const m=String(s).match(CHKRE);return!m||!m[1]?0:/[~～-]/.test(m[1])?1:2};
def({id:'tCheck',cat:'text',name:'文字・檢核清單',hint:'不用圖片；項目前面加 [x] 完成、[~] 進行中、[ ] 未完成，例如「[x] 概算彙編|5/31 前」',ratios:TXR,render(c){
  const h=head(c),k=FS,it=items(c).slice(0,16).map(o=>({t:o.a.replace(CHKRE,''),d:[o.b,o.c].filter(Boolean).join('　'),st:checkState(o.a)}));
  const nc=it.length>6&&W>H?2:1,cols=strip(TP(),W-TP(),nc,70),per=Math.ceil(it.length/nc),done=it.filter(o=>o.st===2).length;
  const grey=c.col.dk?'rgba(255,255,255,.16)':'#dfe2e7',barY=h.y+6,ps=24;
  /* 進度條：完成幾項一眼看到 */
  const lab=`完成 ${done}／${it.length}`,lw=tw(lab,ps*k,c.bf,700)+28,barW=W-2*TP()-lw;
  let s=`<rect x="${TP()}" y="${f1(barY)}" width="${f1(barW)}" height="14" rx="7" fill="${grey}"/>`
    +(done?`<rect x="${TP()}" y="${f1(barY)}" width="${f1(Math.max(14,barW*done/it.length))}" height="14" rx="7" fill="${c.col.main}"/>`:'')
    +T([lab],{x:W-TP(),y:barY+7+ps*k*.35,size:ps,fill:c.col.mt,font:c.bf,weight:700,anchor:'end'});
  const top=barY+48,avail=TBOTTOM()-top;
  const lay=sz=>cols.map(([a,b],ci)=>{const w=b-a-sz*k*1.1-34-24;return{a,b,rows:it.slice(ci*per,ci*per+per).map(o=>{
    const tl=wrap(o.t,w,sz,c.tf,700),dl=wrap(o.d,w,sz*.7,c.bf);return{o,tl,dl,h:tl.length*sz*k*1.28+(dl.length?dl.length*sz*.7*k*1.45+4:0)+sz*k*.9}})}});
  const tall=L=>Math.max(...L.map(l=>l.rows.reduce((q,r)=>q+r.h,0)));
  let sz=it.length<=5?38:34,L=lay(sz);while(sz>16&&tall(L)>avail){sz-=1;L=lay(sz)}
  const grow=Math.min(1.5,Math.max(1,avail*.94/tall(L)));
  for(const col of L){let y=top;
    for(const r of col.rows){const rh=r.h*grow,b=sz*k*1.1,th=r.h-sz*k*.9;if(y+rh>TBOTTOM()+4)break;
      const ty=y+(rh-th)/2,bx=col.a+12,by=ty+sz*k*.64-b/2,st=r.o.st;
      if(st===2)s+=`<rect x="${f1(col.a)}" y="${f1(y+4)}" width="${f1(col.b-col.a)}" height="${f1(rh-8)}" rx="14" fill="${tSoft(c)}"/>`;
      s+=`<rect x="${f1(bx+2)}" y="${f1(by+2)}" width="${f1(b-4)}" height="${f1(b-4)}" rx="${f1(b*.24)}" fill="${st===2?c.col.main:'none'}" stroke="${st===2?c.col.main:st===1?c.col.acc:c.col.mute}" stroke-width="3.5"/>`;
      if(st===2)s+=`<path d="M${f1(bx+b*.27)},${f1(by+b*.52)}L${f1(bx+b*.44)},${f1(by+b*.69)}L${f1(bx+b*.75)},${f1(by+b*.33)}" fill="none" stroke="#fff" stroke-width="${f1(b*.12)}" stroke-linecap="round" stroke-linejoin="round"/>`;
      if(st===1)s+=`<rect x="${f1(bx+b*.26)}" y="${f1(by+b*.44)}" width="${f1(b*.48)}" height="${f1(b*.12)}" rx="${f1(b*.06)}" fill="${c.col.acc}"/>`;
      s+=T(r.tl,{x:bx+b+22,y:ty+sz*k*.98,size:sz,lh:1.28,fill:c.col.ink,font:c.tf,weight:700})
        +T(r.dl,{x:bx+b+22,y:ty+r.tl.length*sz*k*1.28+4+sz*.7*k,size:f1(sz*.7),lh:1.45,fill:c.col.mute,font:c.bf});
      y+=rh}}
  return tPaper(c)+h.s+s;
}});

/* 雷達圖：同一把尺的多個面向（評分、達成率）；各組單位不同時不要用 */
def({id:'cRadar',cat:'chart',name:'圖表・雷達圖',hint:'多面向評分、比較 1–4 個對象；貼上表格（面向｜數值），3–10 個面向、單位要一致',ratios:ALLR,render(c){
  const h=hdr(c),d=chartData(c),k=FS,M=PAD();
  /* 少於 3 個面向畫不成面：補空軸，圖形仍看得懂 */
  const cats=d.cats.slice(0,10),n=Math.max(3,cats.length),ns=d.series.length;
  const poly=f=>P([...Array(n)].map((_,i)=>f(i)));
  const top=h.y+(ns>1?56:26),bot=H-M-(c.t.body?34:0),ls=W>H?26:24,cx=W/2,R=Math.min((bot-top)/2-ls*k*1.7,W/2-M-(W>H?260:130)),cy=(top+bot)/2;
  const all=d.series.flatMap(s=>s.vals.slice(0,10)).filter(v=>v!==null),sc=niceScale(Math.min(0,...all),Math.max(...all,0),4);
  const pt=(i,r)=>{const a=-Math.PI/2+i*Math.PI*2/n;return[cx+r*Math.cos(a),cy+r*Math.sin(a)]},rad=v=>(v-sc.lo)/(sc.hi-sc.lo)*R,grid=c.col.dk?'rgba(255,255,255,.2)':'#d5d9df';
  let s=bg(c.col.paper||'#ffffff')+h.s+chartLegend(c,d,h.y+14);
  sc.ticks.forEach((t,ti)=>{if(rad(t)<=0)return;s+=`<path d="${poly(i=>pt(i,rad(t)))}" fill="none" stroke="${grid}" stroke-width="${ti===sc.ticks.length-1?2.5:1.5}"/>`});
  for(let i=0;i<n;i++){const[x,y]=pt(i,R);s+=`<line x1="${f1(cx)}" y1="${f1(cy)}" x2="${f1(x)}" y2="${f1(y)}" stroke="${grid}" stroke-width="1.5"/>`}
  d.series.forEach((se,si)=>{const col=serCol(c,si),pts=[...Array(n)].map((_,i)=>pt(i,rad(Math.max(sc.lo,se.vals[i]??sc.lo))));
    s+=`<path d="${P(pts)}" fill="${col}" fill-opacity="${ns>2?.1:.2}" stroke="${col}" stroke-width="5" stroke-linejoin="round"/>`
      +pts.map((p,i)=>se.vals[i]==null?'':`<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="7" fill="${c.col.paper||'#ffffff'}" stroke="${col}" stroke-width="4"/>`).join('')});
  sc.ticks.forEach(t=>{if(rad(t)>0)s+=T([fmtN(t)],{x:cx+10,y:cy-rad(t)+20*k,size:16,fill:c.col.mute,font:c.bf})});
  cats.forEach((cat,i)=>{const[x,y]=pt(i,R+26),ux=(x-cx)/(R+26),uy=(y-cy)/(R+26),anchor=Math.abs(ux)<.2?'middle':ux>0?'start':'end';
    const room=anchor==='middle'?W*.4:anchor==='start'?W-M*.5-x:x-M*.5,tl=wrap(cat,room,ls,c.tf,700).slice(0,2),v=ns===1&&d.series[0].vals[i]!=null?d.series[0].raw[i]||fmtN(d.series[0].vals[i]):'';
    const lines=tl.length+(v?1:0),y0=y+ls*k*.35-(lines-1)*ls*k*1.2*(1-uy)/2;
    s+=T(tl,{x,y:y0,size:ls,lh:1.2,fill:c.col.ink,font:c.tf,weight:700,anchor})+(v?T([v],{x,y:y0+tl.length*ls*k*1.2,size:ls,fill:c.col.mt,font:c.bf,weight:700,anchor}):'')});
  if(d.axis)s+=T([d.axis],{x:W-M,y:bot,size:20,fill:c.col.mute,font:c.bf,anchor:'end'});
  return s+chartNote(c);
}});

/* 單圖完整呈現：截圖、公文、示意圖裁掉就沒有意義，所以整張放進去；底色襯一塊讓各種比例都站得住 */
def({id:'figure',cat:'grid',name:'單圖・完整不裁切',hint:'1 張截圖、圖表或文件；整張完整呈現不裁切，內文是圖下的圖說',ratios:ALLR,render(c){
  const h=hdr(c,{tMax:56}),P=PAD(),k=FS,im=c.imgs[0],cap=c.t.body?wrap(c.t.body,W-2*P,24,c.bf).slice(0,2):[];
  const capH=cap.length?cap.length*24*k*1.5+26:0,bot=H-Math.max(P*.6,footH()?footH()+16:0)-capH,y=h.y-8,w=W-2*P,hh=bot-y,m=22,iw=im.w||16,ih=im.h||9;
  const sc=Math.min((w-2*m)/iw,(hh-2*m)/ih),dw=iw*sc,dh=ih*sc,ix=P+(w-dw)/2,iy=y+(hh-dh)/2;
  return bg(c.col.paper||'#ffffff')+h.s+`<rect x="${P}" y="${f1(y)}" width="${w}" height="${f1(hh)}" rx="18" fill="${tSoft(c)}"/>`
    /* 使用者自己裁切過（crop）的照片，在完整的框裡一樣套用裁切 */
    +IMG(im,ix,iy,dw,dh)+`<rect x="${f1(ix)}" y="${f1(iy)}" width="${f1(dw)}" height="${f1(dh)}" fill="none" stroke="${c.col.dk?'rgba(255,255,255,.25)':'rgba(0,0,0,.14)'}" stroke-width="2"/>`
    +T(cap,{x:P,y:bot+26+24*k*.8,size:24,lh:1.5,fill:c.col.mute,font:c.bf});
}});
