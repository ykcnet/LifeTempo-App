import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';

const root=new URL('.',import.meta.url);
const read=path=>fs.readFileSync(new URL(path,root),'utf8');

test('Pages build emits only the allowlisted static PWA files',()=>{
  execFileSync(process.execPath,['build-pages.mjs'],{cwd:new URL('.',import.meta.url)});
  const output=new URL('./_site/',root);
  for(const file of ['.nojekyll','index.html','app-version.js','manifest.webmanifest','sw.js','vendor/ical.js','LifeTempo-Icons/android/play-store-512.png','.well-known/assetlinks.json']) {
    assert.equal(fs.existsSync(new URL(file,output)),true,file);
  }
  for(const file of ['server.mjs','data/owner-token','android/app/build.gradle.kts','localization-sources/tw-2027.csv']) {
    assert.equal(fs.existsSync(new URL(file,output)),false,file);
  }
});

test('version.json, app-version.js, gradle and UI stay aligned',()=>{
  const json=JSON.parse(read('version.json')),bundle=read('app-version.js'),gradle=read('android/app/build.gradle.kts'),html=read('index.html');
  assert.match(bundle,new RegExp("name: '" + json.name.replaceAll('.', '\\.') + "', code: " + json.code + ", label: '" + json.name + '（' + json.code + '）'));
  assert.match(gradle,new RegExp('versionCode = ' + json.code + '\\b'));
  assert.match(gradle,new RegExp('versionName = "' + json.name.replaceAll('.', '\\.') + '"'));
  assert.match(html,/<script src="app-version\.js"><\/script>/);
  assert.match(html,/id="appVersionInfo"/);
  assert.match(html,/id="homeVersionInfo">版本 \$\{esc\(appVersionLabel\(\)\)\}/);
});

test('mobile layout reserves nav, safe-area and keyboard space for pages and modals',()=>{
  const html=read('index.html'),enhancements=read('enhancements.js'),css=read('localization.css');
  assert.match(html,/\.modal-wrap\{top:var\(--top-nav-h,64px\);bottom:calc\(var\(--keyboard-inset,0px\)/);
  assert.match(html,/scroll-padding-bottom:calc\(max\(16px,env\(safe-area-inset-bottom\)\) \+ var\(--keyboard-inset,0px\)\)/);
  assert.doesNotMatch(css,/\.modal-wrap\{bottom:57px\}/);
  assert.match(enhancements,/function syncViewportMetrics\(\)/);
  assert.match(enhancements,/visualViewport/);
  assert.match(enhancements,/keepFocusedFieldVisible/);
  assert.match(enhancements,/ResizeObserver/);
  assert.match(html,/class="hero-meta"/);
  assert.match(html,/\.hero p>span\{white-space:nowrap\}/);
});

test('mobile keeps calendar navigation controls and AI planning is removed',()=>{
  const html=read('index.html');
  assert.doesNotMatch(html,/id="aiPlanBtn"|id="aiPlanNav"|id="aiImportNav"|id="aiSettingsSection"/);
  assert.doesNotMatch(html,/AI 行程規劃|AI 行程匯入|AI 設定/);
  assert.match(html,/id="prev"/);
  assert.match(html,/id="today"/);
  assert.match(html,/id="next"/);
});

test('desktop hides bottom navigation while phone navigation remains fixed',()=>{
  const html=read('index.html');
  assert.match(html,/@media\(min-width:651px\)\{\s*\.bottom-nav\{display:none!important\}\s*\.app\{padding-bottom:0;padding-left:env\(safe-area-inset-left\);padding-right:env\(safe-area-inset-right\)\}\s*\}/);
  assert.match(html,/@media\(max-width:650px\)\{[\s\S]*?\.bottom-nav\{position:fixed;bottom:0/);
});

test('large font scaling keeps navigation, month cells, agenda and booking rows from clipping',()=>{
  const html=read('index.html'),css=read('localization.css'),enh=read('enhancements.js');
  assert.match(enh,/more\.innerHTML='<span aria-hidden="true">☰<\/span>更多'/);
  assert.match(enh,/class="agenda-day shared-calendar-row"/);
  assert.match(css,/\.shared-calendar-row\{display:flex;flex-wrap:wrap/);
  assert.match(css,/\.month-cell \.month-day-number\{min-width:1\.5em;width:auto;height:1\.5em/);
  assert.match(css,/@media\(max-width:950px\)\{\s*\.booking-columns\{display:none\}\s*\.booking-slot\{display:flex;flex-wrap:wrap/);
  assert.match(html,/\.agenda-day\{grid-template-columns:minmax\(0,1fr\);gap:6px\}/);
  assert.match(html,/grid-template-columns:max-content/);
  assert.match(html,/@media\(max-width:350px\)\{/);
  assert.match(html,/\.search\{flex:1 1 190px;min-width:0\}\.search input\{width:100%\}/);
  assert.match(enh,/function fitWeekColumns\(\)/);
  assert.match(html,/data-min-col=/);
});

test('mobile today/calendar/month navigation clears search and lands on the selected view',()=>{
  const source=read('enhancements.js'),start=source.indexOf('function prepareBottomNavigation('),end=source.indexOf('\n}',start)+2;
  const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const parse=value=>new Date(value+'T00:00:00');
  const context=vm.createContext({query:'台南',today:new Date('2026-10-15T00:00:00Z'),cursor:new Date('2026-10-01T00:00:00Z'),iso,parse});
  vm.runInContext(source.slice(start,end),context);
  const todayIso=iso(new Date());
  for(const view of ['日','週','月']){
    context.query='台南';context.cursor=new Date('2026-10-01T00:00:00Z');
    vm.runInContext(`prepareBottomNavigation('${view}')`,context);
    assert.equal(context.query,'');
    assert.equal(iso(context.cursor),view==='日'?todayIso:'2026-10-01');
  }
  for(const selector of ['.bottom-nav [data-goview]','.nav [data-goview]','.view-switch [data-view]','.sidebar [data-mini]','#today','#prev','#next','#pageHome','#pagePrevious','#pageNext']) assert.ok(source.includes(selector),selector);
  assert.match(source,/button\.matches\('\.bottom-nav \[data-goview\]'\)\) prepareBottomNavigation\(nextView\)/);
  assert.match(source,/location\.hostname === 'appassets\.androidplatform\.net'/);
});

test('mobile and desktop navigation scrolls the new view into the screen',()=>{
  const source=read('enhancements.js'),start=source.indexOf('function scrollNavigationToTop('),end=source.indexOf('\n}',start)+2;
  const calls=[],context=vm.createContext({window:{scrollTo:options=>calls.push(['window',options])},document:{querySelector:()=>({scrollTo:options=>calls.push(['main',options])})},requestAnimationFrame:callback=>callback(),scheduleCalendarScroll:callback=>callback()});
  vm.runInContext(source.slice(start,end)+';scrollNavigationToTop()',context);
  assert.deepEqual(JSON.parse(JSON.stringify(calls)),[['window',{top:0,behavior:'instant'}],['main',{top:0,behavior:'instant'}]]);
  assert.match(source,/\.view-switch \[data-view\],\.sidebar \[data-mini\].*#today,#prev,#next,#pageHome,#pagePrevious,#pageNext/);
  assert.match(source,/button\.matches\('\.bottom-nav \[data-goview\]'\)\) prepareBottomNavigation\(nextView\)/);
  assert.match(source,/const previousView=lastRenderedView/);
  assert.match(source,/if\(view!==previousView\)scrollNavigationToTop\(\)/);
});

test('mobile workspace menu exposes full feature names and category controls',()=>{
  const enhancements=read('enhancements.js');
  for(const label of ['空檔預約','共享行事曆','管理共享與權限','行事曆設定','管理分類','我的分類']) assert.ok(enhancements.includes(label),label);
  assert.match(enhancements,/pageViewBack/);
  assert.match(enhancements,/pageViewForward/);
  assert.match(read('index.html'),/@media\(max-width:650px\)\{\.page-navigation/);
  assert.match(enhancements,/option value="共享">管理共享與權限/);
  assert.match(enhancements,/option value="manage-categories">管理分類/);
  assert.match(read('index.html'),/data-invitecalendar=/);
  assert.match(read('index.html'),/data-editcalendar=/);
  assert.match(read('index.html'),/function manageCategories\(\)/);
});

test('mobile settings remove AI section and shared management actions remain visible',()=>{
  const enhancements=read('enhancements.js'),styles=read('localization.css');
  assert.doesNotMatch(enhancements,/AI 設定|androidAISetup|一鍵連線 AI/);
  assert.match(styles,/\.workspace-function \.main>\.tool-row:has\(#createCalendar\)\{display:flex!important;flex-wrap:wrap\}/);
});

test('calendar agenda shows category labels and clear today markers',()=>{
  assert.match(read('enhancements.js'),/agenda-category/);
  assert.match(read('enhancements.js'),/month-cell\[data-day=/);
  assert.match(read('localization.css'),/\.day-head\.is-today strong/);
  assert.match(read('localization.css'),/\.month-cell\.is-today \.month-day-number/);
});

test('Gregorian dates are larger than lunar labels in calendar and agenda views',()=>{
  const styles=read('localization.css');
  assert.match(styles,/\.workspace-calendar \.day-head strong\{font-size:1\.25rem!important\}/);
  assert.match(styles,/\.workspace-calendar \.day-head \.lunar\{font-size:\.6875rem!important\}/);
  assert.match(styles,/\.month-cell \.month-day-number\{[^}]*font-size:1rem;font-weight:700/);
  assert.match(styles,/\.month-cell \.month-day \.lunar\{font-size:\.5625rem/);
  assert.match(styles,/\.agenda-date\{font-size:1rem!important\}/);
  assert.match(styles,/\.agenda-date small\{font-size:\.8125rem\}/);
});

test('mobile month date badge and fixed navigation are restricted to phone widths',()=>{
  const enhancements=read('enhancements.js');
  assert.match(enhancements,/if \(isMobileExperience\(\)\) document\.querySelectorAll\('\.month-day'\)/);
  assert.match(read('index.html'),/@media\(max-width:650px\)\{\.month-day/);
});

test('desktop and mobile share a responsive page navigation bar',()=>{
  const html=read('index.html');
  assert.match(html,/\.page-navigation\{display:flex;justify-content:flex-end/);
  assert.match(html,/@media\(max-width:650px\)\{\.page-navigation\{display:flex;flex-wrap:wrap/);
  assert.match(read('enhancements.js'),/id="pageHome"/);
  assert.match(read('enhancements.js'),/id="pagePrevious"/);
  assert.match(read('enhancements.js'),/id="pageNext"/);
});

test('cross-device sync stays behind the authenticated server and leaves static Pages serverless',()=>{
  const client=read('booking-client.js');
  assert.match(client,/api\/owner\/calendar-sync/);
  assert.match(client,/Authorization:`Bearer \$\{token\}`/);
  assert.match(client,/revision/);
  const workflow=read('.github/workflows/pages.yml');
  assert.match(workflow,/node build-pages\.mjs/);
  assert.doesNotMatch(read('build-pages.mjs'),/server\.mjs/);
});

test('Android AI backend is removed from booking client and server',()=>{
  const client=read('booking-client.js'),server=read('server.mjs');
  assert.doesNotMatch(client,/connectAndroidAIBackend|calendarAIEndpoint|calendarAIHeaders/);
  assert.doesNotMatch(server,/\/api\/ai\/|AIPlanner|callLLM|generateMockPlan/);
  assert.match(server,/nativeApiMethods\[url\.pathname\]/);
});

test('PWA manifest and Service Worker resolve within a repository subpath',()=>{
  const manifest=JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.start_url,'./');
  assert.equal(manifest.scope,'./');
  assert.ok(manifest.icons.every(icon=>!icon.src.startsWith('/')));
  assert.match(read('enhancements.js'),/new URL\('sw\.js',appBase\)/);
  assert.match(read('sw.js'),/new URL\('\.\/', self\.location\.href\)/);
});

test('Pages workflow deploys master and uses the static allowlist builder',()=>{
  const workflow=read('.github/workflows/pages.yml');
  assert.match(workflow,/branches: \[master\]/);
  assert.match(workflow,/node build-pages\.mjs/);
  assert.match(workflow,/actions\/deploy-pages@v4/);
});