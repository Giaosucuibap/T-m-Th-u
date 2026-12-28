import { transparencyIndex, transparencyChip } from './lib/transparency.js';
import { initInvestorInput, readInvestorInput } from './investor-input.js';
import { createWardPicker } from './ward-picker.js';
import { hardFilterReason } from './lib/hard-filter.js';
import { createResultView, resultRows, wordDrops } from './lib/result-view.js';
import { markHtml, intended } from './lib/text-match.js';
import { keywordMarks } from './lib/keyword-any.js';
import { attachExcludeNote, attachKeywordNote, attachMustNote } from './lib/exclude-note.js';
import { createSearchIndex } from './lib/search-index.js';
import { GATE_LABEL, coverageText } from './lib/match-gate.js';
import { formatMoney, formatDate, BID_STATUS_LABEL } from './lib/core.js';
import { statusOf, filterAndSort, missingFields, dataConfidence, actionFor } from './lib/decision.js';
import { validateCriteria, CRITERIA_FIELDS, runTenders, safeSource, deadlineInfo, freshness, buildDeadlineCalendar, splitProvinceNames } from './lib/workspace.js';
import { icon } from './lib/icons.js';
import { TENDER_CATEGORIES, normalizeCategory, categoryLabel, tenderFieldOf, matchesTenderCategory, summarizeTenderFields } from './lib/tender-categories.js';
import { createRunComparison } from './run-compare-ui.js';
import { findBaseline, diffBadges, diffSummaryText } from './lib/run-baseline.js';
import { lifecycleLabel } from './lib/lifecycle.js';
import { checklistItemsFor, checklistProgress } from './lib/capability.js';
import { bestContractMatch, MATCH_LABEL } from './lib/contracts.js';
import { checklistDueItems } from './lib/checklist-due.js';
import { approvalLabel } from './lib/approval.js';
import { contractMatrix, matrixSummary } from './lib/hsmt-matrix.js';
import { marketBidPercentiles } from './lib/rivals.js';
import { guaranteeReminder } from './lib/audit-filter.js';
import { TOUCH, PLATFORM, pageSize, capChipHtml } from './lib/device.js';
import { parseNaturalQuery, moneyShort, moneyTile } from './lib/nl-query.js';
import { needsPanel } from './lib/needs-panel.js';

const $=id=>document.getElementById(id);
initInvestorInput($('investor'));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const show=(id,on)=>$(id).classList.toggle('hidden',!on);
const LAST='gscb_last_search', RUN='gscb_search_run';
let STATE={tenders:[],runs:[],savedSearches:[]}, runId='', page=1, timer=null, refreshing=false, starting=false;
let filtered=[], selected=new Set(), toastTimer=null, pendingCriteria=null, pendingRefresh=false;
let resultIndex=createSearchIndex([]);
const wardPicker=createWardPicker({send,province:$('province'),ward:$('ward'),list:$('ward-list'),hint:$('ward-hint'),investor:$('investor')});
const checklistDrafts=new Map(), checklistSaving=new Set();
/* Máy cảm ứng: 20 gói một trang (cuộn bằng ngón tay); máy tính giữ 30. */
const PAGE_SIZE=pageSize(30,20);
/* Thẻ đang mở chi tiết trên máy cảm ứng (nhớ qua các lần vẽ lại danh sách). */
const opened=new Set();
const readLocal=(k,fallback)=>{try{return JSON.parse(localStorage.getItem(k))??fallback;}catch{return fallback;}};
const writeLocal=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}}
function criteria(){
  const out=Object.fromEntries(CRITERIA_FIELDS.map(k=>[k,$(k).value.trim()]));
  return {...out,...wardPicker.read(),investor:$('investor').value.trim()};
}
function validatedFormCriteria(){
  const out=criteria();
  if(!$('ward').checkValidity()){$('ward').reportValidity();return null;}
  if(!readInvestorInput($('investor')))return null;
  return {...out,investor:$('investor').value};
}
$('category').innerHTML=TENDER_CATEGORIES.map(c=>`<option value="${esc(c.value)}">${esc(c.label)}</option>`).join('');
const noteExclude=attachExcludeNote($('excludeKeywords')),noteMust=attachMustNote($('mustKeywords')),noteKeyword=attachKeywordNote($('keyword'),{after:$('keyword').closest('label')});
function fillCriteria(c){wardPicker.clear();wardPicker.set(c?.wardIdentities);for(const k of CRITERIA_FIELDS)$(k).value=k==='category'?normalizeCategory(c?.[k]):(c?.[k]??'');noteExclude();noteMust();noteKeyword();writeLocal(LAST,criteria());loadWards();}
async function send(type,payload={}){
  try {const r=await chrome.runtime.sendMessage({type,payload});return r||{ok:false,message:'Tiện ích chưa trả lời. Thử tải lại trang.'};}
  catch(e){return {ok:false,message:'Không kết nối được tiện ích. Tải lại trang sau khi cập nhật. '+String(e.message||'').slice(0,160)};}
}
function notify(message,error=false){clearTimeout(toastTimer);$('toast').textContent=message;$('toast').className=`toast${error?' error':''}`;toastTimer=setTimeout(()=>show('toast',false),5500);}
function alertMessage(message){$('alert').textContent=message;$('alert').className='notice error'+(message?'':' hidden');}
function chosenRun(){return STATE.selectedRun?.id===runId?STATE.selectedRun:STATE.activeRun?.id===runId?STATE.activeRun:STATE.runs.find(r=>r.id===runId);}
const runComparison=createRunComparison({send,getRuns:()=>STATE.runs||[],getRunId:()=>runId});
/* Lượt trước cùng tiêu chí (4.17.0): hiện ngay khi lượt mới chưa có dữ liệu,
   và làm mốc gắn nhãn Mới/Đổi khi lượt mới xong. Mọi thứ gắn với ĐÚNG runId —
   đổi lượt đang xem là bỏ hết, không bao giờ trộn hai lượt. */
let baseline={runId:'',run:null,state:null,diff:null,diffFor:'',loading:false,onlyDiff:false};
/* KẾT QUẢ TỨC THÌ TỪ KHO (4.18.0): bấm tìm là đọc ngay kho trên máy và lọc
   bằng ĐÚNG cổng tiêu chí của lượt mới (passesHardFilter qua createResultView),
   hiện trong lúc e-GP chưa trả trang nào. Chỉ dùng khi KHÔNG có lượt trước cùng
   tiêu chí; luôn ghi rõ là dữ liệu đã lưu; không xuất Excel/so sánh từ đây. */
let instant={forRun:'',tenders:[],keys:[],loadedAt:0};
async function loadInstant(pending){
  const r=await send('GET_SEARCH_STATE',{scope:'warehouse'}).catch(()=>null);
  if(pending!==instantToken)return;
  const tenders=Array.isArray(r?.tenders)?r.tenders:[];
  instant={...instant,tenders,keys:tenders.map(t=>t.key),loadedAt:Date.now()};
  if(STATE.activeRun?.id===runId)render();
}
let instantToken=0;
async function syncBaseline(){
  const run=chosenRun();
  if(!run){baseline={...baseline,runId:'',run:null,state:null,diff:null,diffFor:''};return;}
  if(baseline.runId!==run.id){
    const base=findBaseline(STATE.runs||[],run);
    baseline={runId:run.id,run:base,state:null,diff:null,diffFor:'',loading:false,onlyDiff:false};
  }
  if(!baseline.run||baseline.loading)return;
  const forRun=baseline.runId,active=STATE.activeRun?.id===run.id;
  // Lượt mới chưa có dữ liệu: nạp kết quả lượt trước để hiện ngay.
  if(active&&!baseline.state){
    baseline.loading=true;
    const r=await send('GET_SEARCH_STATE',{runId:baseline.run.id});
    if(baseline.runId===forRun){baseline.loading=false;if(r?.ok&&r.selectedRun?.id===baseline.run.id)baseline.state=r;render();}
    return;
  }
  // Lượt mới đã xong: đối chiếu với lượt trước một lần.
  if(!active&&['SUCCESS','PARTIAL'].includes(run.status)&&baseline.diffFor!==run.status){
    baseline.loading=true;
    const cmp=await send('COMPARE_SEARCH_RUNS',{leftRunId:baseline.run.id,rightRunId:run.id});
    if(baseline.runId===forRun){baseline.loading=false;baseline.diff=diffBadges(cmp);baseline.diffFor=run.status;render();}
  }
}
function renderBaselineStrip(showingOld,storeView=null){
  const strip=$('baseline-strip');
  if(storeView){
    const n=storeView.summary.total;
    strip.className='instant-strip';
    strip.innerHTML=`${icon('archive',18)}<div><b>Kết quả tức thì từ kho trên máy: ${n.toLocaleString('vi-VN')} gói khớp tiêu chí.</b> Đây là dữ liệu đã lưu từ các lượt trước — có thể đã cũ hoặc thiếu gói mới đăng. Đang hỏi e-GP; danh sách tự thay bằng dữ liệu mới khi e-GP trả về. Chưa xuất Excel từ danh sách này.</div>`;
    show('baseline-strip',true);return;
  }
  const label=baseline.run?formatDate(baseline.run.finishedAt||baseline.run.startedAt):'';
  if(showingOld){
    strip.className='run-strip warn';
    strip.innerHTML=`${icon('clock',18)}<div><b>Đang cập nhật từ e-GP…</b> Trong lúc chờ, đang hiện kết quả <b>lượt trước cùng tiêu chí (${esc(label)})</b> — có thể đã cũ. Danh sách tự thay bằng dữ liệu mới khi e-GP trả về.</div>`;
    show('baseline-strip',true);return;
  }
  const sum=baseline.diff?.summary;
  if(!sum){show('baseline-strip',false);return;}
  strip.className=`run-strip${sum.sure?'':' warn'}`;
  strip.innerHTML=`${icon('compare',18)}<div>${esc(diffSummaryText(sum,label))}${sum.fresh+sum.changed?`<div class="view-toggles" style="margin:6px 0 0"><label><input type="checkbox" id="only-diff" ${baseline.onlyDiff?'checked':''}>Chỉ xem gói ${sum.sure?'Mới':'chưa thấy ở lượt trước'}/Đổi</label></div>`:''}</div>`;
  show('baseline-strip',true);
}
function badgeFor(key){
  const b=baseline.diff?.badges?.get(key);
  return b?`<span class="pill diff-${esc(b.kind)}" title="${esc(b.title)}">${esc(b.label)}</span>`:'';
}
function currentRows(){return resultIndex.rows;}
function selectedRows(){return [...selected].map(key=>resultIndex.byKey.get(key)).filter(Boolean);}
function rebuildIndex(){
  resultIndex=createSearchIndex(resultRows(STATE.tenders||[],chosenRun()));
  const chosen=$('result-province').value;
  $('result-province').innerHTML='<option value="">Mọi tỉnh trong lượt tìm</option>'+[...resultIndex.byProvinceCode.keys()].sort().map(code=>`<option value="${esc(code)}">Mã tỉnh ${esc(code)} (${resultIndex.byProvinceCode.get(code).size} gói)</option>`).join('');
  if(resultIndex.byProvinceCode.has(chosen))$('result-province').value=chosen;
}
/** Các bộ lọc nằm trong khung "Lọc thêm" đang bật bao nhiêu: khung gập lại vẫn phải thấy là đang lọc. */
function markMore(){
  const on=[$('criteria-state').value!=='MATCH',$('minScoreFilter').value!=='0',$('result-province').value,$('close-from').value,$('close-to').value,$('only').checked,$('only-watch').checked].filter(Boolean).length;
  $('more-count').textContent=on;show('more-count',on>0);
}
function viewFilters(){return {criteriaState:$('criteria-state').value,text:$('result-q').value,status:$('statusFilter').value,minScore:$('minScoreFilter').value,sortBy:$('sortBy').value,onlyMatched:$('only').checked,onlyWatch:$('only-watch').checked,provinceCode:$('result-province').value,closeFrom:$('close-from').value,closeTo:$('close-to').value};}

async function loadProvinces(){
  const r=await send('AREA_OPTIONS');
  if(!r.ok){$('ward-hint').textContent='Danh mục địa bàn chưa tải được; vẫn có thể tìm theo từ khóa.';return;}
  $('province-list').innerHTML=(r.provinces||[]).map(n=>`<option value="${esc(n)}"></option>`).join('');
}
async function loadWards(){
  return wardPicker.load();
}
async function start(){
  if(starting)return;
  const inputCriteria=validatedFormCriteria();if(!inputCriteria)return;
  const v=validateCriteria(inputCriteria);
  if(!v.ok){alertMessage(v.message);$(v.field).focus();return;}
  starting=true;$('go').disabled=true;alertMessage('');
  writeLocal(LAST,criteria());
  $('progress-text').textContent='Đang chuẩn bị lượt tìm trên e-GP…';show('progress',true);
  // Màn cảm ứng: biểu mẫu dài hơn một màn hình, bấm Tìm xong người dùng không thấy gì đổi. Cuộn tới dải tiến độ
  // (kết quả hiện ngay bên dưới). Trên máy tính dải này vốn đã nằm trong tầm mắt nên không cuộn.
  if(TOUCH)$('progress').scrollIntoView({block:'start',behavior:'smooth'});
  const token=++instantToken;instant={forRun:'',tenders:[],keys:[],loadedAt:0};
  const warehouse=loadInstant(token);
  const r=await send('TBMT_SEARCH',{...v.criteria,wardIdentities:criteria().wardIdentities,focusTab:true});
  starting=false;
  if(!r.ok){alertMessage(r.message||'Chưa bắt đầu được lượt tìm.');show('progress',false);$('go').disabled=false;return;}
  runId=r.runId;writeLocal(RUN,runId);selected.clear();page=1;
  if(token===instantToken)instant.forRun=runId;
  await refresh();
  void warehouse;
}
function schedule(){clearTimeout(timer);if(STATE.activeRun)timer=setTimeout(refresh,2000);}
async function refresh(){
  if(refreshing){pendingRefresh=true;return;}refreshing=true;
  try{
    const requestedRun=runId;
    const r=await send('GET_SEARCH_STATE',{runId:requestedRun,revision:STATE.revision});
    if(!r.ok){alertMessage(r.message);return;}
    if(requestedRun!==runId){pendingRefresh=true;return;}
    if(r.unchanged){schedule();return;}
    const ran=STATE.activeRun?.id||'';
    STATE=r;
    if(!runId)runId=STATE.selectedRun?.id||(STATE.activeRun?.mode==='form'?STATE.activeRun:null)?.id||STATE.runs.find(x=>x.mode==='form')?.id||'';
    rebuildIndex();
    // An absent remembered run must never silently display another run's records.
    renderPresets();render();schedule();
    if(ran&&ran===runId&&!STATE.activeRun&&['SUCCESS','PARTIAL'].includes(chosenRun()?.status))void NEEDS.searched();
    void syncBaseline();
  }finally{refreshing=false;if(pendingRefresh){pendingRefresh=false;queueMicrotask(refresh);}}
}

function renderPresets(){
  runComparison.refresh();
  show('presets-row',(STATE.savedSearches||[]).length>0);
  $('saved-searches').innerHTML=(STATE.savedSearches||[]).map(s=>`<span class="saved-search"><button data-preset="${esc(s.id)}" type="button" title="Điền tiêu chí: ${esc(s.name)}">${esc(s.name)}</button><button data-delete-preset="${esc(s.id)}" type="button" aria-label="Xóa bộ tìm kiếm ${esc(s.name)}">${icon('close',12)}</button></span>`).join('');
}
const RUN_LABEL={SUCCESS:'Đã hoàn tất',PARTIAL:'Kết quả một phần',ERROR:'Lượt tìm có lỗi',CANCELLED:'Đã dừng',TIMEOUT:'Quá thời gian',STARTING:'Đang chuẩn bị',RUNNING:'Đang tìm'};
function renderScope(run,all){
  show('run-scope',Boolean(run)||Boolean(runId));
  if(!run){
    if(runId)$('run-scope').innerHTML=`${icon('info')}<div>Lượt tìm đã chọn không còn trong lịch sử. Nhập tiêu chí để tìm lại hoặc chọn một lượt khác.<br>${historySelect()}</div>`;
    return;
  }
  const incomplete=['PARTIAL','ERROR','TIMEOUT','CANCELLED'].includes(run.status)||run.partial;
  // Lượt ĐANG CHẠY chưa có kết quả nào thì cũng chưa có resultStates — đó không phải "bản lưu cũ".
  const live=STATE.activeRun?.id===run.id;
  const hasKeys=Array.isArray(run.foundKeys);
  const lost=hasKeys?Math.max(0,new Set(run.foundKeys).size-all.length):0;
  $('run-scope').className=`run-strip${incomplete||lost||!hasKeys?' warn':''}`;
  const localKeyword=Boolean(run.criteria?.investor&&run.criteria?.keyword);
  const category=normalizeCategory(run.criteria?.category);
  const description=run.criteria?[category?categoryLabel(category):'',run.criteria.keyword,run.criteria.investor,run.criteria.province,run.criteria.ward].filter(Boolean).join(' · '):'';
  $('run-scope').innerHTML=`${icon(incomplete?'info':'check',18)}<div><b>${esc(RUN_LABEL[run.status]||run.status)}</b>${description?` · ${esc(description)}`:''}<span class="run-date">${esc(formatDate(run.finishedAt||run.startedAt))}${run.coverage?` · ${esc(run.coverage.text||coverageText(run.coverage))}`:''}</span>${incomplete?`<div>${esc(run.message||'Lượt bị gián đoạn.')} Không xem đây là toàn bộ kết quả thị trường.</div>`:''}${!live&&!run.resultStates?'<div>Bản lưu cũ chưa lưu riêng giá và kết quả đối chiếu tại thời điểm tìm. Các nhãn dưới đây được kiểm tra lại trên dữ liệu hiện có; nên chạy lại để xác nhận.</div>':''}${localKeyword?'<div>Từ khóa tên gói lọc tại máy trên các trang đã tải theo chủ đầu tư.</div>':''}${category.startsWith('TV_')?'<div>Chuyên môn tư vấn nhận diện theo tên gói trong các trang đã tải.</div>':''}${lost?`<div>${lost} gói của lượt này không còn trong kho (đã xóa hoặc vượt giới hạn lưu).</div>`:''}${!hasKeys?'<div>Bản lưu cũ không có liên kết kết quả. Cần chạy lại để xác định đúng phạm vi.</div>':''}</div>${historySelect()}`;
}
function historySelect(){
  const runs=STATE.runs.filter(x=>x.mode==='form');
  if(runs.length<2&&!runId)return '';
  return `<label class="history-label"><span>Lịch sử tra cứu</span><select id="run-history" aria-label="Chọn lượt tìm trong lịch sử"><option value="" disabled ${!runs.some(r=>r.id===runId)?'selected':''}>Chọn lượt tìm</option>${runs.slice(0,30).map(r=>`<option value="${esc(r.id)}" ${r.id===runId?'selected':''}>${esc(formatDate(r.startedAt))} · ${esc([normalizeCategory(r.criteria?.category)?categoryLabel(r.criteria.category):'',r.criteria?.keyword||r.criteria?.province||r.criteria?.investor].filter(Boolean).join(' · ')||'Theo tiêu chí')} · ${esc(RUN_LABEL[r.status]||r.status)}</option>`).join('')}</select></label>`;
}
function packCategory(t){
  return matchesTenderCategory(t,'TV_SUPERVISION')?'TV_SUPERVISION':tenderFieldOf(t);
}
/* GÓI BỊ LOẠI VÌ TỪ KHOÁ (4.26.0): nói rõ chữ nào đang làm mất gói và cho xem ngay, thay vì chỉ một con số "ngoài tiêu chí". */
function renderDrops(all,stale){
  const groups=stale?[]:wordDrops(all),total=groups.reduce((n,g)=>n+g.count,0),shown=$('criteria-state').value==='OUT_OF_RANGE';
  show('drop-strip',total>0);
  if(!total)return;
  $('drop-strip').innerHTML=`${icon('filter',18)}<div class="grow"><b>Từ khóa đang loại ${total} gói e-GP trả về.</b> ${groups.slice(0,4).map(g=>`${esc(g.reason)}: ${g.count}`).join(' · ')}${groups.length>4?` · và ${groups.length-4} lý do khác`:''}</div><button class="btn light" type="button" data-drops="${shown?'MATCH':'OUT_OF_RANGE'}">${shown?'Quay lại gói khớp':'Xem các gói bị loại'}</button>`;
}
/* HỒ SƠ MỜI THẦU ĐÒI GÌ (4.31.0): khung Chương III trên thẻ gói đang nhận hồ sơ, thanh đọc nhiều gói ở trên danh sách. */
let needRows=[];
const needOf=t=>({no:t.notifyNo||'',version:t.version||'',url:safeSource(t.detailUrl),price:Number(t.price)||0,title:t.bidName,project:Boolean(t.projectName&&t.projectName!==t.bidName),open:statusOf(t)==='OPEN'});
const NEEDS=needsPanel({send,slim:true,bar:$('needs-bar'),list:()=>needRows,repaint:()=>render(),tell:(text,tone)=>notify(text,tone==='warn'),store:{get:k=>readLocal(k,null),set:writeLocal}});
/** Chữ người dùng gõ ở ô từ khoá của lượt đang xem, để tô đậm trong tên gói. */
function markedWords(){const c=chosenRun()?.criteria||{};return [...keywordMarks(c.keyword),...(c.mustKeywords?[intended(c.mustKeywords)]:[])];}
function card(t){
  const words=markedWords();
  const st=statusOf(t), dl=deadlineInfo(t), fresh=freshness(t), score=Math.max(0,Math.min(100,Number(t.score)||0));
  const url=safeSource(t.detailUrl), miss=missingFields(t), confidence=dataConfidence(t), action=actionFor(t);
  const reason=t.reasons?.[0]||'Xem cấu hình chấm điểm';
  const cat=packCategory(t);
  const list=checklistItemsFor(cat);
  const checklist=checklistDrafts.get(t.key)||(STATE.checklists||{})[t.key]||{};
  const progress=checklistProgress(checklist,cat);
  const match=bestContractMatch(t,STATE.pastContracts||[]);
  const matchLabel=MATCH_LABEL[match.status]||MATCH_LABEL.thieu;
  const due=checklistDueItems(t,checklist,cat);
  const approve=approvalLabel(t);
  const mx=match.contract?matrixSummary(contractMatrix(match.contract,{workType:match.tenderType})):null;
  const pct=marketBidPercentiles(STATE.participations||[],STATE.tenders||[],{investor:t.investorName||'',field:tenderFieldOf(t)});
  const priceHint=pct.n>=3&&t.investorName&&tenderFieldOf(t)?`Giá dự thầu đã ghi nhận cùng CĐT/lĩnh vực: P25 ${formatMoney(pct.p25)} · P75 ${formatMoney(pct.p75)} (${pct.n} mẫu, chưa hiệu chỉnh quy mô)`:'';
  const gua=guaranteeReminder(t);
  const isOpen=opened.has(t.key);
  const allChips=`${transparencyChip(transparencyIndex(t))}<span class="reason-chip ${t.filterState==='MATCH'?'':'warn'}" title="${esc(t.filterReason)}">${esc(GATE_LABEL[t.filterState]||'Chưa kiểm tra tiêu chí')}</span><span class="reason-chip">${esc(action.label)}</span><span class="reason-chip">${esc(lifecycleLabel(t))}</span><span class="reason-chip ${match.status!=='dat'?'warn':''}">${esc(matchLabel)}</span>${mx?`<span class="reason-chip">${esc(mx.text)}</span>`:''}${due.length?`<span class="reason-chip warn">Đến hạn tick: ${esc(due[0].label)}</span>`:''}${approve?`<span class="reason-chip">${esc(approve)}</span>`:''}${priceHint?`<span class="reason-chip">${esc(priceHint)}</span>`:''}${gua[0]?`<span class="reason-chip warn">${esc(gua[0].text)}</span>`:''}<span class="reason-chip ${miss.length?'warn':''}">${miss.length?`${miss.length} mục cần kiểm tra`:'Đủ trường chính'}</span>${t.watchlisted?'<span class="reason-chip">Đang theo dõi</span>':''}${t.watchedInvestorId?'<span class="reason-chip">CĐT đang theo dõi</span>':''}`;
  /* 4.24.0: thẻ thu gọn xếp nhãn và nút trên MỘT hàng — máy tính bảng hiện một nhãn (ưu tiên nhãn cảnh báo) và ô +N; điện thoại hai nhãn.
     4.24.1: máy tính ở mật độ "Gọn" (mặc định) cũng thu gọn thẻ — một nhãn và ô +N (hai nhãn khi cửa sổ từ 1600 px:
     ở 1366 px hàng nút chiếm ~530 px, còn ~400 px cho nhãn, hai nhãn thì cả hai bị cắt chữ). Việc ẩn/hiện do theme.css
     làm theo <html data-density>, nên bấm nút Gọn/Thoáng ở góc trên là đổi ngay, không phải vẽ lại. "Thoáng" hiện đủ. */
  const chips=capChipHtml(allChips,TOUCH?(innerWidth<=540?2:1):(innerWidth>=1600?2:1));
  return `<article class="ws-result ${st==='CLOSED'?'closed':''} ${selected.has(t.key)?'selected':''} ${isOpen?'open':''}" data-key="${esc(t.key)}">
    <div class="ws-result-top">${badgeFor(t.key)}<span class="status-tag ${st==='CLOSED'?'closed':st!=='OPEN'?'warn':''}"><i></i>${esc(BID_STATUS_LABEL[st])}</span><span class="code">${esc(t.displayCode||t.notifyNo||t.bidNo||'')}</span><span class="ws-due ${dl.level}">${icon('clock',14)}<span class="${dl.level} deadline-left" title="${esc(formatDate(t.closeDate))} · Giờ Việt Nam">${esc(dl.label)}</span>${t.closeDate?`<span class="deadline-exact"><i>đóng </i>${esc(formatDate(t.closeDate))}</span>`:''}</span><label class="select-check"><input type="checkbox" data-select="${esc(t.key)}" aria-label="Chọn so sánh ${esc(t.bidName)}" ${selected.has(t.key)?'checked':''}>So sánh</label></div>
    ${t.filterState==='OUT_OF_RANGE'?`<div class="drop-why">${esc(t.filterReason)}</div>`:''}<div class="ws-result-body"><div><h3>${url?`<a href="${esc(url)}" target="_blank" rel="noopener"><span>${markHtml(t.bidName,words)}</span></a>`:markHtml(t.bidName,words)}</h3>${t.projectName&&t.projectName!==t.bidName?`<p class="ws-project">Dự án: ${markHtml(t.projectName,words)}</p>`:''}<div class="ws-result-meta"><div class="ws-price">${icon('wallet',14)}<strong>${esc(formatMoney(t.price))}</strong></div><div>${icon('building',14)}<span>${esc(t.investorName||t.procuringEntityName||'Chưa rõ chủ đầu tư')}</span></div><div>${icon('pin',14)}<span>${esc(t.location||'Chưa rõ địa điểm')}</span></div></div></div><div class="ws-score ${score>=80?'cao':score>=65?'':score>=45?'kha':'thap'}" title="Điểm phù hợp theo cấu hình; không phải xác suất trúng thầu"><div class="score-number" style="--d:${score}">${score}</div><small>điểm phù hợp</small><div class="score-bar"><i style="width:${score}%"></i></div></div></div>
    ${NEEDS.block(needOf(t))}<div class="ws-result-bottom"><div class="reason-chips">${NEEDS.chip(needOf(t))}${chips}</div><div class="result-links"><button type="button" data-watch="${esc(t.key)}" class="${t.watchlisted?'on':''}" aria-pressed="${Boolean(t.watchlisted)}">${icon('bookmark',14)}${t.watchlisted?'Đã lưu':'Theo dõi'}</button>${t.notifyNo&&url&&PLATFORM!=='safari'?`<button type="button" data-download="${esc(t.key)}">${icon('download',14)}E-HSMT</button>`:''}${url?`<a href="${esc(url)}" target="_blank" rel="noopener">Xem e-GP ${icon('external',14)}</a>`:''}<a href="brief.html?key=${encodeURIComponent(t.key)}" data-brief aria-label="Hồ sơ quyết định"><span class="lbl-long">Hồ sơ quyết định</span><span class="lbl-short" aria-hidden="true">Quyết định</span></a><button type="button" data-outline="${esc(t.key)}">Khung BPTC</button><button type="button" class="card-more" data-more="${esc(t.key)}" aria-expanded="${isOpen}">${isOpen?'Thu gọn':'Chi tiết'}</button></div></div>
    <details class="explain"><summary data-check-summary="${esc(t.key)}">Hồ sơ dự thầu ${progress.done}/${progress.total}${progress.owner?` · ${esc(progress.owner)}`:''}${checklistSaving.has(t.key)?' · đang lưu…':''}</summary><div>${list.map(item=>`<label><input type="checkbox" data-check="${esc(t.key)}" data-item="${esc(item.id)}" data-cat="${esc(cat)}" ${progress.items[item.id]?'checked':''} ${STATE.settings?.readOnlyMode?'disabled':''}> ${esc(item.label)}</label>`).join('<br>')}</div></details>
    <details class="explain"><summary>Vì sao có điểm này? · ${esc(reason)}</summary><ul>${(t.reasons||[]).map(r=>`<li>${esc(r)}</li>`).join('')}<li>Mức đầy đủ trường: ${confidence.value}/100. Đây không phải độ chính xác được bảo đảm.</li>${miss.map(r=>`<li>${esc(r)}</li>`).join('')}</ul><p>Hạn đã ghi nhận: ${esc(formatDate(t.closeDate))} · Giờ Việt Nam. ${esc(action.note)}</p></details><div class="fresh-stamp ${fresh.stale?'stale':''}">${esc(fresh.label)}${fresh.stale?' · Nên kiểm tra lại dữ liệu trên e-GP':''}</div>
    <p><a class="btn light" href="checklist.html?key=${encodeURIComponent(t.key)}">Mở checklist riêng của gói này</a></p>
  </article>`;
}
function render(){
  const run=chosenRun(), running=STATE.activeRun?.id===runId;
  let view=createResultView(STATE.tenders||[],run,viewFilters(),{index:resultIndex});
  // Lượt mới chưa nhận trang nào: hiện kết quả lượt trước, ghi rõ là cũ.
  const showingOld=running&&!view.all.length&&Boolean(baseline.state&&baseline.runId===runId);
  if(showingOld)view=createResultView(baseline.state.tenders||[],baseline.state.selectedRun,viewFilters());
  const showingStore=!showingOld&&running&&!view.all.length&&instant.forRun===runId&&instant.keys.length>0&&Boolean(run?.criteria);
  if(showingStore)view=createResultView(instant.tenders,{criteria:run.criteria,foundKeys:instant.keys},viewFilters());
  const stale=showingOld||showingStore;
  if(!showingOld&&baseline.onlyDiff&&baseline.diff?.badges)view={...view,rows:view.rows.filter(t=>baseline.diff.badges.has(t.key))};
  const all=view.all;
  renderBaselineStrip(showingOld,showingStore?view:null);
  $('list').classList.toggle('from-store',stale);
  show('progress',running||starting);$('go').disabled=starting||Boolean(STATE.activeRun);
  if(running)$('progress-text').textContent=STATE.activeRun.message||'Đang tìm trên e-GP…';
  $('stop').disabled=!running;
  if(STATE.activeRun&&!running&&!starting){alertMessage('Một lượt quét khác đang chạy. Có thể xem kết quả đã lưu; chờ lượt hiện tại hoàn tất trước khi tìm mới.');}
  else if($('alert').textContent.startsWith('Một lượt quét khác'))alertMessage('');
  // Danh sách tạm (lượt trước / kho) không thuộc lượt đang chạy: không dùng nó để mô tả
  // phạm vi hay chất lượng dữ liệu của lượt này.
  renderScope(run,stale?[]:all);
  const quality=summarizeTenderFields(all);
  const untyped=quality.missingOfficial+quality.invalidOfficial;
  $('run-field-quality').classList.toggle('hidden',stale||!untyped);
  $('run-field-quality').textContent=`${untyped}/${quality.total} gói e-GP ${quality.invalidOfficial?'không ghi hoặc ghi lĩnh vực lạ':'không ghi lĩnh vực'}. Phần mềm để là chưa phân loại, không đoán theo tên gói.`;
  const valid=new Set(all.map(t=>t.key));selected=new Set([...selected].filter(k=>valid.has(k)));
  show('summary',Boolean(run));show('results-section',all.length>0);show('empty-state',!all.length);
  const summary=view.summary;
  $('m-total').textContent=summary.total.toLocaleString('vi-VN');$('m-total-sub').textContent=[`${summary.match} khớp`,summary.insufficient&&`${summary.insufficient} thiếu dữ liệu`,summary.outOfRange&&`${summary.outOfRange} ngoài tiêu chí`].filter(Boolean).join(' · ');
  $('m-match').textContent=summary.matched;
  $('m-open').textContent=summary.open;
  $('m-val').textContent=summary.totalValue===null?'Chưa rõ':moneyTile(summary.totalValue)||formatMoney(summary.totalValue);$('m-val').title=summary.totalValue===null?'':formatMoney(summary.totalValue);
  $('m-val-sub').textContent=summary.priced===summary.total?`Cộng giá của cả ${summary.total} gói`:`Cộng ${summary.priced}/${summary.total} gói có giá, không đoán giá thiếu`;
  // Danh sách tạm (lượt trước, kho trên máy) đang nhường chỗ cho lượt mới: khoan mời đọc hồ sơ.
  needRows=stale?[]:view.rows.map(needOf);filtered=stale?view.rows:view.rows.filter((t,i)=>NEEDS.keeps(needRows[i]));
  markMore();
  renderDrops(all,stale);
  $('result-count').textContent=filtered.length;
  const pages=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));page=Math.min(page,pages);
  const offset=(page-1)*PAGE_SIZE, rows=filtered.slice(offset,offset+PAGE_SIZE);
  $('list-count').textContent=`${filtered.length?`${offset+1}–${offset+rows.length}`:'0'} / ${filtered.length} gói sau lọc · ${all.length} gói ${showingStore?'trong kho trên máy':showingOld?'trong lượt trước cùng tiêu chí':'trong lượt tìm'}`;
  NEEDS.around($('list'),()=>{$('list').innerHTML=rows.map(card).join('')||'<div class="empty-state"><h3>Chưa có gói khớp bộ lọc</h3><p>Thử xóa từ khóa, giảm ngưỡng điểm hoặc chọn mọi trạng thái.</p></div>';});
  if(running)$('needs-bar').hidden=true;else NEEDS.sync();
  show('pagination',pages>1);$('page-label').textContent=`Trang ${page} / ${pages}`;$('prev-page').disabled=page<=1;$('next-page').disabled=page>=pages;
  // Danh sách tạm (lượt trước / kho trên máy) không được xuất: Excel và lịch chỉ lấy dữ liệu của lượt đang xem.
  $('csv').disabled=stale||!filtered.length;$('calendar').disabled=stale||!filtered.some(t=>statusOf(t)==='OPEN');
  $('csv').title=`Xuất ${filtered.length} gói sau lọc, bao gồm mọi trang`;
  $('calendar').title='Xuất lịch cho các gói còn hạn trong kết quả sau lọc';
  if(!all.length){
    const title=running?'Đang tìm trên e-GP…':run?(['ERROR','TIMEOUT'].includes(run.status)?'Chưa nhận được kết quả':run.status==='CANCELLED'?'Lượt tìm đã dừng':'Chưa có gói trong lượt tìm này'):'Chưa có lượt tìm nào';
    $('empty-state').innerHTML=`<img src="icons/radar-scene.svg" alt=""><h3>${esc(title)}</h3><p>${running?'Kết quả sẽ xuất hiện khi e-GP gửi dữ liệu về.':run?'Kiểm tra phạm vi phía trên hoặc nới rộng tiêu chí và tìm lại. Nhớ thiếu, nhớ sai chữ, hoặc gói đã mở thầu rồi thì <a href="discover.html" data-to-words>tìm theo từ gợi ý</a>.':'Nhập từ khoá, tỉnh hoặc chủ đầu tư rồi bấm Tìm gói thầu.<span class="key-hint"><br>Nhấn <kbd>/</kbd> để bắt đầu nhập · <kbd>Ctrl Enter</kbd> để tìm.</span>'}</p>`;
  }
  renderSelection();
}
function renderSelection(){show('compare-tray',selected.size>0);$('selected-count').textContent=selected.size;$('compare').disabled=selected.size<2;}
function compare(){
  const rows=selectedRows();if(rows.length<2)return;
  const fields=[['Giá gói thầu',t=>formatMoney(t.price)],['Trạng thái',t=>BID_STATUS_LABEL[statusOf(t)]],['Hạn đóng thầu · VN',t=>formatDate(t.closeDate)],['Thời gian còn lại',t=>deadlineInfo(t).label],['Địa điểm',t=>t.location],['Chủ đầu tư',t=>t.investorName||t.procuringEntityName],['Điểm phù hợp',t=>`${Number(t.score)||0}/100`],['Việc nên làm',t=>actionFor(t).label],['Cần xác minh',t=>missingFields(t).join(' · ')||'Đủ trường chính'],['Đã ghi nhận',t=>freshness(t).label]];
  $('compare-content').innerHTML=`<table class="comparison"><thead><tr><th scope="col">Tiêu chí</th>${rows.map(t=>`<th scope="col">${esc(t.bidName)}<br><span class="small muted">${esc(t.displayCode||t.notifyNo)}</span></th>`).join('')}</tr></thead><tbody>${fields.map(([label,fn])=>`<tr><th scope="row">${esc(label)}</th>${rows.map(t=>`<td>${esc(fn(t)||'Chưa xác định')}</td>`).join('')}</tr>`).join('')}<tr><th scope="row">Nguồn chính thức</th>${rows.map(t=>`<td>${safeSource(t.detailUrl)?`<a class="btn light" href="${esc(safeSource(t.detailUrl))}" target="_blank" rel="noopener">Mở e-GP ${icon('external',14)}</a>`:'Thiếu liên kết nguồn'}</td>`).join('')}</tr></tbody></table>`;
  $('compare-dialog').showModal();
}

$('search-form').addEventListener('submit',e=>{e.preventDefault();start();});
$('create-hunt').addEventListener('click',()=>{const input=validatedFormCriteria();if(!input)return;const valid=validateCriteria(input);if(!valid.ok){alertMessage(valid.message);$(valid.field).focus();return;}location.href=`hunts.html?criteria=${encodeURIComponent(JSON.stringify({...valid.criteria,wardIdentities:input.wardIdentities}))}`;});
$('province').addEventListener('change',()=>{wardPicker.clear();loadWards();});
CRITERIA_FIELDS.forEach(k=>$(k).addEventListener('change',()=>writeLocal(LAST,criteria())));
$('reset').addEventListener('click',()=>{fillCriteria({});alertMessage('');$('keyword').focus();});
$('useSettings').addEventListener('click',()=>{const s=STATE.settings||{};fillCriteria({...criteria(),province:s.provinces?.[0]||'',ward:'',minPrice:s.minPrice||'',maxPrice:s.maxPrice||''});notify('Đã lấy tỉnh và khoảng giá từ cấu hình.');});
document.querySelectorAll('.quick button').forEach(b=>b.addEventListener('click',()=>{$('minPrice').value=b.dataset.min||'';$('maxPrice').value=b.dataset.max||'';writeLocal(LAST,criteria());}));
$('save-search').addEventListener('click',()=>{const input=validatedFormCriteria();if(!input)return;const v=validateCriteria(input);if(!v.ok){alertMessage(v.message);$(v.field).focus();return;}pendingCriteria={...v.criteria,wardIdentities:input.wardIdentities};$('saved-name').value=[v.criteria.category?categoryLabel(v.criteria.category):'',v.criteria.keyword,v.criteria.province].filter(Boolean).join(' · ').slice(0,70);$('save-dialog').showModal();$('saved-name').focus();});
$('save-form').addEventListener('submit',async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;const r=await send('SAVE_NAMED_SEARCH',{name:$('saved-name').value,criteria:pendingCriteria});b.disabled=false;if(!r.ok){notify(r.message,true);return;}STATE.savedSearches=r.savedSearches;renderPresets();$('save-dialog').close();notify('Đã lưu bộ tìm kiếm trên máy.');});
$('saved-searches').addEventListener('click',async e=>{const p=e.target.closest('[data-preset]'),d=e.target.closest('[data-delete-preset]');if(p){const item=STATE.savedSearches.find(x=>x.id===p.dataset.preset);if(item){fillCriteria(item.criteria);notify(`Đã điền “${item.name}”. Bấm Tìm gói thầu để chạy.`);}}if(d){const item=STATE.savedSearches.find(x=>x.id===d.dataset.deletePreset);if(!item||!confirm(`Xóa bộ tìm kiếm “${item.name}”?`))return;const r=await send('DELETE_NAMED_SEARCH',{id:item.id});if(r.ok){STATE.savedSearches=r.savedSearches;renderPresets();}else notify(r.message,true);}});
$('run-scope').addEventListener('change',e=>{if(e.target.id==='run-history'){runId=e.target.value;writeLocal(RUN,runId);page=1;selected.clear();alertMessage('');resultIndex=createSearchIndex([]);refresh();}});
$('stop').addEventListener('click',async()=>{$('stop').disabled=true;const r=await send('CANCEL_ACTIVE_RUN',{runId});if(!r.ok)notify(r.message,true);await refresh();});
for(const id of ['result-q','statusFilter','sortBy','minScoreFilter','only','only-watch','criteria-state','result-province','close-from','close-to'])$(id).addEventListener(id==='result-q'?'input':'change',()=>{page=1;render();});
/* TÌM BẰNG CÂU THƯỜNG (4.22.0) — lib/nl-query.js phân tích bằng luật; ở đây chỉ điền vào các ô sẵn có
   rồi cho người dùng thấy phần đã hiểu trước khi bấm tìm. Không tự gửi truy vấn lên e-GP. */
function applyNaturalQuery(){
  const box=$('nl-understood'),text=$('nl-input').value.trim();
  if(!text){show('nl-understood',false);return;}
  const provinces=[...document.querySelectorAll('#province-list option')].map(o=>o.value).filter(Boolean);
  const parsed=parseNaturalQuery(text,{provinces});
  if(parsed.empty){
    box.innerHTML='<span class="nl-none">Chưa hiểu câu này. Thử ghi rõ loại việc, tỉnh, giá — ví dụ: “nạo vét kênh dưới 5 tỷ ở Lâm Đồng”.</span>';
    show('nl-understood',true);return;
  }
  const c=parsed.criteria;
  // Câu mới thay toàn bộ tiêu chí cũ: ô nào câu không nhắc tới thì để trống, tránh lẫn với lượt tìm trước.
  fillCriteria({keyword:c.keyword||'',investor:c.investor||'',province:c.province||'',category:c.category||'',ward:'',mustKeywords:'',excludeKeywords:'',
    minPrice:c.minPrice?moneyShort(c.minPrice):'',maxPrice:c.maxPrice?moneyShort(c.maxPrice):''});
  $('close-from').value=parsed.view.closeFrom||'';$('close-to').value=parsed.view.closeTo||'';
  page=1;render();
  box.innerHTML=`<span class="nl-label">Đã hiểu:</span>${parsed.understood.map(u=>`<span class="nl-chip ${u.kind==='ignored'?'ignored':''}">${esc(u.text)}</span>`).join('')}`
    +`<button id="nl-run" class="btn sm" type="button">Tìm với các tiêu chí này</button>`
    +`<span class="nl-note">Các ô bên dưới đã được điền lại — sửa tay được trước khi tìm.${parsed.view.closeFrom||parsed.view.closeTo?' Hạn đóng thầu lọc trên kết quả đã tải.':''}</span>`;
  show('nl-understood',true);
  $('nl-run').addEventListener('click',()=>$('go').click());
}
$('nl-go').addEventListener('click',applyNaturalQuery);
$('nl-input').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();applyNaturalQuery();}});
$('drop-strip').addEventListener('click',e=>{const to=e.target.closest('[data-drops]')?.dataset.drops;if(!to)return;$('criteria-state').value=to;page=1;render();$('results-title').scrollIntoView({block:'start',behavior:'instant'});});
$('clear-view').addEventListener('click',()=>{NEEDS.clearFilter();$('result-q').value='';$('statusFilter').value='';$('minScoreFilter').value='0';$('sortBy').value='decision';$('only').checked=false;$('only-watch').checked=false;$('criteria-state').value='MATCH';$('result-province').value='';$('close-from').value='';$('close-to').value='';page=1;render();});
$('prev-page').addEventListener('click',()=>{page--;render();$('results-title').scrollIntoView({block:'start',behavior:'instant'});});
$('next-page').addEventListener('click',()=>{page++;render();$('results-title').scrollIntoView({block:'start',behavior:'instant'});});
$('list').addEventListener('change',e=>{if(!e.target.matches('[data-select]'))return;const key=e.target.dataset.select;if(e.target.checked){if(selected.size>=4){e.target.checked=false;notify('So sánh tối đa 4 gói. Bỏ chọn một gói để thêm gói khác.',true);return;}selected.add(key);}else selected.delete(key);e.target.closest('article').classList.toggle('selected',selected.has(key));renderSelection();});
$('list').addEventListener('click',async e=>{
  // Nút "Chi tiết"; trên máy tính bấm ô "+N" cũng mở thẻ (trên máy cảm ứng ô đó nhỏ hơn 44 px nên không làm chỗ chạm).
  const more=e.target.closest('[data-more]')||(!TOUCH&&e.target.closest('.reason-more'));
  if(more){const art=more.closest('.ws-result'),key=art?.dataset.key;if(!key)return;const on=!opened.has(key);if(on)opened.add(key);else opened.delete(key);art.classList.toggle('open',on);const bt=art.querySelector('[data-more]');if(bt){bt.setAttribute('aria-expanded',String(on));bt.textContent=on?'Thu gọn':'Chi tiết';}return;}
  const watch=e.target.closest('[data-watch]'),download=e.target.closest('[data-download]'),outline=e.target.closest('[data-outline]');
  if(outline){location.href=`outline.html?key=${encodeURIComponent(outline.dataset.outline)}`;return;}
  if(watch){const t=resultIndex.byKey.get(watch.dataset.watch);if(!t)return;watch.disabled=true;const r=await send('SET_WATCH',{key:t.key,value:!t.watchlisted});if(r.ok){await refresh();}else{watch.disabled=false;notify(r.message,true);}}
  if(download){const t=resultIndex.byKey.get(download.dataset.download);if(!t)return;download.disabled=true;download.textContent='Đang lấy tệp…';const r=await send('FETCH_AND_DOWNLOAD',{notifyNo:t.notifyNo,detailUrl:safeSource(t.detailUrl)});notify(r.ok?`Đã gửi tải ${r.downloaded||0} tệp.`:r.message,!r.ok);render();}
});
function reflectChecklist(key,cat){
  const progress=checklistProgress(checklistDrafts.get(key)||(STATE.checklists||{})[key]||{},cat);
  document.querySelectorAll('[data-check-summary]').forEach(el=>{if(el.dataset.checkSummary===key)el.textContent=`Hồ sơ dự thầu ${progress.done}/${progress.total}${progress.owner?` · ${progress.owner}`:''}${checklistSaving.has(key)?' · đang lưu…':''}`;});
  document.querySelectorAll('[data-check]').forEach(el=>{if(el.dataset.check===key)el.checked=Boolean(progress.items[el.dataset.item]);});
}
async function flushChecklist(key,cat){
  if(checklistSaving.has(key))return;
  checklistSaving.add(key);
  reflectChecklist(key,cat);
  try{
    while(checklistDrafts.has(key)){
      const draft=checklistDrafts.get(key);
      const r=await send('SAVE_CHECKLIST',{key,...draft});
      if(r.ok){STATE.checklists=STATE.checklists||{};STATE.checklists[key]=r.checklist;}
      else notify(r.message||'Chưa lưu được checklist; đã khôi phục trạng thái đã lưu.',true);
      if(checklistDrafts.get(key)===draft)checklistDrafts.delete(key);
    }
  }finally{checklistSaving.delete(key);reflectChecklist(key,cat);}
}
$('list').addEventListener('change',e=>{
  const box=e.target.closest('[data-check]');
  if(!box)return;
  const key=box.dataset.check;
  const cat=box.dataset.cat||'';
  const current=checklistProgress(checklistDrafts.get(key)||(STATE.checklists||{})[key]||{},cat).items;
  current[box.dataset.item]=box.checked;
  checklistDrafts.set(key,{items:current,category:cat,owner:STATE.settings?.operatorName||''});
  reflectChecklist(key,cat);
  flushChecklist(key,cat);
});
$('compare').addEventListener('click',compare);$('clear-selection').addEventListener('click',()=>{selected.clear();render();});
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>$(b.dataset.close).close()));
$('csv').addEventListener('click',async()=>{const count=filtered.length,keys=filtered.map(t=>t.key);if(!count)return;$('csv').disabled=true;const r=await send('EXPORT_CSV',{saveAs:true,keys,runId,view:viewFilters(),revision:STATE.revision});notify(r.ok?`Đã tạo Excel cho ${count} gói sau lọc trên mọi trang.`:r.message,!r.ok);if(!r.ok)await refresh();render();});
$('calendar').addEventListener('click',async()=>{
  const result=buildDeadlineCalendar(filtered);if(!result.count){notify('Không có gói còn hạn để tạo lịch.',true);return;}
  const url=URL.createObjectURL(new Blob([result.text],{type:'text/calendar;charset=utf-8'}));
  try{await chrome.downloads.download({url,filename:`GiaoSuCuiBap/Lich-dong-thau-${new Date().toISOString().slice(0,10)}.ics`,saveAs:true});notify(`Đã tạo ${result.count} mốc lịch. Nhập file vào ứng dụng lịch; lịch không tự cập nhật khi gia hạn.`);}catch(e){notify(`Chưa lưu được lịch: ${e.message}`,true);}finally{setTimeout(()=>URL.revokeObjectURL(url),60000);}
});
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return;
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();start();}
  else if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){e.preventDefault();$(currentRows().length?'result-q':'keyword').focus();}
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
const clockTick=setInterval(()=>{if(!document.hidden&&currentRows().length)render();},60000);
window.addEventListener('pagehide',()=>{clearTimeout(timer);clearInterval(clockTick);});
fillCriteria(readLocal(LAST,{}));runId=readLocal(RUN,'');refresh();loadProvinces();
/* Mở từ Tìm nhanh (Ctrl K) với một mã: chỉ giữ đúng mã đó làm tiêu chí (tiêu
   chí cũ như tỉnh/giá có thể loại mất gói đang tra) rồi tìm ngay nếu run=1. */
{
  const params=new URLSearchParams(location.search),code=String(params.get('q')||'').trim().slice(0,40);
  if(/^(?:IB|PL)\d{8,12}(?:-\d{1,2})?$/i.test(code)){
    fillCriteria({keyword:code.toUpperCase()});
    history.replaceState(null,'',location.pathname);
    if(params.get('run')==='1')queueMicrotask(()=>start());
  }
}

/* 4.28.0 — Sang trang "Tìm theo từ gợi ý", mang theo từ khoá, tỉnh và loại gói đang điền. Đã có từ khoá thì sang đó chạy luôn; đang chọn
   nhiều tỉnh thì chỉ điền tỉnh đầu và chờ người dùng bấm, vì trang đó tìm mỗi lần một tỉnh hoặc cả nước. */
document.addEventListener('click',e=>{
  if(!e.target.closest?.('[data-to-words]'))return;
  const words=$('keyword').value.trim(),provinces=$('province').value.split(',').map(name=>name.trim()).filter(Boolean);
  writeLocal('gscb_discover_handoff',{criteria:{words,province:provinces[0]||'',category:$('category').value},run:Boolean(words)&&provinces.length<2,mode:'goi',at:Date.now()});
});

/* 4.24.0 — Mở từ trang chủ "Hôm nay" (ô tìm nhanh hoặc một bộ tìm kiếm đã lưu): tiêu chí được trao qua
   localStorage, dùng một lần, hết hạn sau 2 phút. Tiêu chí qua validateCriteria như khi gõ tay. */
{
  const HANDOFF='gscb_search_handoff',got=readLocal(HANDOFF,null);
  if(got){
    try{localStorage.removeItem(HANDOFF);}catch{}
    if(typeof got==='object'&&Date.now()-Number(got.at||0)<120000){
      const checked=validateCriteria(got.criteria||{});
      if(checked.ok){fillCriteria(checked.criteria);if(got.run)queueMicrotask(()=>start());}
    }
  }
}

document.addEventListener('change',e=>{if(e.target?.id==='only-diff'){baseline.onlyDiff=e.target.checked;page=1;render();}});
