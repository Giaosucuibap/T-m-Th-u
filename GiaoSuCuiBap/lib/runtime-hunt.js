import { safeHunts, huntAlarmName, parseHuntAlarm, isWordHunt } from './hunts.js';
import { planScan, evaluateScan } from './delta-scan.js';
import { safeChatId } from './channels.js';
import { activeListJob, schemaIsRed, SCHEMA_STOP_MESSAGE } from './runtime-query.js';
import { MEMORY_KEY, NEWS_LABEL, NEWS_ORDER, compareHunt, comparePlans, wantedPacks, signatureOf, newsText } from './hunt-news.js';
import { heardFrom } from './discover.js';
import { huntMessages, planMessages, quietMessage, countText } from './telegram-cards.js';
import { winnersMessages } from './firms-cards.js';
import { WINNERS_MAX } from './runtime-firms.js';
import { fitPacks, fitFor, fitKept, skipText } from './own-fit.js';
import { STATION_KEY, missedHuntSlots, catchupSchedule, notePending, takePending, takeUnnotified, noteAlive, catchupNotice, safeStation, stationSummary, slotLabel } from './station.js';

/** hunt operations execute here; Chrome/storage boundaries are injected for replay tests. */
/** Lượt của bộ săn bị ngắt vì người dùng vừa bấm tìm: chờ chừng này rồi chạy lại. */
export const YIELD_RETRY_MS=3*60_000;
/**
 * `post`: ghi tin vào sổ chờ rồi gửi ở phía sau (lib/runtime-telegram.js), không có thì gửi thẳng · `startDiscover`: bộ máy tìm theo từ gợi ý ·
 * `local`: kho cục bộ giữ sổ "đã báo gói nào" · `notify`: thông báo trên máy.
 */
export function createHuntRuntime({getState,save,escapeHtml,sendTelegram,nextDailyTime,startPlanLookup,startTbmtSearch,KEYS,HUNT_RETRY_PREFIX,withLock,chrome,now=Date.now,
  startDiscover=async()=>({ok:false,message:'Chưa có bộ máy tìm theo từ gợi ý.'}),post=null,local=null,notify=()=>{},
  /* 4.30.0: xếp việc đọc hồ sơ đơn vị vừa trúng, và đánh giá khi đã đọc xong (lib/runtime-firms.js). */
  readWinners=async()=>false,assessFirms=null,
  /* 4.34.0: `withNeeds` gắn bản gọn Chương III cho gói đã đọc · `readOwn` hợp đồng tự khai và gói đã trúng của công ty mình, để chấm mức hợp (lib/own-fit.js). */
  withNeeds=async packs=>packs,readOwn=async()=>null}) {
/* Sổ trạm săn nằm ở chrome.storage.local, có hàng đợi RIÊNG: ensureHuntAlarms
   được gọi cả bên trong withLock (SAVE_HUNT) — dùng withLock ở đây sẽ tự khoá. */
let stationQueue=Promise.resolve();
const memory={};
const stationStore=chrome?.storage?.local||{get:async d=>({...d,...memory}),set:async o=>{Object.assign(memory,o);}};
function withStation(fn){
  const run=stationQueue.then(async()=>{
    const raw=(await stationStore.get({[STATION_KEY]:null}))[STATION_KEY];
    const out=await fn(safeStation(raw));
    if(out?.station)await stationStore.set({[STATION_KEY]:out.station});
    return out;
  });
  stationQueue=run.catch(()=>{});
  return run;
}

async function ensureHuntAlarms(hunts){
  const all=await chrome.alarms.getAll();
  for(const alarm of all){
    if(parseHuntAlarm(alarm.name)||alarm.name.startsWith(HUNT_RETRY_PREFIX))await chrome.alarms.clear(alarm.name);
  }
  for(const hunt of safeHunts(hunts)){
    if(!hunt.enabled)continue;
    for(const time of hunt.times){
      await chrome.alarms.create(huntAlarmName(hunt.id,time),{when:nextDailyTime(time),periodInMinutes:1440});
    }
  }
  // Báo thức vừa đặt lại chỉ tính từ LẦN TỚI. Lượt đã lỡ (máy tắt, Chrome đóng,
  // đang chờ hàng) được xếp chạy bù ngay tại đây — trước 4.19.0 nó mất hẳn.
  return scheduleCatchups(hunts);
}

/** Xếp chạy bù mọi bộ săn đang bật đã lỡ giờ gần nhất. Gọi lại nhiều lần vẫn an toàn. */
async function scheduleCatchups(hunts){
  const at=now();
  const missed=missedHuntSlots(safeHunts(hunts),at);
  const out=await withStation(station=>notePending(station,missed,at));
  for(const item of catchupSchedule(missed,at))await chrome.alarms.create(HUNT_RETRY_PREFIX+item.huntId,{when:item.when});
  return {missed,fresh:out?.fresh||[]};
}

/** Nhịp tim: gọi khi Chrome khởi động và mỗi báo thức 30 phút. Phát hiện khoảng
 *  máy/Chrome không chạy; nếu có lượt săn lỡ giờ thì xếp chạy bù và nhắn Telegram. */
async function heartbeat({startup=false}={}){
  const at=now();
  const {gap}=await withStation(station=>noteAlive(station,at,{startup}));
  if(!gap&&!startup)return {gap:null,notified:[]};
  const s=await getState();
  if(s.settings?.readOnlyMode)return {gap,notified:[]};
  await scheduleCatchups(s.hunts);
  if(!s.settings?.telegramEnabled)return {gap,notified:[]};
  // Chỉ nhắn cho bộ săn có bật Telegram; mỗi lượt lỡ giờ nhắn đúng một lần.
  const wants=new Set((s.hunts||[]).filter(h=>h.telegram).map(h=>h.id));
  const {items}=await withStation(station=>takeUnnotified(station,at,id=>wants.has(id)));
  const text=catchupNotice(gap,items);
  if(text)await Promise.resolve(sendTelegram(s.settings,text,{kind:'station'})).catch(()=>null);
  return {gap,notified:items};
}

async function stationStatus(){
  const raw=(await stationStore.get({[STATION_KEY]:null}))[STATION_KEY];
  return stationSummary(raw,now());
}

async function runHuntById(huntId,{forceFull=false}={}){
  const s=await getState();
  if(s.settings.readOnlyMode)return {ok:false,message:'Đang khóa chỉnh sửa và tự động hóa.'};
  if(schemaIsRed(s))return {ok:false,message:SCHEMA_STOP_MESSAGE};
  const hunt=(s.hunts||[]).find(h=>h.id===huntId);
  if(!hunt||!hunt.enabled)return {ok:false,message:'Bộ săn không tồn tại hoặc đang tắt.'};
  const busy=Boolean(activeListJob(s));
  if(busy){
    await withLock(async()=>{const latest=await getState();await save({[KEYS.hunts]:latest.hunts.map(h=>h.id===huntId?{...h,lastStatus:'QUEUED',lastMessage:'Đang chờ lượt cùng chức năng hoàn tất.'}:h)});});
    await chrome.alarms.create(HUNT_RETRY_PREFIX+huntId,{when:now()+60_000});
    return {ok:true,queued:true,message:'Đã xếp hàng; sẽ thử lại khi chức năng rảnh.'};
  }
  await chrome.alarms.clear(HUNT_RETRY_PREFIX+huntId);
  // Lượt chạy bù: kiểm lại lần cuối — nếu lượt đúng giờ đã chạy trong lúc chờ thì không chạy trùng.
  const taken=await withStation(station=>takePending(station,hunt,now()));
  if(taken?.skip)return {ok:true,skipped:true,message:'Lượt đúng giờ đã chạy; không cần chạy bù.'};
  const catchup=taken?.catchup||null;
  const startedIso=new Date(now()).toISOString();
  await withLock(async()=>{const latest=await getState();await save({[KEYS.hunts]:latest.hunts.map(h=>h.id===huntId?{...h,lastRunAt:startedIso,lastStatus:'RUNNING',
    lastMessage:catchup?`Chạy bù lượt ${slotLabel(catchup.slot)} (lỡ giờ khi máy tắt hoặc Chrome đóng) — đang tra cứu...`:'Đang tra cứu...',
    lastCatchup:catchup?{slot:new Date(catchup.slot).toISOString(),time:catchup.time,at:startedIso}:null}:h)});});
  const huntPlan=planScan(hunt,Date.now(),{forceFull});
  const payload={...hunt.criteria,focusTab:false,huntId:hunt.id,huntPlan};
  const result=isWordHunt(hunt)?await startWords(hunt):hunt.kind==='plan'?await startPlanLookup(payload):await startTbmtSearch(payload);
  if(isWordHunt(hunt)&&!result.ok&&(result.busy||result.nothing)){
    // Không có gói nào cần hỏi thì là xong, không phải lỗi. Tab e-GP đang bận việc khác thì chờ một phút.
    await setHunt(huntId,result.busy?{lastRunAt:hunt.lastRunAt||'',lastStatus:'QUEUED',lastMessage:'Đang chờ lượt cùng chức năng hoàn tất.'}:{lastStatus:'SUCCESS',lastMessage:result.message});
    if(result.busy)await chrome.alarms.create(HUNT_RETRY_PREFIX+huntId,{when:now()+60_000});
    return {ok:true,...(result.busy?{queued:true}:{}),message:result.busy?'Đã xếp hàng; sẽ thử lại khi chức năng rảnh.':result.message};
  }
  if(!result.ok)await withLock(async()=>{const latest=await getState();await save({[KEYS.hunts]:latest.hunts.map(h=>h.id===huntId?{...h,lastStatus:'ERROR',lastMessage:result.message||'Không bắt đầu được.'}:h)});});
  return result;
}

const setHunt=(huntId,patch)=>withLock(async()=>{const latest=await getState();await save({[KEYS.hunts]:latest.hunts.map(h=>h.id===huntId?{...h,...patch}:h)});});

/* ------------------------------------------------------------------ bộ săn theo từ gợi ý, bộ săn gói theo dõi (4.29.0) --- */
function startWords(hunt){
  const c=hunt.criteria||{},aside={kind:'hunt',id:hunt.id,label:hunt.name};
  if(hunt.kind==='follow')return startDiscover({follow:true,focusTab:false,aside});
  return startDiscover({words:c.keyword,province:c.province,category:c.category,days:c.days,results:c.side!=='chua',focusTab:false,aside});
}
const readMemory=async()=>{const {[MEMORY_KEY]:raw}=await (local||stationStore).get({[MEMORY_KEY]:{}});return raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};};
/** Bộ săn đã xoá thì sổ của nó cũng bỏ. */
const withMemory=(all,hunts,id,memory)=>{const live=new Set(hunts.map(h=>h.id));return Object.fromEntries([...Object.entries(all).filter(([key])=>key!==id&&live.has(key)),[id,memory]]);};
/** Bộ săn này lúc này có nhắn Telegram không: bật ở bộ săn, bật ở Cấu hình, không khoá chỉnh sửa. */
const talks=(hunt,settings)=>Boolean(hunt.telegram&&settings.telegramEnabled&&!settings.readOnlyMode);
/** Gửi tin của bộ săn, ghi sổ "đã báo gói nào" trong cùng một lần lưu với tin chờ gửi. Bộ săn không bật Telegram thì chỉ ghi sổ. */
async function tell(hunt,settings,parts,kind,memory){
  const wants=talks(hunt,settings)&&Boolean(parts?.length);
  if(!wants){if(memory)await (local||stationStore).set({[MEMORY_KEY]:memory});return false;}
  const options={kind,chatId:safeChatId(hunt.telegramChatId),...(memory?{also:{[MEMORY_KEY]:memory}}:{})};
  const sent=await Promise.resolve((post||sendTelegram)(settings,parts,options)).catch(()=>null);
  if(memory&&!(post&&sent?.ok))await (local||stationStore).set({[MEMORY_KEY]:memory});
  return Boolean(sent?.ok||sent?.queued);
}
/**
 * Các gói bộ săn này quan tâm, đã gắn Chương III (gói nào đã đọc) và mức hợp với năng lực công ty (bộ săn nào có xét, 4.34.0).
 * Kiểu "chỉ gói vừa sức" bỏ gói lớn hơn sức và gói khác loại. Gói bị bỏ KHÔNG vào sổ đã báo: công ty khai thêm hợp đồng mà gói thành vừa sức thì nó được báo như gói mới.
 * Chưa khai hợp đồng nào thì không chấm, không bỏ gói nào, và tin nhắn nói ra điều đó.
 * @returns {Promise<{wanted:object[], fit:null|{mode:string, none:boolean, skipped:number, why:Record<string, number>}}>} `why`: số gói bị bỏ theo từng lý do (lon, khac, cu)
 */
async function judge(hunt,packs){
  const found=wantedPacks(packs,hunt.criteria),marked=await Promise.resolve().then(()=>withNeeds(found)).catch(()=>found);
  if(!hunt.fit)return {wanted:marked,fit:null};
  const own=await Promise.resolve().then(()=>readOwn()).catch(()=>null);
  if(!((own?.contracts?.length||0)+(own?.rows?.length||0)))return {wanted:marked,fit:{mode:hunt.fit,none:true,skipped:0,why:{}}};
  const judged=fitPacks(marked,own,{now:now()}),kept=pack=>pack.side==='da'||fitKept(fitFor(pack)),wanted=hunt.fit==='vua'?judged.filter(kept):judged,why={};
  if(hunt.fit==='vua')for(const pack of judged)if(!kept(pack)){const state=fitFor(pack)?.state||'';why[state]=(why[state]||0)+1;}
  return {wanted,fit:{mode:hunt.fit,none:false,skipped:judged.length-wanted.length,why}};
}
/**
 * Một lượt săn theo từ (hoặc lượt kiểm tra các gói đang theo dõi) vừa xong. `lib/runtime-discover.js` gọi trước khi trả lại kết quả người dùng đang xem.
 * `yielded`: lượt bị ngắt vì người dùng vừa bấm tìm.
 */
async function settleWords({job,packs=[],report=null,yielded=false}){
  const huntId=job.aside?.id,s=await getState(),hunt=(s.hunts||[]).find(h=>h.id===huntId);
  if(!hunt)return;
  if(yielded){
    await setHunt(huntId,{lastRunAt:'',lastStatus:'QUEUED',lastMessage:'Đã nhường cho lượt tìm bạn vừa bấm; vài phút nữa tự chạy lại.'});
    await chrome.alarms.create(HUNT_RETRY_PREFIX+huntId,{when:now()+YIELD_RETRY_MS});return;
  }
  /* e-GP không trả lời câu nào mà trong kho máy có sẵn gói khớp thì lượt vẫn mang tên "một phần". Với người đang xem thì đúng là có cái để xem, với bộ săn thì là
     HỎNG: không báo ra thì mỗi sáng đều im, tưởng là không có gói mới. */
  const usable=['SUCCESS','PARTIAL'].includes(job.status)&&!job.cancelled&&heardFrom(job),partial=job.status==='PARTIAL';
  const outcome=message=>recordHuntOutcome({id:job.id,huntId,status:job.cancelled?'CANCELLED':usable||hunt.kind==='follow'?job.status:'ERROR',message});
  if(hunt.kind==='follow'){await outcome(report?.message||job.message);return;}          // tin của từng gói theo dõi đi đường riêng (lib/runtime-follow.js)
  if(!usable){await outcome(job.cancelled?'Lượt săn đã bị dừng.':job.problem||job.message);return;}
  const {wanted,fit}=await judge(hunt,packs),all=await readMemory(),seen=compareHunt(all[huntId],wanted,{now:now(),job:job.id,sig:signatureOf(hunt)});
  if(seen.repeated)return;
  const memory=withMemory(all,s.hunts,huntId,seen.memory),told=newsText(seen.news);
  const parts=seen.first||seen.news.length?huntMessages({hunt,news:seen.news,first:seen.first,packs:wanted,partial,now:now(),labels:NEWS_LABEL,order:NEWS_ORDER,fit})
    :s.settings.telegramDailySummary?[quietMessage({hunt,packs:wanted,partial,now:now()})]:[];
  const sent=await tell(hunt,s.settings,parts,seen.news.length||seen.first?'word-hunt':'summary',memory);
  if(seen.news.length)notify({title:`Bộ săn ${hunt.name}`,message:`${told[0].toUpperCase()}${told.slice(1)}.`});
  /* 4.30.0 — gói vừa có kết quả: tin trên đã đi rồi, giờ mới đọc hồ sơ đơn vị trúng và nhắn thêm năng lực của họ. Đọc hỏng thì mất phần thêm, không mất tin.
     Bộ săn không nhắn Telegram thì thôi: đọc xong không có chỗ nào để nói, chỉ bắt máy hỏi e-GP ngầm. */
  const winners=seen.news.filter(one=>one.type==='result'&&one.pack.winnerCodes?.length).map(one=>one.pack).slice(0,WINNERS_MAX),{phrases=[],province='',former=[]}=job.criteria;
  if(hunt.firms!==false&&winners.length&&talks(hunt,s.settings))await readWinners({huntId,label:hunt.name,codes:winners.flatMap(pack=>pack.winnerCodes),criteria:{phrases,province,former},packs:winners.map(winnerPack)}).catch(()=>{});
  await outcome(`${countText(wanted)}. ${seen.first?'Lượt đầu, đã ghi sổ để lượt sau chỉ báo gói mới':told||'Không có gì mới'}${sent?', đã nhắn Telegram':''}.${fit?.skipped?` Không báo ${skipText(fit)}.`:''}${fit?.none?' Chưa khai hợp đồng tương tự nên chưa chấm được mức hợp.':''}${partial?' e-GP trả thiếu vài bước.':''}`);
}

const winnerPack=({id,stage,name,project,investor,owner,planNo,price,winningPrice,cut,awardDate,winner,winnerCodes,bidders,notifyNo,url,unknownPlace,tender,relevance})=>({id,stage,aside:false,name,project,investor,owner,planNo,price,winningPrice,cut,awardDate,winner,winnerCodes,bidders,notifyNo,url,unknownPlace,tender:{form:tender?.form||''},relevance:{tier:relevance?.tier||5}});
/** Máy đã đọc xong hồ sơ các đơn vị vừa trúng: nhắn năng lực của họ ở đúng hạng mục bộ săn đang canh. */
async function tellWinners(entry){
  const s=await getState(),hunt=(s.hunts||[]).find(h=>h.id===entry.huntId);if(!hunt||hunt.firms===false||!assessFirms)return;
  // Một gói thì chấm theo đúng giá gói đó; nhiều gói thì theo cỡ ở giữa. Tin nhắn ghi rõ chấm theo cỡ nào.
  const all=await assessFirms({packs:entry.packs,criteria:entry.criteria,codes:entry.codes},{target:entry.packs.length===1?Number(entry.packs[0].price)||0:0});
  await tell(hunt,s.settings,winnersMessages(entry,all,{now:now()}),'firms',null);
}

/** Ghi sẵn sổ "đã báo" cho bộ săn vừa tạo từ một kết quả đang xem: lượt chạy đầu chỉ báo cái mới, không gửi lại cả danh sách vừa đọc. */
async function prime(huntId,packs){
  const s=await getState(),hunt=(s.hunts||[]).find(h=>h.id===huntId);if(!hunt||hunt.kind!=='words')return false;
  const seen=compareHunt(null,(await judge(hunt,packs)).wanted,{now:now(),sig:signatureOf(hunt)});
  await (local||stationStore).set({[MEMORY_KEY]:withMemory(await readMemory(),s.hunts,huntId,seen.memory)});return true;
}

async function recordHuntOutcome(job){
  if(!job?.huntId||!['SUCCESS','PARTIAL','ERROR','TIMEOUT','CANCELLED'].includes(job.status))return;
  const result=await withLock(async()=>{
    const latest=await getState();const hunt=latest.hunts.find(h=>h.id===job.huntId);
    if(!hunt)return null;
    const duplicate=hunt.lastCompletedJobId===job.id&&hunt.lastStatus===job.status;
    // Quét nhanh: đánh giá lượt vừa xong (chỉ một lần cho mỗi lượt).
    let delta=null;
    if(!duplicate&&hunt.kind==='tbmt'&&hunt.delta&&job.huntPlan){
      const byKey=new Map((latest.tenders||[]).map(t=>[t.key,t.publicDate]));
      delta=evaluateScan({plan:job.huntPlan,job,pubOf:k=>byKey.get(k),state:hunt.deltaState});
    }
    // Lượt chạy bù ghi rõ là chạy bù cho giờ nào — người dùng biết vì sao tin đến muộn.
    const catchupNote=hunt.lastCatchup&&hunt.lastCatchup.at===hunt.lastRunAt?`Chạy bù lượt ${slotLabel(Date.parse(hunt.lastCatchup.slot))} · `:'';
    const lastMessage=catchupNote+(delta&&delta.note&&job.huntPlan?.mode==='delta'||delta?.state?.broken&&!hunt.deltaState?.broken?`${delta.note} `:'')+String(job.message||'');
    // Cảnh báo theo CHUYỂN trạng thái: lần đầu lỗi thì nhắn, hồi phục thì nhắn — không nhắn lại mỗi lượt.
    const failed=['ERROR','TIMEOUT'].includes(job.status), healthy=['SUCCESS','PARTIAL'].includes(job.status);
    const alert=duplicate?null:failed&&!hunt.failAlertedAt?'fail':healthy&&hunt.failAlertedAt?'recover':null;
    await save({[KEYS.hunts]:latest.hunts.map(h=>h.id===job.huntId?{...h,lastCompletedJobId:job.id,lastStatus:job.status,lastMessage:lastMessage.slice(0,300),
      ...(delta?{deltaState:delta.state}:{}),...(alert==='fail'?{failAlertedAt:new Date(now()).toISOString()}:alert==='recover'?{failAlertedAt:''}:{})}:h)});
    return {hunt,settings:latest.settings,duplicate,followUpFull:Boolean(delta?.followUpFull),alert,lastMessage};
  });
  if(result?.alert&&result.hunt.telegram&&result.settings.telegramEnabled&&!result.settings.readOnlyMode){
    const text=result.alert==='fail'
      ?`⚠️ <b>Bộ săn lỗi: ${escapeHtml(result.hunt.name)}</b>\n${escapeHtml(String(result.lastMessage||job.status).slice(0,300))}\n\nCác lượt tự động có thể đang bỏ sót gói mới. Phần mềm sẽ thử lại ở giờ hẹn tới; nếu lặp lại, mở Chẩn đoán → Kiểm chứng toàn trình trên e-GP.`
      :`✅ <b>Bộ săn chạy lại bình thường: ${escapeHtml(result.hunt.name)}</b>\n${escapeHtml(String(result.lastMessage||'').slice(0,300))}`;
    await Promise.resolve(sendTelegram(result.settings,text,{kind:'hunt-health',chatId:safeChatId(result.hunt.telegramChatId)})).catch(()=>null);
  }
  // Quét nhanh trả 0 gói khi bộ lọc chưa được kiểm chứng: quét đầy đủ ngay.
  if(result?.followUpFull)setTimeout(()=>{void runHuntById(job.huntId,{forceFull:true}).catch(()=>{});},3000);
  if(result&&!result.duplicate&&result.hunt.kind==='plan'&&['SUCCESS','PARTIAL'].includes(job.status))await settlePlans(result.hunt,result.settings,job);
}
/** Bộ săn kế hoạch (4.29.0): báo từng kế hoạch MỚI kèm tên gói và giá, thay cho một dòng "đã tra xong N kế hoạch" mỗi lần chạy. */
async function settlePlans(hunt,settings,job){
  const plans=Array.isArray(job.plans)?job.plans:[],all=await readMemory(),seen=comparePlans(all[hunt.id],plans,{now:now(),job:job.id,sig:signatureOf(hunt)});
  if(seen.repeated)return;
  const note=job.status==='PARTIAL'?'Lượt này lấy chưa hết danh sách trên e-GP, có thể còn sót.':'';
  const parts=seen.first||seen.news.length?planMessages({hunt,news:seen.news,first:seen.first,plans,note,now:now()}):settings.telegramDailySummary?[quietMessage({hunt,packs:plans,partial:Boolean(note),now:now(),what:'kế hoạch'})]:[];
  await tell(hunt,settings,parts,seen.first||seen.news.length?'plan-hunt':'summary',withMemory(all,(await getState()).hunts||[hunt],hunt.id,seen.memory));
}
return {ensureHuntAlarms,scheduleCatchups,heartbeat,stationStatus,runHuntById,recordHuntOutcome,settleWords,prime,tellWinners};
}
