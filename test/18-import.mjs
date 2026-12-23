/* 既有簡報重新排版時不能漏內容：照片要看得到、表格旁的文字要留著、欄名含數字的圖表不能多一條、
   命令列 PPTX＋套裝要真的換版型。投影片用程式組出來，不依賴任何真實簡報。 */
import { test, ok, eq, deepEq } from './lib/check.mjs';
import { spawnSync } from 'node:child_process';
import { writeFileSync, existsSync, unlinkSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/* 在頁面裡用 App 自己的 makeZip 組一份 PPTX，留在 window.__fx */
const FIXTURE = `(async()=>{
  const NSX='xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
  const E=12700*.5,xf=(t,x,y,w,h)=>'<'+t+':xfrm><a:off x="'+x*6350+'" y="'+y*6350+'"/><a:ext cx="'+w*6350+'" cy="'+h*6350+'"/></'+t+':xfrm>';
  const tx=(s,x,y,w,sz)=>'<p:sp><p:nvSpPr><p:cNvPr id="1" name="t"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>'+xf('a',x,y,w,sz*3)+'</p:spPr><p:txBody><a:bodyPr/><a:p><a:r><a:rPr sz="'+sz*100+'"/><a:t>'+s+'</a:t></a:r></a:p></p:txBody></p:sp>';
  const pic=(n,x,y,w,h,name='p')=>'<p:pic><p:nvPicPr><p:cNvPr id="9" name="'+name+'"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId'+n+'"/></p:blipFill><p:spPr>'+xf('a',x,y,w,h)+'</p:spPr></p:pic>';
  const tbl=rows=>'<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="8" name="g"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>'+xf('p',100,300,1000,300)+'<a:graphic><a:graphicData><a:tbl>'+rows.map(r=>'<a:tr>'+r.map(c=>'<a:tc><a:txBody><a:p><a:r><a:t>'+c+'</a:t></a:r></a:p></a:txBody></a:tc>').join('')+'</a:tr>').join('')+'</a:tbl></a:graphicData></a:graphic></p:graphicFrame>';
  const slides=[
    tx('年度成果報告',100,300,1000,44)+tx('主計單位',100,500,900,20)+(window.__cover?pic(1,1200,0,700,1080):''),
    tx('系統畫面說明',100,60,1500,36)+tx('提示詞第一版',100,900,500,18)+pic(1,300,200,1200,600),
    tx('操作前後對照',100,60,1500,36)+pic(1,100,200,800,500)+pic(2,1000,200,800,500),
    tx('核對結果先看重點',100,60,1500,36)+[0,1,2,3].map(i=>tx('第'+(i+1)+'項核對重點說明',100,220+i*180,600,18)).join('')+pic(2,900,200,900,700),
    tx('每月作業時間比較',100,60,1500,36)+tbl([['項目','時間'],['人工','25 分鐘'],['工具','5 分鐘']])+tx('不需逐筆鍵入，金額由清冊直接取得',100,800,900,18)+tx('每月約 3,000 筆保費資料要開傳票',100,900,900,18),
    pic(1,0,0,1920,1080,'版面底圖')+tx('底圖上的條列',100,60,1500,36)+[0,1,2].map(i=>tx('底圖第'+(i+1)+'個重點文字',100,220+i*180,600,18)).join('')];
  const png=async(w,h,c)=>{const v=document.createElement('canvas');v.width=w;v.height=h;const g=v.getContext('2d');g.fillStyle=c;g.fillRect(0,0,w,h);return new Uint8Array(await (await new Promise(r=>v.toBlob(r))).arrayBuffer())};
  const enc=new TextEncoder(),f=[],add=(name,d)=>f.push({name,data:typeof d==='string'?enc.encode('<?xml version="1.0" encoding="UTF-8"?>'+d):d});
  const R='http://schemas.openxmlformats.org/officeDocument/2006/relationships/',rels=a=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+a.map(([i,t,g])=>'<Relationship Id="'+i+'" Type="'+R+t+'" Target="'+g+'"/>').join('')+'</Relationships>';
  add('ppt/presentation.xml','<p:presentation '+NSX+'><p:sldIdLst>'+slides.map((_,i)=>'<p:sldId id="'+(256+i)+'" r:id="rId'+(i+1)+'"/>').join('')+'</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>');
  add('ppt/_rels/presentation.xml.rels',rels(slides.map((_,i)=>['rId'+(i+1),'slide','slides/slide'+(i+1)+'.xml'])));
  slides.forEach((s,i)=>{add('ppt/slides/slide'+(i+1)+'.xml','<p:sld '+NSX+'><p:cSld><p:spTree>'+s+'</p:spTree></p:cSld></p:sld>');
    add('ppt/slides/_rels/slide'+(i+1)+'.xml.rels',rels([['rId1','image','../media/a.png'],['rId2','image','../media/b.png']]))});
  add('ppt/media/a.png',await png(1200,600,'#c33'));add('ppt/media/b.png',await png(800,500,'#36c'));
  window.__fx=new Uint8Array(await makeZip(f).arrayBuffer());return __fx.length})()`;

test('匯入 PPTX：每一張內容照片都畫得出來，底圖不算，文字也都在', async ({ page }) => {
  await page.run(FIXTURE);
  const got = await page.run(`(async()=>{
    S.ratio='16:9';S.footer=false;
    const r=await pagesFromPptx(__fx);S.pages=r.pages;usePage(0);
    const draw=p=>withState(ovOf(p),()=>renderSVG(TPLBY[p.tpl],imgsOf(p.sel,'thumb'),'i_'));
    return S.pages.map(p=>{const svg=draw(p),t=plainOf(svg);return{tpl:p.tpl,sel:p.sel.length,drawn:(svg.match(/<image /g)||[]).length,
      lost:[p.title,...(p.items+'\\n'+p.body).split(/[\\n|]/)].filter(s=>s.trim()&&!t.includes(flatOf(s.replace(/\\s+/g,'').toLowerCase())))}});
  })()`);
  deepEq(got.map(g => g.lost), [[], [], [], [], [], []], '有文字沒有畫出來');
  deepEq(got.slice(1, 4).map(g => [g.tpl, g.sel, g.drawn]), [['figure', 1, 1], ['figure', 2, 2], ['figure', 1, 1]], '有照片的頁面');
  eq(got[4].tpl, 'tTable', '表格頁');
  ok(got[5].tpl !== 'figure', '整頁底圖不該變成單圖頁（本工具輸出的 PPTX 就是這種結構）');
  const hid = await page.run(`deckCheck().issues.filter(o=>o.kind==='hidden').length`);
  eq(hid, 0, '本工具輸出的底圖不該被提醒「照片沒顯示」');
});

test('會不會顯示照片：名單和實際畫出來的一致（每個版型、三種尺寸）', async ({ page }) => {
  const bad = await page.run(`(()=>{const out=[];for(const r of ['16:9','1:1','9:16']){S.ratio=r;for(const t of TPL){if(!tplOK(t))continue;
    if(/<image /.test(renderSVG(t,samples.map(x=>imgOf(x,x.src)),'u_'))!==usesPhoto(t))out.push(r+' '+t.id)}}return out})()`);
  deepEq(bad, [], 'usesPhoto 與實際不符');
});

test('表格下方的說明：放不下要提醒，沒有說明時版面不變', async ({ page }) => {
  const got = await page.run(`(()=>{
    S.ratio='16:9';S.footer=false;const base={tpl:'tTable',title:'表格',subtitle:'',items:'甲|1\\n乙|2'};
    const over=body=>withState({...base,body},()=>overflowNote(renderSVG(TPLBY.tTable,[],'t_'),TPLBY.tTable));
    return {short:over('一行說明文字'),long:over([...Array(60)].map((_,i)=>'第'+i+'段很長的說明文字，內容超過表格下方能放的範圍').join('\\n'))};
  })()`);
  eq(got.short, '', '短說明不該提醒');
  ok(got.long.includes('內文'), '說明放不下時要提醒：' + got.long);
});

test('圖表：欄名含數字（114年度、12月較上月底增減）不會變成一筆資料', async ({ page }) => {
  const got = await page.run(`(()=>{
    const c=i=>{const d=chartData({t:{items:i}});return[d.cats.join(','),d.series.map(s=>s.name).join(',')]};
    return {
      roc:c('科目|114年度|115年度\\n用人費用|320|335\\n業務費用|210|198'),
      blank:c('|12月較上月底增減（億元）\\n累積短絀|-5.76\\n基金|52'),
      yr:c('|2024|2025\\n甲|3|4\\n乙|5|6'),
      plain:c('第一季|120\\n第二季|180'),unit:c('甲|3個月\\n乙|5個月'),money:c('甲|1,200 萬元\\n乙|(300)'),
      kind:[isNumericTable('科目|114年度|115年度\\n甲|3|4\\n乙|5|6'),chartKind('月份|114年度\\n1月|3\\n2月|4\\n3月|3\\n4月|4\\n5月|6')]};
  })()`);
  deepEq(got.roc, ['用人費用,業務費用', '114年度,115年度'], '年度欄名');
  deepEq(got.blank, ['累積短絀,基金', '12月較上月底增減（億元）'], '左上角空白');
  deepEq(got.yr, ['甲,乙', '2024,2025'], '左上角空白、欄名是年份');
  deepEq([got.plain[0], got.unit[0], got.money[0]], ['第一季,第二季', '甲,乙', '甲,乙'], '第一列是資料時不能當成欄名');
  deepEq(got.kind, [true, 'cLine'], '自動挑圖表');
});

test('健檢：選了照片但版型不會顯示時要講，修了就看得到', async ({ page }) => {
  const got = await page.run(`(()=>{
    S.ratio='16:9';S.footer=false;lib.length=0;lib.push({...samples[0],id:900,name:'a',blob:new Blob(['x'])});
    S.pages=[cleanPage({tpl:'tList',title:'有照片的條列',items:'甲|說明\\n乙|說明',sel:[900]}),cleanPage({tpl:'tList',title:'沒照片的條列',items:'甲|說明'})];S.cur=0;usePage(0);
    const a=deckCheck().issues.filter(o=>o.kind==='hidden');const w=a[0]&&fixIssue(a[0]);
    return {n:a.length,pages:a[0]&&a[0].pages,w:!!w,tpl:S.pages.map(p=>p.tpl),left:deckCheck().issues.filter(o=>o.kind==='hidden').length};
  })()`);
  deepEq(got, { n: 1, pages: [0], w: true, tpl: ['figure', 'tList'], left: 0 }, '照片沒有顯示');
});

test('命令列：PPTX 直接加 --suite 會換版型，照片封面保留', async ({ page }) => {
  const f = join(root, 'test/.import-suite.pptx'), o = join(root, 'test/.import-suite-out.pptx'), j = join(root, 'test/.import-suite.json');
  await page.run('window.__cover=true');await page.run(FIXTURE);
  writeFileSync(f, Buffer.from(await page.run(`(()=>{let s='';for(const b of __fx)s+=String.fromCharCode(b);return btoa(s)})()`), 'base64'));
  try {
    const r = spawnSync(process.execPath, [join(root, 'cli/pptgen.mjs'), 'build', f, '-o', o, '--suite', '深色簡報', '--project', j],
      { encoding: 'utf8', timeout: 120000, env: { ...process.env, CHROME_FLAGS: process.env.CHROME_FLAGS || '--no-sandbox' } });
    eq(r.status, 0, r.stderr.slice(0, 300));
    const st = JSON.parse(readFileSync(j, 'utf8')).state;
    deepEq(st.pages.map(p => p.tpl).slice(0, 5), ['split', 'figure', 'figure', 'figure', 'tTable'], '有照片的封面要保留');
    const q = spawnSync(process.execPath, [join(root, 'cli/pptgen.mjs'), 'build', f, '-o', o, '--suite', '深色簡報', '--project', j, '--no-images'],
      { encoding: 'utf8', timeout: 120000, env: { ...process.env, CHROME_FLAGS: process.env.CHROME_FLAGS || '--no-sandbox' } });
    eq(q.status, 0, q.stderr.slice(0, 300));
    eq(JSON.parse(readFileSync(j, 'utf8')).state.pages[0].tpl, 'cBig', '沒有照片的封面要換成套裝的');
    eq(st.bg, '#14233a', '套裝底色');
  } finally { for (const x of [f, o, j]) if (existsSync(x)) unlinkSync(x); }
});
