/* 甘特圖、檢核清單、雷達圖、單圖完整呈現，以及播放器總覽與逐字稿的 **重點** 記號。 */
import { test, ok, eq, deepEq } from './lib/check.mjs';

test('甘特圖：起迄的各種寫法都讀得對', async ({ page }) => {
  const got = await page.run(`(()=>{
    const g=s=>{const d=ganttData(s);return {labels:d.labels.join(','),bars:d.bars.map(o=>[o.a===null?null:o.a-d.lo,o.b===null?null:o.b-d.lo,o.note])}};
    return {
      head:g('工作項目|4月|5月|6月\\n甲|4月-5月|說明\\n乙|6月|\\n丙|待定|'),
      auto:g('甲|3月|說明\\n乙|2月-4月|'),
      cross:g('甲|11月-2月|\\n乙|12月-12月|'),
      roc:g('甲|114年11月-115年2月|\\n乙|114年12月-1月|'),
      week:g('甲|W1-W3|\\n乙|W5～W4|'),
      none:g('甲|說明\\n乙|說明').bars.length};
  })()`);
  deepEq(got.head, { labels: '4月,5月,6月', bars: [[0, 1, '說明'], [2, 2, ''], [null, null, '待定']] }, '有欄名列');
  deepEq(got.auto, { labels: '2月,3月,4月', bars: [[1, 1, '說明'], [0, 2, '']] }, '第一列是工作時不該被當成欄名');
  deepEq(got.cross, { labels: '11月,12月,1月,2月', bars: [[0, 3, ''], [1, 1, '']] }, '跨年');
  deepEq(got.roc, { labels: '114/11,12月,115/1,2月', bars: [[0, 3, ''], [1, 2, '']] }, '帶年份');
  deepEq(got.week, { labels: 'W1,W2,W3,W4,W5', bars: [[0, 2, ''], [3, 4, '']] }, '週數，寫反要自動對調');
  eq(got.none, 2, '沒有起迄時仍畫示意長條');
});

test('放不下才提醒：甘特圖欄名列、檢核清單記號、雷達圖軸名都不誤報', async ({ page }) => {
  const got = await page.run(`(()=>{
    const over=(tpl,items)=>withState({tpl,title:'標題',subtitle:'',body:'',items},()=>!!overflowNote(renderSVG(TPLBY[tpl],[],'o_'),TPLBY[tpl]));
    const many=(n,f)=>[...Array(n)].map((_,i)=>f(i)).join('\\n');
    S.ratio='16:9';S.footer=false;
    return {
      g:over('tGantt','工作項目|1月|2月\\n甲案|1月|\\n乙案|2月|'),g12:over('tGantt',many(12,i=>'第'+(i+1)+'項工作|'+(i+1)+'月|')),gBig:over('tGantt',many(20,i=>'第'+(i+1)+'項工作|'+(i%12+1)+'月|')),
      c:over('tCheck','[x] 已完成的工作\\n還沒加記號的工作\\n[ ] 未完成的工作'),cBig:over('tCheck',many(30,i=>'[ ] 第'+(i+1)+'項工作')),
      r:over('cRadar','面向|甲|乙\\n成本|1|2\\n效益|2|3\\n風險|3|1'),rBig:over('cRadar',many(14,i=>'面向'+(i+1)+'號|'+(i+1)))};
  })()`);
  deepEq(got, { g: false, g12: false, gBig: true, c: false, cBig: true, r: false, rBig: true }, '容量提醒');
});

test('大綱：待辦寫法自動套檢核清單、別名認得、匯出再匯入不變；套裝不動這些頁', async ({ page }) => {
  const got = await page.run(`(()=>{
    const p=parseOutline('# 封面\\n\\n---\\n# 檢核\\n- [x] 甲|說明\\n- [~] 乙\\n- [ ] 丙\\n\\n---\\n<!-- 版型: 甘特圖 -->\\n# 時程\\n- 甲|1月-2月\\n\\n---\\n<!-- 版型: 雷達圖 -->\\n# 評比\\n- 甲|1\\n\\n---\\n<!-- 版型: 截圖 -->\\n# 畫面\\n');
    const back=parseOutline(outlineOf(p));
    S.ratio='16:9';S.pages=p.map(cleanPage);S.cur=0;usePage(0);applySuite('dark');
    return {tpls:p.map(x=>x.tpl),same:JSON.stringify(p)===JSON.stringify(back),states:p[1].items.split('\\n').map(checkState),
      suite:S.pages.map(x=>x.tpl).slice(1),bg:S.bg,dk:colors().dk,photo:['tGantt','tCheck','cRadar','figure'].map(id=>usesPhoto(TPLBY[id]))};
  })()`);
  deepEq(got.tpls.slice(1), ['tCheck', 'tGantt', 'cRadar', 'figure'], '版型判斷');
  deepEq(got.states, [2, 1, 0], '完成／進行中／未完成');
  eq(got.same, true, '大綱往返內容變了');
  deepEq(got.suite, ['tCheck', 'tGantt', 'cRadar', 'figure'], '套裝把內容形狀的頁換掉了');
  eq(got.dk, true, '深色簡報應該是深底');
  deepEq(got.photo, [false, false, false, true], '需不需要照片');
});

test('單圖完整不裁切：極寬、極高的圖都維持原比例、不出畫布', async ({ page }) => {
  const got = await page.run(`(()=>{
    const out=[];S.footer=true;S.company='單位';
    for(const r of Object.keys(RATIOS)){S.ratio=r;for(const [w,h] of [[3000,400],[400,3000],[1000,1000]]){
      const svg=withState({tpl:'figure',title:'畫面',subtitle:'副標',body:'圖說',items:''},()=>renderSVG(TPLBY.figure,[{src:'data:image/png;base64,AA==',w,h}],'f_'));
      const m=svg.match(/<svg x="([\\d.-]+)" y="([\\d.-]+)" width="([\\d.]+)" height="([\\d.]+)" viewBox="([^"]+)"/),v=m[5].split(' ').map(Number),[W0,H0]=RATIOS[r];
      if(Math.abs(v[2]-w)>1||Math.abs(v[3]-h)>1)out.push(r+' '+w+'x'+h+' 被裁切 '+m[5]);
      if(+m[1]<0||+m[2]<0||+m[1]+ +m[3]>W0||+m[2]+ +m[4]>H0)out.push(r+' '+w+'x'+h+' 出畫布');
    }}
    S.ratio='16:9';S.footer=false;return out;
  })()`);
  deepEq(got, [], '單圖');
});

test('播放器總覽與簡報者檢視的 **重點**', async ({ page }) => {
  const got = await page.run(`(async()=>{
    const wait=ms=>new Promise(r=>setTimeout(r,ms)),frame=()=>{const f=document.createElement('iframe');f.style.cssText='position:fixed;inset:0;width:1000px;height:700px';document.body.append(f);return f};
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080"></svg>';
    const deck={slides:[...Array(8)].map((_,i)=>({svg,notes:i?'':'先講 **三個重點** <img src=x>',title:'<i>第'+(i+1)+'頁'})),imgs:[]};
    const a=frame(),w=a.contentWindow;w.document.open();w.document.write(playerHtml(deck,{title:'T'}));w.document.close();await wait(100);
    const d=w.document,ov=d.getElementById('ov'),key=k=>d.dispatchEvent(new w.KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}));
    const o={closed:ov.hidden};
    key('o');o.open=!ov.hidden;o.n=ov.children.length;o.label=ov.children[1].textContent;
    const cols=[...ov.children].filter(b=>b.offsetTop===ov.children[0].offsetTop).length;
    key('ArrowDown');key('ArrowRight');o.stay=w.__P.cur();key('Enter');o.went=w.__P.cur()===cols+1;o.shut=ov.hidden&&!ov.children.length;
    key('o');ov.children[2].click();o.click=w.__P.cur();
    key('o');key('Escape');o.esc=ov.hidden&&w.__P.cur()===2;
    key('o');key('5');key('Enter');o.typed=ov.hidden?w.__P.cur():-1;
    w.__P.go(0);
    const b=frame(),q=b.contentWindow;q.opener=w;q.document.open();q.document.write(w.__DECK.presenterHtml);q.document.close();await wait(100);
    const nt=q.document.getElementById('notes');o.bold=nt.querySelector('b')?.textContent;o.safe=!nt.querySelector('img');
    a.remove();b.remove();
    const x=notesXml('先講 **三個重點** 再說');
    o.pptx=/ b="1"[^>]*\\/><a:t>三個重點</.test(x)&&!x.includes('**');o.chars=notesChars('**三個重點** 再說');
    return o;
  })()`);
  deepEq(got, { closed: true, open: true, n: 8, label: '2　<i>第2頁', stay: 0, went: true, shut: true, click: 2, esc: true, typed: 4, bold: '三個重點', safe: true, pptx: true, chars: 6 }, '播放器');
});
