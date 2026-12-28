import { initInvestorInput, readInvestorInput } from './investor-input.js';
import { attachKeywordNote } from './lib/exclude-note.js';
import { formatDate } from './lib/core.js';
import { formatOpeningMoney as formatMoney } from './lib/bbmt.js';
import { formatDiscount, priceFacts } from './lib/kqlcnt.js';
import { FIELD_OPTIONS, findBidder, bbmtReadStateOf, summarizeBidOpenings, openingFinancialPricePending } from './lib/bbmt.js';
import { safeSource, billionInput, billionText, validateCriteria } from './lib/workspace.js';
import { moneyTile } from './lib/nl-query.js';
import { openingTimeNotes } from './lib/bbmt-labels.js';
import { coverageText } from './lib/match-gate.js';
import { hardFilterReason } from './lib/hard-filter.js';
import { pageSize } from './lib/device.js';
import { pagedList } from './lib/paged-list.js';

const $ = id => document.getElementById(id);
initInvestorInput($('investor'));
const noteKeyword=attachKeywordNote($('keyword'));
const send = (type, payload = {}) => chrome.runtime.sendMessage({ type, payload });
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const show = (el, on) => el.classList.toggle('hidden', !on);
let SCAN=null, POLL=null, loading=false, refreshAgain=false, starting=false, stateRevision=null, formRestored=false;
const running = () => ['LISTING','SCANNING','RUNNING'].includes(SCAN?.status);
/* Lượt đã lưu có thể mang số gói tối đa không nằm trong danh sách chọn (bản cũ,
   bộ săn, hay lượt đọc lại). Trước đây ô chọn khi đó hiện TRỐNG, và lượt quét
   sau âm thầm dùng 150 — khác điều người dùng thấy. Nay thêm đúng giá trị đó. */
function setMaxPackages(value){
  const n=Math.max(1,Math.min(Number(value)||150,600)),v=String(n),sel=$('maxPackages');
  if(![...sel.options].some(o=>o.value===v))sel.add(new Option(`${n} gói`,v));
  sel.value=v;
}
function alertBox(text, error=false) {
  $('alert').textContent=text; $('alert').className='notice'+(error?' error':''); show($('alert'),Boolean(text));
}
$('field').innerHTML=FIELD_OPTIONS.map(o=>`<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('');
function syncDateRange(){
  const custom=$('days').value==='custom';show($('dateRange'),custom);
  if(custom&&!$('fromDate').value&&!$('toDate').value){
    const iso=d=>new Date(d.getTime()+7*3600000).toISOString().slice(0,10);
    $('toDate').value=iso(new Date());$('fromDate').value=iso(new Date(Date.now()-30*86400000));
  }
}
$('days').addEventListener('change',syncDateRange);
async function start(){
  if(starting||running())return;
  if(!readInvestorInput($('investor')))return;
  // Ô giá ghi "tỷ đồng" như các trang khác: gõ 3 là 3 tỷ, gõ "500 triệu" cũng nhận.
  const price=validateCriteria({keyword:'giá',minPrice:billionInput($('minPrice').value),maxPrice:billionInput($('maxPrice').value)});
  if(!price.ok){alertBox(price.message,true);$(price.field==='maxPrice'?'maxPrice':'minPrice').focus();return;}
  const custom=$('days').value==='custom';
  if(custom&&$('fromDate').value&&$('toDate').value&&$('fromDate').value>$('toDate').value)return alertBox('Ngày kết thúc phải từ ngày bắt đầu trở đi.',true);
  const payload={query:$('q').value.trim(),taxCode:$('q').value.trim(),days:custom?0:Number($('days').value),
    fromDate:custom?$('fromDate').value:'',toDate:custom?$('toDate').value:'',field:$('field').value,
    province:$('province').value.trim(),investor:$('investor').value.trim(),keyword:$('keyword').value.trim(),
    minPrice:Number(price.criteria.minPrice)||0,maxPrice:Number(price.criteria.maxPrice)||0,
    maxPackages:Number($('maxPackages').value),focusTab:false};
  if(payload.maxPrice&&payload.minPrice>payload.maxPrice)return alertBox('Giá đến phải lớn hơn hoặc bằng giá từ.',true);
  starting=true;$('go').disabled=true;alertBox('Đang lấy danh sách gói và chuẩn bị đọc biên bản…');
  try {const r=await send('BID_OPEN_SCAN',payload);if(!r?.ok)alertBox(r?.message||'Không bắt đầu được lượt quét.',true);else alertBox('');}
  catch(e){alertBox(e.message,true);}finally{starting=false;await refresh();}
}
// Storage events publish each completed package. Polling is a fallback and is
// restarted when the page is reopened in the middle of an active scan.
async function refresh(){
  if(loading){refreshAgain=true;return;}loading=true;
  try{
    // Khối dữ liệu 600 gói nặng vài MB: hỏi kèm mã phiên bản, chưa đổi thì nền trả lời ngay "chưa đổi" và không vẽ lại gì.
    const r=await send('GET_BID_OPEN_STATE',{revision:stateRevision});if(!r?.ok||r.unchanged)return;
    SCAN=r.scan;stateRevision=r.revision??null;
    if(running()&&!POLL)POLL=setInterval(refresh,1500);
    if(!running()&&POLL){clearInterval(POLL);POLL=null;}
    $('go').disabled=starting||running();show($('progress'),running());
    if(!SCAN){show($('summary'),false);show($('list-title'),false);show($('csv'),false);packageList.set([],'');return;}
    if(!formRestored){
      formRestored=true;const c=SCAN.scope||{};
      for(const key of ['field','province','investor','keyword'])$(key).value=c[key]||'';
      for(const key of ['minPrice','maxPrice'])$(key).value=billionText(c[key]);
      noteKeyword();
      $('q').value=SCAN.contractorQuery||'';setMaxPackages(SCAN.maxPackages);
      $('days').value=c.fromDate||c.toDate?'custom':String(c.days||30);
      $('fromDate').value=c.fromDate||'';$('toDate').value=c.toDate||'';syncDateRange();
    }
    // 4.19.0: lượt do Kho lịch sử chạy ban đêm — ghi rõ để không hiểu nhầm là lượt anh bấm.
    $('progress-text').textContent=(SCAN.origin==='history'?`[Kho lịch sử · ${SCAN.historyLabel||''}] `:'')+(SCAN.message||'Đang đọc…');
    const pkgs=SCAN.packages||[];
    const attempted=pkgs.filter(p=>['OK','EMPTY','PARTIAL','TIMEOUT'].includes(bbmtReadStateOf(p))).length;
    $('barfill').style.width=`${pkgs.length?Math.max(2,attempted/pkgs.length*100):2}%`;
    $('stop').disabled=false;
    render();
  }catch(e){alertBox('Không cập nhật được tiến độ: '+e.message,true);}
  finally{loading=false;if(refreshAgain){refreshAgain=false;void refresh();}}
}
const notes={PENDING:'Đang chờ đến lượt đọc biên bản.',READING:'Đang lấy bảng nhà thầu từ e-GP…',
  EMPTY:'Biên bản đã trả bảng rỗng; chưa ghi nhận nhà thầu trong dữ liệu này.',
  TIMEOUT:'Chưa nhận được bảng nhà thầu trong thời gian chờ. Có thể đọc lại riêng gói này.',
  PARTIAL:'Số nhà thầu đọc được còn ít hơn số e-GP công bố. Bảng dưới đây chưa đầy đủ.'};
function bidderRow(b,me,basis){
  const financialPending=openingFinancialPricePending(b);
  const facts=b.multiLot||b.comparisonPending||financialPending?{}:priceFacts(basis,b.finalPrice);
  const amount=facts.savedAmount,rate=facts.discountRate;
  const comparison=amount==null?'Chưa đủ dữ liệu':`${amount<0?'Vượt':amount>0?'Giảm':'Bằng mốc'} ${esc(formatMoney(Math.abs(amount)))}`;
  const percentage=rate==null?'—':`${Math.abs(rate).toLocaleString('vi-VN',{minimumFractionDigits:2,maximumFractionDigits:2})}%`;
  return `<tr class="${me?'me':''}"><td class="num">${financialPending?'—':b.priceRank??'—'}</td>
    <td class="bidder-name"><strong>${esc(b.name)}</strong>${me?'<span class="tag">Theo dõi</span>':''}
    <div class="muted small">MST: ${esc(b.taxCode||'Chưa có')}</div>
    ${b.ventureName?`<div class="muted small">Liên danh: ${esc(b.ventureName)}</div>`:''}
    ${b.lotName||b.lotCode?`<div class="small">Phần/lô: ${esc(b.lotName||b.lotCode)}</div>`:''}</td>
    <td class="num">${esc(formatMoney(b.bidPrice))}</td>
    <td class="num muted">${b.discountPercent==null?'Chưa công bố':esc(formatDiscount(b.discountPercent))}</td>
    <td class="num final-price">${esc(formatMoney(b.finalPrice))}${financialPending?'<div class="small muted">e-GP có giá 0; chưa đối chiếu tài chính.</div>':b.finalPriceDerived?'<div class="small muted">Tính từ tỷ lệ giảm</div>':''}</td>
    <td class="num ${amount<0?'over-price':'saving'}">${comparison}<div>${percentage}</div>${b.multiLot?'<div class="small muted">Gói có nhiều phần/lô</div>':''}</td></tr>`;
}
function packageCard(p,me,insufficient=false){
  const bidders=p.bidders||[], state=bbmtReadStateOf(p), basis=p.priceBasis??p.bidPrice;
  const bidderCount=new Set(bidders.map(b=>b.taxCode||b.nameFold||b.name)).size;
  const basisLabel=(p.priceBasisLabel||'Giá gói thầu (e-GP)')+(p.comparisonPending?' · Chưa đủ căn cứ đối chiếu':'');
  const source=safeSource(p.detailUrl);
  const timeNotes=openingTimeNotes(p,state);
  return `<article class="pkg" data-key="${esc(p.key)}">
    <div class="pkg-heading"><div class="pkg-topline"><span class="tbmt">${esc(p.notifyNoStand)}</span><span class="tag tag-wait">${esc(p.stageLabel||'Đang xét thầu')}</span></div>
    <h3>${source?`<a class="link" href="${esc(source)}" target="_blank" rel="noopener">${esc(p.bidName)} ↗</a>`:esc(p.bidName)}</h3>
    <div class="small muted">${esc(p.investorName)}${p.location?` · ${esc(p.location)}`:''}</div>
    <div class="pkg-facts"><div><span>${esc(basisLabel)}</span><b>${esc(formatMoney(basis))}</b></div>
      <div><span>Mở thầu</span><b>${esc(formatDate(p.bidRealityOpenDate||p.publicDateKqmt))}</b></div>
      <div><span>Nhà thầu đã đọc / e-GP công bố</span><b>${bidderCount} / ${p.numBidderJoin??'—'}</b></div></div></div>
    ${insufficient?`<div class="empty-note">Chưa đủ dữ liệu đối chiếu: ${esc(hardFilterReason({reason:p.filterReason,state:p.filterState||'INSUFFICIENT'}))} Chưa tính vào các gói khớp.</div>`:notes[state]?`<div class="empty-note ${state==='READING'?'reading':''}">${state==='READING'?'<span class="spin"></span>':''}${esc(state==='READING'?notes[state]:p.readIssue||notes[state])}${p.attempt>1&&state==='READING'?' (thử lại lần 2)':''}</div>`:''}
    ${bidders.length?`<div class="bidder-scroll" tabindex="0" role="region" aria-label="Bảng nhà thầu ${esc(p.notifyNoStand)}">
      <table><thead><tr><th>Hạng giá</th><th>Nhà thầu tham dự</th><th>Giá dự thầu</th><th>Giảm trên giá dự thầu</th><th>Giá sau giảm</th><th>Chênh lệch so mốc giá</th></tr></thead>
      <tbody>${bidders.map(b=>bidderRow(b,b===me,basis)).join('')}</tbody></table></div>`:''}
    <div class="pkg-footer"><span class="small muted">${insufficient?'Chưa đưa vào hàng đợi đọc; mở hồ sơ nguồn để kiểm tra tiêu chí.':timeNotes.length?timeNotes.map(n=>`${esc(n.label)} · ${esc(formatDate(n.at))}`).join('<br>'):'Bảng sẽ hiện ngay khi nhận được dữ liệu.'}</span>
      ${insufficient?'':`<button class="btn light retry-one" data-retry="${esc(p.key)}" ${running()?'disabled':''}>${bidders.length?'Cập nhật biên bản':'Đọc lại gói này'}</button>`}</div></article>`;
}
/* Mỗi lúc chỉ dựng một trang gói (lib/paged-list.js): 600 gói, mỗi gói một bảng nhà thầu, dựng hết một lượt là màn hình đứng
   75 giây trên iPad (đo 23/12/2026). Nhóm chưa đủ dữ liệu nằm trong khung gập, mở ra mới dựng. */
const PAGE_SIZE=pageSize(20,10);
const packageList=pagedList({host:$('list'),tools:$('list-tools'),nav:$('list-pages'),size:PAGE_SIZE,noun:'gói',row:x=>packageCard(x.p,x.me),
  empty:()=>SCAN?.packages?.length?'<div class="notice">Chưa thấy nhà thầu theo dõi trong các bảng đã đọc. Bỏ chọn bộ lọc để xem tiến độ của toàn bộ gói.</div>':''});
const lackingList=pagedList({host:$('insufficient-list'),nav:$('insufficient-pages'),size:PAGE_SIZE,noun:'gói',row:p=>packageCard(p,null,true)});
let lacking=[];
function drawLacking(){if($('insufficient-wrap').open!==false)lackingList.set(lacking,SCAN?.id);}
$('insufficient-wrap').addEventListener('toggle',drawLacking);
function render(){
  if(!SCAN)return;
  const packages=SCAN.packages||[],s=summarizeBidOpenings(packages,SCAN.focusTaxCode,SCAN.contractorQuery);
  const insufficient=SCAN.insufficientPackages||[];
  show($('insufficient-wrap'),insufficient.length>0);
  $('insufficient-title').textContent=`${insufficient.length} gói chưa đủ dữ liệu đối chiếu`;
  lacking=insufficient;drawLacking();
  const complete=packages.filter(p=>['OK','EMPTY'].includes(bbmtReadStateOf(p))).length;
  const missing=packages.length-complete,watching=Boolean(SCAN.focusTaxCode||SCAN.contractorQuery);
  show($('summary'),packages.length>0);show($('list-title'),packages.length>0);show($('only-wrap'),watching);
  $('m-scan').textContent=complete;
  $('m-scan-sub').textContent=`trên ${packages.length} gói · ${missing} gói chưa đủ dữ liệu`+(SCAN.cachedCount?` · ${SCAN.cachedCount} bản lưu`:'');
  $('m-join-label').textContent=watching?'Gói khớp MST theo dõi':'Lượt nhà thầu đã đọc';
  $('m-join').textContent=watching?s.joinedCount:packages.reduce((n,p)=>n+(p.bidders?.length||0),0);
  $('m-join-sub').textContent=watching?`${s.cheapestCount} gói chào giá thấp nhất trong bảng đã đọc${s.financialPendingCount?` · ${s.financialPendingCount} gói có hai mức giá 0 chưa xếp hạng`:''}`:'Xem bảng dưới từng gói';
  $('m-disc').textContent=watching?formatDiscount(s.avgDiscount):'—';
  $('m-disc-sub').textContent=watching?'Tính trên giá dự thầu':'Xem bảng dưới từng gói';
  $('m-val').textContent=watching?moneyTile(s.totalBidValue)||formatMoney(s.totalBidValue):'—';$('m-val-sub').textContent=watching?formatMoney(s.totalBidValue):'Điền nhà thầu cần theo dõi để cộng';
  $('csv').disabled=!packages.some(p=>p.bidders?.length);show($('csv'),packages.length>0);
  show($('retry-missing'),!running()&&missing>0);
  $('retry-missing').textContent=`Đọc tiếp ${missing} gói còn thiếu`;
  /* Lỗi và kết quả một phần đã hiện trong khung cảnh báo bên dưới (alertBox).
     Hiện thêm ở dòng trạng thái là cùng một câu xuất hiện HAI LẦN trên màn hình
     — người dùng đã chụp đúng cảnh đó gửi về. Dòng trạng thái chỉ giữ thông
     điệp khi lượt chạy xong bình thường. */
  const daBaoLoi=['ERROR','PARTIAL'].includes(SCAN.status);
  $('result-status').textContent=(SCAN.origin==='history'?`Lượt do Kho lịch sử chạy (${SCAN.historyLabel||''}) · `:'')+(running()?`Đang cập nhật từng gói · ${complete}/${packages.length} bảng đã đọc đủ`:daBaoLoi?'':SCAN.message||'');
  const only=watching&&$('only').checked;
  packageList.set(packages.flatMap(p=>{const me=watching?findBidder(p.bidders,SCAN.focusTaxCode,SCAN.contractorQuery):null;return only&&!me?[]:[{p,me}];}),`${SCAN.id}|${only}`);
  const coverage=SCAN.coverage?(SCAN.coverage.text||coverageText(SCAN.coverage)):'';
  alertBox([coverage,['ERROR','PARTIAL'].includes(SCAN.status)?SCAN.message:'',s.ambiguityNote,insufficient.length?`${insufficient.length} gói chưa đủ dữ liệu được giữ ở nhóm riêng bên dưới.`:''].filter(Boolean).join(' '),SCAN.status==='ERROR');
}
async function retry(key){
  if(starting||running())return;starting=true;$('retry-missing').disabled=true;
  try{const r=await send('RETRY_BID_OPEN',key?{key}:{});if(!r?.ok)alertBox(r?.message||'Không đọc lại được.',true);else alertBox('');}
  catch(e){alertBox(e.message,true);}finally{starting=false;$('retry-missing').disabled=false;await refresh();}
}
$('go').addEventListener('click',start);
$('only').addEventListener('change',render);
$('retry-missing').addEventListener('click',()=>retry());
$('list').addEventListener('click',e=>{const b=e.target.closest('[data-retry]');if(b)void retry(b.dataset.retry);});
$('stop').addEventListener('click',async()=>{$('stop').disabled=true;await send('CANCEL_BID_OPEN_SCAN');await refresh();});
$('csv').addEventListener('click',async()=>{try{const r=await send('EXPORT_BID_OPEN_CSV',{onlyFollowed:Boolean(SCAN?.focusTaxCode||SCAN?.contractorQuery)&&$('only').checked});if(!r?.ok)alertBox(r?.message||'Không xuất được Excel.',true);}catch(e){alertBox(e.message,true);}});
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes.bidOpenScan)void refresh();});
window.addEventListener('pagehide',()=>{if(POLL)clearInterval(POLL);});
void send('RECONCILE_LOOKUPS').then(refresh).catch(refresh);
void send('AREA_OPTIONS',{provincesOnly:true}).then(r=>{if(r?.ok)$('province-list').innerHTML=(r.provinces||[]).map(n=>`<option value="${esc(n)}">`).join('');}).catch(()=>{});
