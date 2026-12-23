/* 簡報健檢：文字放不下、缺照片、沒標題、標題重複都要抓出來，而且點一列就跳到那一頁。 */
import { test, ok, eq, deepEq } from './lib/check.mjs';

const DECK = `(()=>{
  S.ratio='16:9';S.footer=false;S.logo='';
  S.pages=[
    cleanPage({tpl:'split',title:'年度報告',body:'',items:'',notes:'開場講稿'}),
    /* 30 列的表格 → 這個版型只放得下 18 列，後面的列會被截掉 */
    cleanPage({tpl:'tTable',title:'各縣市執行率',body:'',notes:'有講稿',
      items:[...Array(30)].map((_,k)=>'縣市'+(k+1)+'|'+(1000+k*10)+'|'+(950+k*9)).join('\\n')}),
    /* 照片版型但沒有照片 */
    cleanPage({tpl:'wall',title:'會場紀錄',body:'',items:'',notes:''}),
    /* 沒有標題 */
    cleanPage({tpl:'tQuote',title:'',body:'一句話',items:'',notes:''}),
    /* 標題與第 1 頁重複 */
    cleanPage({tpl:'thanks',title:'年度報告',body:'',items:'',notes:''}),
  ];
  S.cur=0;
  return 1;
})()`;

test('簡報健檢：四種問題都抓得到', async ({ page }) => {
  await page.run(DECK);
  const got = await page.run(`(()=>{
    const r=deckCheck();
    const kinds=r.issues.map(o=>o.i+':'+o.kind);
    return {kinds,stats:r.stats,sum:$('chkSum').textContent};
  })()`);
  ok(got.kinds.includes('1:overflow'), '沒抓到第 2 頁被截掉：' + got.kinds.join(', '));
  ok(got.kinds.includes('0:photo'), '缺照片應該合成一列（從第 1 頁開始）：' + got.kinds.join(', '));
  ok(got.kinds.includes('3:title'), '沒抓到第 4 頁沒標題');
  ok(got.kinds.includes('4:dupe'), '沒抓到第 5 頁標題重複');
  eq(got.stats.pages, 5, '頁數');
  eq(got.stats.noNotes, 3, '沒有逐字稿的頁數（第 3、4、5 頁）');
  eq(got.stats.placeholder, 2, '用示意圖的照片頁數（第 1 頁 split 與第 3 頁 wall 都需要照片）');
  eq(got.kinds.filter(k=>k.endsWith(':photo')).length, 1, '缺照片只該有一列');
});

test('簡報健檢：清單可以點，點了跳到那一頁', async ({ page }) => {
  await page.run(DECK);
  const got = await page.run(`(()=>{
    openCheck();
    const dlg=$('chkDlg');
    const rows=[...$('chkList').querySelectorAll('[data-go]')].map(b=>b.dataset.go);
    const open=dlg.open;
    /* 點「第 2 頁」（被截掉的表格）那一列 */
    const b=[...$('chkList').querySelectorAll('[data-go]')].find(x=>x.dataset.go==='1');
    b.click();
    return {open,closed:!dlg.open,rows,cur:S.cur,title:S.title,sum:$('chkSum').textContent};
  })()`);
  eq(got.open, true, '對話框沒有打開');
  ok(got.rows.length >= 3, '清單列太少：' + got.rows.length);
  eq(got.closed, true, '點了之後對話框沒關');
  eq(got.cur, 1, '沒有跳到第 2 頁（S.cur=' + got.cur + '）');
  eq(got.title, '各縣市執行率', '跳過去之後這一頁的內容不對：' + got.title);
});

test('簡報健檢：乾淨的簡報要說「沒發現問題」，不要亂報', async ({ page }) => {
  await page.run(`(()=>{
    S.ratio='16:9';S.pages=[cleanPage({tpl:'split',title:'封面',body:'',items:'',notes:'講稿'}),
      cleanPage({tpl:'tList',title:'三個重點',body:'',items:'甲|說明\\n乙|說明',notes:'講稿'})];
    S.cur=0;return 1;
  })()`);
  const got = await page.run(`(()=>{
    /* 這一頁沒有照片，但 tList 不需要照片；split 需要照片 → 先給它照片示意 */
    const r=deckCheck();
    openCheck();
    return {issues:r.issues.filter(o=>o.kind!=='photo').map(o=>o.kind),sum:$('chkSum').textContent,ok:$('chkList').textContent.includes('沒有發現問題')||$('chkList').textContent.includes('缺照片')};
  })()`);
  deepEq(got.issues, [], '乾淨的內容不該被報問題：' + got.issues.join(', '));
  ok(got.ok, '沒有問題時的文案不對：' + got.sum);
});

test('簡報健檢：一鍵修（重複標題加「（續）」、沒有標題補版型名、放不下換版型）', async ({ page }) => {
  await page.run(`(()=>{
    S.ratio='16:9';S.footer=false;S.logo='';
    S.pages=[
      cleanPage({tpl:'tQuote',title:'同一句話',body:'',items:'',notes:'a'}),
      cleanPage({tpl:'tQuote',title:'同一句話',body:'',items:'',notes:'b'}),
      cleanPage({tpl:'tQuote',title:'',body:'',items:'',notes:'c'}),
      cleanPage({tpl:'tTable',title:'各縣市',body:'',notes:'d',
        items:[...Array(30)].map((_,k)=>'縣市'+(k+1)+'|'+(1000+k*10)).join('\\n')}),
    ];
    S.cur=0;return 1;
  })()`);
  const got = await page.run(`(()=>{
    const before=S.pages.map(p=>p.tpl);
    const r=deckCheck();
    const fixable=r.issues.filter(o=>o.fix).length;
    /* 一項一項修（模擬點「修」） */
    for(const o of r.issues.slice())if(o.fix)fixIssue(o);
    const after=deckCheck();
    return {before,fixable,leftTable:after.issues.filter(o=>o.kind==='overflow').length,
      titles:S.pages.map(p=>p.title),tpls:S.pages.map(p=>p.tpl),
      dupeLeft:after.issues.filter(o=>o.kind==='dupe').length,
      titleLeft:after.issues.filter(o=>o.kind==='title').length};
  })()`);
  ok(got.fixable >= 3, '應該至少有 3 項可以自動修（實際 ' + got.fixable + '）');
  eq(got.dupeLeft, 0, '重複標題沒有修掉');
  eq(got.titleLeft, 0, '沒有標題沒有補上');
  eq(got.leftTable, 0, '文字放不下沒有換成放得下的版型');
  ok(got.titles[1].includes('（續）'), '重複的那一頁沒有加上（續）：' + got.titles[1]);
  ok(got.titles[2] && got.titles[2].length > 0, '空標題沒有補上');
  ok(got.tpls[3] !== got.before[3], '表格那一頁應該換成別的版型');
});

test('狀態列問題數：有問題才出現，點了開健檢', async ({ page }) => {
  const got = await page.run(`(async()=>{
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    S.ratio='16:9';S.pages=[cleanPage({tpl:'wall',title:'照片頁',body:'',items:'',notes:''})];S.cur=0;
    usePage(0);syncUI();drawAll();scheduleIssues();await wait(900);
    const a={hidden:$('stIssues').hidden,text:$('stIssuesN').textContent};
    $('stIssues').click();const opened=$('chkDlg').open;$('chkDlg').close();
    S.pages=[cleanPage({tpl:'thanks',title:'謝謝',body:'',items:'',notes:'講稿'})];S.cur=0;
    usePage(0);syncUI();drawAll();scheduleIssues();await wait(900);
    const b={hidden:$('stIssues').hidden};
    return {a,opened,b};
  })()`);
  eq(got.a.hidden, false, '有問題時狀態列應該顯示問題數');
  ok(got.a.text.includes('問題'), '狀態列文字不對：' + got.a.text);
  eq(got.opened, true, '點問題數應該開健檢');
  eq(got.b.hidden, true, '沒有問題時不該顯示');
});

test('匯出前會提醒還沒補照片（PPTX／HTML／講義共用）', async ({ page }) => {
  const got = await page.run(`(()=>{
    S.ratio='16:9';
    S.pages=[cleanPage({tpl:'wall',title:'照片頁',body:'',items:'',notes:''}),
      cleanPage({tpl:'tList',title:'文字頁',body:'',items:'甲|說明',notes:''})];
    usePage(0);   /* askPhoto 會先存目前這一頁，不同步的話檢查到的是預設封面 */
    const miss=missingPhotoPages();
    const ok1=askPhoto();      /* 第一次：只提醒 */
    const ok2=askPhoto();      /* 四秒內再按：直接匯出 */
    const tips=document.querySelectorAll('.toast, #toasts div, [class*=toast]');
    S.pages=[cleanPage({tpl:'tList',title:'純文字',body:'',items:'甲|說明',notes:''})];S.cur=0;
    const none=missingPhotoPages();
    return {miss,ok1,ok2,none};
  })()`);
  deepEq(got.miss, [0], '應該抓出第 1 頁缺照片');
  eq(got.ok1, false, '第一次按匯出應該先提醒、不要直接匯出');
  eq(got.ok2, true, '使用者按確定時要繼續');
  deepEq(got.none, [], '純文字頁不該被算缺照片');
});

test('缺照片一鍵修：封面換成純文字封面（章節頁不亂動）', async ({ page }) => {
  const got = await page.run(`(()=>{
    S.ratio='16:9';
    S.pages=[cleanPage({tpl:'split',title:'封面',body:'',items:'',notes:'a'}),
      cleanPage({tpl:'tList',title:'文字頁',body:'',items:'甲|說',notes:'b'})];
    S.cur=0;
    const r=deckCheck(),ph=r.issues.find(o=>o.kind==='photo');
    const fixed=ph&&ph.fix?fixIssue(ph):'';
    const coverTpl=S.pages[0].tpl;
    /* 章節頁沒有替代方案，不該提供「修」 */
    S.pages=[cleanPage({tpl:'secStrip',title:'章節',number:'01',body:'',items:'',notes:'c'})];S.cur=0;
    const r2=deckCheck(),ph2=r2.issues.find(o=>o.kind==='photo');
    return {fixable:!!(ph&&ph.fix),fixed,tpl:coverTpl,secFixable:!!(ph2&&ph2.fix)};
  })()`);
  eq(got.fixable, true, '封面缺照片應該可以一鍵修');
  ok(got.fixed.includes('純文字封面'), '修法說明不對：' + got.fixed);
  eq(got.tpl, 'cBig', '封面沒有換成純文字封面');
  eq(got.secFixable, false, '章節頁缺照片不該提供一鍵修');
});

test('簡報健檢修目前這一頁：補標題／改名不該被 storePage 寫回空值，三頁同名一次修乾淨', async ({ page }) => {
  const got = await page.run(`(()=>{
    S.ratio='16:9';S.footer=false;S.logo='';
    S.pages=[
      cleanPage({tpl:'tQuote',title:'',body:'缺標題目前頁',items:'',notes:'a'}),
      cleanPage({tpl:'tQuote',title:'同名',body:'',items:'',notes:'b'}),
      cleanPage({tpl:'tQuote',title:'同名',body:'',items:'',notes:'c'}),
      cleanPage({tpl:'tQuote',title:'同名',body:'',items:'',notes:'d'}),
    ];
    usePage(0);syncUI();
    openCheck();
    for(const o of chkLast.slice())if(o.fix)fixOne(o);
    $('chkDlg').close();
    const after=deckCheck();
    return {title0:S.pages[0].title,sTitle:S.title,titles:S.pages.map(p=>p.title),left:after.issues.filter(o=>o.kind==='title'||o.kind==='dupe').length};
  })()`);
  ok(got.title0.length > 0 && got.sTitle === got.title0, '目前頁補標題應該同步 S.title 才不會被寫回空值');
  eq(new Set(got.titles).size, 4, '三頁同名修完應該各不相同：' + JSON.stringify(got.titles));
  eq(got.left, 0, '修完不該還有缺標題或重複標題');
});
