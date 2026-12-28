/* ============================================================================
 *  TELEGRAM (tách khỏi background.js ở 4.19.0; đường gửi viết lại ở 4.29.0)
 *
 *  Phần có trạng thái: gọi Telegram, sổ tin CHỜ GỬI LẠI, nhật ký, dò Chat ID, đẩy gói mới.
 *  Soạn chữ nằm ở lib/telegram-cards.js; kho và mạng được truyền vào để kiểm thử.
 *
 *  Vì sao phải có sổ chờ (4.29.0): trước đây gửi hỏng là mất tin. Bộ săn chạy lúc 06:05 mà đúng lúc đó mất mạng thì gói mới tìm được chỉ còn nằm trong máy,
 *  không ai biết. Nhà mạng ở Việt Nam lại đang chặn Telegram từ giữa năm 2025, nên "không tới được Telegram" là chuyện thường gặp chứ không phải hiếm.
 *  Nay tin được ghi sổ TRƯỚC khi gửi, gửi xong mới gạch; hỏng vì đường truyền thì để lại và tự gửi khi có đường.
 *
 *  Đã đối chiếu với Bot API:
 *    · token sai → HTTP 401; dấu ":" mã hoá thành %3A vẫn được nhận;
 *    · một tin tối đa 4.096 ký tự tính trên chữ hiện ra;
 *    · gửi dồn → HTTP 429 kèm số giây phải chờ; nhóm được nâng cấp → HTTP 400 kèm Chat ID mới.
 * ========================================================================== */
import { safeChatId } from './channels.js';
import { packCard, plainText, shownLength, joinBlocks, clockText, RAW_LIMIT } from './telegram-cards.js';
import {botUrl} from './telegram-link.js';

const escapeHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export const TELEGRAM_LIMIT=3800;          // chữ hiện ra trong một tin, chừa biên an toàn dưới mức 4.096
const TELEGRAM_LOG_MAX=20;
/** Mạng bị chặn thường không báo lỗi mà im lặng: quá ngần này thì coi là không tới được. */
export const SEND_TIMEOUT_MS=20_000;
/** Chưa có câu trả lời sau ngần này thì hỏi thử song song xem có tới được Telegram không; phép thử đó được chờ tối đa PROBE_MS. Người bấm Gửi biết là bị chặn sau khoảng 12 giây, không phải 28. */
const SLOW_MS=4_000,PROBE_MS=8_000;

/* ------------------------------------------------------------------ sổ chờ --- */
export const OUTBOX_KEY='telegramOutbox',RETRY_ALARM='gscb-telegram-retry';
export const OUTBOX_MAX=40,OUTBOX_KEEP_MS=48*3_600_000;
/** Lần thử lại thứ mấy thì chờ bao nhiêu phút. */
const BACKOFF_MIN=[1,3,10,20,30,60];
/** Muộn hơn mức này thì ghi rõ tin soạn lúc nào. */
const LATE_MS=15*60_000;

export const BLOCKED_TEXT='Mạng của máy này không tới được Telegram.';
/** Vì sao, và làm gì: chỉ nói ở trang Cấu hình, nơi người dùng đang tìm hiểu; các chỗ khác câu ngắn là đủ. */
export const BLOCKED_WHY='Nhà mạng trong nước chặn Telegram từ giữa năm 2025. Ứng dụng Telegram có thể vẫn chạy nhờ proxy đặt trong ứng dụng, còn phần mềm này không đi theo proxy đó. Thử đổi sang mạng khác rồi bấm lại.';
export const NOT_TELEGRAM_TEXT='Có gì đó chặn giữa đường: câu trả lời nhận được không phải của Telegram (tường lửa công ty, trang đăng nhập Wi-Fi…). Thử đổi sang mạng khác rồi bấm lại.';
export const OFFLINE_TEXT='Máy đang mất mạng nên chưa gửi được Telegram.';
export const BLIND_TEXT='Đã chuyển tới Telegram, nhưng trình duyệt này không cho đọc câu trả lời. Mở Telegram xem tin đã tới chưa.';

/** Dịch lỗi Telegram sang tiếng Việt kèm hướng khắc phục. */
export function telegramError(status,description){
  const d=String(description||'');
  if(status===401||/unauthorized/i.test(d))
    return 'Bot Token sai hoặc đã bị thu hồi. Mở @BotFather → /mytoken để lấy lại.';
  if(status===404&&/not found/i.test(d)&&!/chat/i.test(d))
    return 'Bot Token không đúng dạng. Chép lại nguyên dòng token từ @BotFather.';
  if(/chat not found/i.test(d))
    return 'Chat ID sai, hoặc bạn chưa bấm Start với bot. Mở Telegram, tìm bot của bạn và bấm START trước.';
  if(/bot was blocked/i.test(d))
    return 'Bạn đã chặn bot này trong Telegram. Bỏ chặn rồi thử lại.';
  if(/bot was kicked|not a member|not enough rights/i.test(d))
    return 'Bot không còn trong nhóm hoặc không được phép nhắn ở đó. Thêm lại bot vào nhóm rồi thử lại.';
  if(/webhook is active/i.test(d))
    return 'Bot này đang nối với một dịch vụ khác (webhook) nên phần mềm không đọc được tin nhắn gửi cho bot. Tạo một bot riêng cho phần mềm.';
  if(/terminated by other getupdates/i.test(d))
    return 'Một máy khác cũng đang nhận tin nhắn của bot này. Chỉ bật ở một máy.';
  if(/too many requests/i.test(d))
    return 'Telegram đang chặn tạm vì gửi quá nhiều. Chờ vài phút rồi thử lại.';
  if(/can.t parse entities/i.test(d))
    return 'Nội dung tin nhắn có ký tự làm Telegram hiểu nhầm định dạng. Đã ghi nhận để sửa.';
  if(status===413||/entity too large|file is too big/i.test(d))
    return 'Tệp quá nặng: Telegram chỉ nhận tệp tới 50 MB.';
  return d||(status?`Telegram trả lỗi HTTP ${status}.`:'Không gọi được Telegram.');
}

/** Cắt văn bản thành nhiều khúc, không cắt giữa dòng. Đếm chữ hiện ra; đường dẫn ẩn chỉ bị chặn bởi trần của chữ gốc. */
export function chunkForTelegram(text,limit=TELEGRAM_LIMIT){
  const fits=value=>shownLength(value)<=limit&&value.length<=RAW_LIMIT;
  const lines=String(text||'').split('\n');
  const out=[];let cur='';
  for(const line of lines){
    const piece=fits(line)?line:escapeHtml(plainText(line).slice(0,limit));
    if(cur&&!fits(`${cur}\n${piece}`)){out.push(cur);cur=piece;}
    else cur=cur?`${cur}\n${piece}`:piece;
  }
  if(cur)out.push(cur);
  return out.length?out:[''];
}

/** Gói trong kho (trang Tìm gói, bộ săn thông báo mời thầu) → cùng hình dạng với gói của lượt tìm theo từ, để dùng chung một thẻ. */
export function packOfTender(t,now=Date.now()){
  const closed=Number.isFinite(Date.parse(t.closeDate||''))?Date.parse(t.closeDate)<=now:t.status&&t.status!=='OPEN';
  const name=t.bidName||t.displayCode||t.notifyNo||'';
  return {id:`TB:${t.notifyNo||t.key||name}`,name,project:t.projectName&&t.projectName!==name?t.projectName:'',investor:t.investorName||'',location:t.location||'',price:t.price??null,priceHow:'',
    notifyNo:t.displayCode||t.notifyNo||t.bidNo||'',planNo:t.planNo||'',stage:closed?'WAIT':'OPEN',closeDate:t.closeDate||null,url:t.detailUrl||t.sourcePageUrl||'',cut:null,sure:true};
}
/** Một gói của bộ săn thông báo mời thầu trong tin nhắn: thẻ chung, thêm điểm phù hợp. */
export function telegramTenderLine(t,{index=0,now=Date.now()}={}){
  const why=[t.alertKind==='amendment'?'Vừa điều chỉnh hoặc gia hạn':'',Number(t.score)>0?`${t.score} điểm`:''].filter(Boolean).join(' · ');
  return packCard(packOfTender(t,now),{index,now,note:why});
}

/** Loại tin được gửi thêm vào nhóm chat của phòng (4.22.0; thêm bộ săn theo từ và gói theo dõi ở 4.29.0). */
export const GROUP_KINDS=new Set(['matches','bulletin','deadline','plan-hunt','rival','word-hunt','follow']);

/** Tên loại tin cho nhật ký và cho màn hình. */
export const KIND_LABEL=Object.freeze({test:'Gửi thử',pair:'Nối thêm máy',matches:'Gói mới',summary:'Báo định kỳ',send:'Gửi',bulletin:'Bản tin sáng',deadline:'Nhắc hạn nộp',rival:'Đối thủ',backup:'Sao lưu',station:'Trạm săn',canary:'Kiểm tra e-GP',
  'plan-hunt':'Bộ săn kế hoạch','word-hunt':'Bộ săn theo từ','hunt-health':'Tình trạng bộ săn',follow:'Gói theo dõi',results:'Kết quả tìm',answer:'Trả lời câu hỏi','phone-link':'Link điện thoại',document:'Tệp',report:'Báo cáo đánh giá'});

const chatName=chat=>[chat.title,chat.first_name,chat.last_name].filter(Boolean).join(' ')||chat.username||'(không tên)';
/**
 * Cuộc trò chuyện trong một cập nhật: tin nhắn, bài trong kênh, hoặc bot vừa được thêm vào nhóm.
 * `start`: mã đi kèm nút "Mở bot của tôi" ở trang Cấu hình (tg://…&start=mã). Có đúng mã thì chắc chắn là người đang ngồi trước máy, không phải người lạ tình cờ gặp bot.
 */
export function chatOf(update){
  const chat=(update?.message||update?.channel_post||update?.edited_message||update?.callback_query?.message||update?.my_chat_member)?.chat,start=String(update?.message?.text||'').match(/^\/start(?:@\w+)?\s+([\w-]{4,64})$/)?.[1];
  return chat?{id:String(chat.id),name:chatName(chat),type:chat.type,...(start?{start}:{})}:null;
}

/** Phần có trạng thái: nhật ký gửi (kho), mạng (fetch), chế độ khoá. */
export function createTelegramRuntime({getState,save,withLock,KEYS,fetchImpl=(...a)=>fetch(...a),sleep=ms=>new Promise(r=>setTimeout(r,ms)),
  local=null,alarms=null,readSettings=async()=>(await getState()).settings||{},readLog=async()=>(await getState())[KEYS.telegramLog]||[],moveChat=async()=>{},now=Date.now,online=()=>globalThis.navigator?.onLine!==false,newId=()=>`t${now().toString(36)}${Math.random().toString(36).slice(2,7)}`}){
/* Sổ chờ có hàng đợi RIÊNG: sendTelegram được gọi cả bên trong withLock của nền, dùng chung hàng đợi là tự khoá. */
const memory={};
const box=local||{get:async defaults=>({...defaults,...memory}),set:async patch=>{Object.assign(memory,patch);}};
let boxQueue=Promise.resolve();
const withBox=fn=>{const run=boxQueue.then(fn,fn);boxQueue=run.catch(()=>{});return run;};
/** Tin đang được gửi ở lần gọi này: lượt gửi lại không được đụng vào. */
const inFlight=new Set();

/** Ghi nhật ký gửi để người dùng biết hệ thống có chạy hay không. */
async function logTelegram(entry){
  return withLock(async()=>{
    const log=[{at:new Date(now()).toISOString(),...entry},...(await readLog()||[])].slice(0,TELEGRAM_LOG_MAX);
    await save({[KEYS.telegramLog]:log});
  });
}

/* ------------------------------------------------------------------ gọi Telegram --- */
async function callTelegram(token,method,payload,{timeoutMs=SEND_TIMEOUT_MS,signal=null}={}){
  const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),timeoutMs),forward=()=>stop.abort();
  signal?.addEventListener?.('abort',forward);
  try{
    const res=await fetchImpl(botUrl(token,method),
      {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload||{}),signal:stop.signal});
    const data=await res.json().catch(()=>({}));
    return {httpOk:res.ok,status:res.status,data};
  }finally{clearTimeout(timer);signal?.removeEventListener?.('abort',forward);}
}
/** Câu trả lời của Telegram → dùng được hay không, có nên thử lại không. */
function verdict({httpOk,status,data}){
  if(httpOk&&data?.ok===true)return {ok:true,result:data.result??null};
  // Telegram lúc nào cũng trả {ok:…}, kể cả khi từ chối. Thiếu chữ đó là trang của tường lửa hay của Wi-Fi công cộng (mã 200, 403…): tin CHƯA đi, đừng báo là đã gửi, cũng đừng bỏ.
  if(data?.ok!==false&&status<500)return {ok:false,status,description:'',retry:true,network:true,reason:'blocked',message:NOT_TELEGRAM_TEXT};
  const more=data?.parameters||{};
  return {ok:false,status,description:String(data?.description||''),wait:Number(more.retry_after)||0,moved:more.migrate_to_chat_id?String(more.migrate_to_chat_id):'',retry:status===429||status>=500,message:telegramError(status,data?.description)};
}
/**
 * Máy có tới được Telegram không? Hỏi kiểu "không cần đọc trả lời" (no-cors) nên trả lời được cả khi trình duyệt không cho đọc nội dung. Hỏi một đường dẫn trả lời ngay tại
 * api.telegram.org: trang gốc thì chuyển sang core.telegram.org, nhà mạng chặn riêng trang đó là kết luận sai.
 */
async function reachable(){
  const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),PROBE_MS);
  try{await fetchImpl(botUrl('0','getMe'),{method:'GET',mode:'no-cors',cache:'no-store',signal:stop.signal});return true;}catch{return false;}finally{clearTimeout(timer);}
}
/**
 * Lệnh gọi bị ném lỗi (không có câu trả lời). Phân biệt ba chuyện: máy mất mạng · mạng chặn Telegram · tới nơi rồi nhưng trình duyệt không cho đọc trả lời
 * (bản Safari gọi từ một trang web). Chuyện thứ ba phải tách ra: tin ĐÃ đi, để lại gửi nữa là người nhận thấy trùng.
 */
async function explain(token,error){
  if(!online())return {ok:false,retry:true,network:true,reason:'offline',message:OFFLINE_TEXT};
  if(!(await reachable()))return {ok:false,retry:true,network:true,reason:'blocked',message:BLOCKED_TEXT,detail:String(error?.message||error)};
  const readable=await callTelegram(token,'getMe',{},{timeoutMs:10_000}).then(()=>true,()=>false);
  return readable?{ok:false,retry:true,network:true,reason:'flaky',message:'Đường truyền tới Telegram vừa bị ngắt giữa chừng.'}:{ok:true,blind:true,result:null,message:BLIND_TEXT};
}
/** Một lệnh bất kỳ, không bao giờ ném lỗi. */
async function ask(token,method,payload,{signal=null,...options}={}){
  const quit=new AbortController(),forward=()=>quit.abort();let dead=false,over=false;
  signal?.addEventListener?.('abort',forward);
  // Mạng chặn Telegram thường không báo lỗi mà im lặng. getUpdates thì vốn phải chờ dài, không áp dụng.
  const slow=payload?.timeout?0:setTimeout(()=>{void reachable().then(ok=>{if(!ok&&!over){dead=true;quit.abort();}});},SLOW_MS);
  try{return verdict(await callTelegram(token,method,payload,{...options,signal:quit.signal}));}
  catch(error){return dead&&online()?{ok:false,retry:true,network:true,reason:'blocked',message:BLOCKED_TEXT,detail:'không trả lời'}:explain(token,error);}
  finally{over=true;clearTimeout(slow);signal?.removeEventListener?.('abort',forward);}
}

/** Gửi một tin; tự xử lý bốn lỗi sửa được tại chỗ: gửi dồn, nhóm đổi Chat ID, thẻ HTML bị từ chối, tin được trả lời đã bị xoá. */
async function sendPart(token,chatId,html,extra={}){
  const payload={chat_id:chatId,text:html,parse_mode:'HTML',disable_web_page_preview:true,link_preview_options:{is_disabled:true},...extra};
  for(let turn=0;;turn++){
    const out=await ask(token,'sendMessage',payload);
    if(out.ok||turn>=4)return out;
    if(out.moved){await moveChat(chatId,out.moved).catch(()=>{});payload.chat_id=out.moved;continue;}
    if(out.status===429&&out.wait<=20){await sleep((out.wait+1)*1000);continue;}
    if(payload.parse_mode&&/parse entities/i.test(out.description)){payload.text=plainText(html).slice(0,4096);delete payload.parse_mode;continue;}
    if(payload.reply_parameters&&/replied not found|reply message not found/i.test(out.description)){delete payload.reply_parameters;continue;}
    return out;
  }
}
/** Gửi lần lượt các phần còn lại của một tin dài. `onSent(left)` được gọi sau mỗi phần, để tắt máy giữa chừng thì không gửi lại phần đã tới. */
async function deliver(token,chatId,entry,onSent=async()=>{}){
  const parts=[...entry.parts];let blind=false,first=true;const ids=[];
  while(parts.length){
    const out=await sendPart(token,chatId,parts[0],{...(first&&entry.replyTo?{reply_parameters:{message_id:entry.replyTo,allow_sending_without_reply:true}}:{}),...(parts.length===1&&entry.buttons?{reply_markup:{inline_keyboard:entry.buttons}}:{})});
    if(!out.ok&&/too long/i.test(out.description||'')){
      const smaller=joinBlocks(parts[0].split('\n\n'),{shown:Math.max(400,Math.floor(shownLength(parts[0])/2))});
      if(smaller.length>1){parts.splice(0,1,...smaller);continue;}
    }
    if(!out.ok)return {...out,left:parts,sent:ids.length};
    first=false;parts.shift();blind=blind||Boolean(out.blind);ids.push(out.result?.message_id??null);
    if(parts.length){await onSent([...parts]);await sleep(400);}
  }
  return {ok:true,blind,ids,left:[]};
}

/* ------------------------------------------------------------------ sổ chờ gửi lại --- */
const clean=list=>(Array.isArray(list)?list:[]).filter(e=>e&&typeof e==='object'&&typeof e.id==='string'&&Array.isArray(e.parts)&&e.parts.length&&Number.isFinite(e.at));
const readBox=async()=>clean((await box.get({[OUTBOX_KEY]:[]}))[OUTBOX_KEY]);
/** `also`: những khoá khác phải ghi cùng một lần với sổ chờ (mốc "đã báo gói nào" của bộ săn): hoặc cả hai cùng còn, hoặc cả hai cùng chưa có. */
const changeBox=(fn,also=null)=>withBox(async()=>{const before=await readBox(),after=fn(before);if(after!==before||also)await box.set({...(also||{}),[OUTBOX_KEY]:after.slice(-OUTBOX_MAX)});return after;});
const forget=id=>changeBox(list=>list.filter(entry=>entry.id!==id));
const patchEntry=(id,patch)=>changeBox(list=>list.map(entry=>entry.id===id?{...entry,...patch}:entry));
async function schedule(){
  if(!alarms)return;
  const list=await readBox();
  if(!list.length){await alarms.clear(RETRY_ALARM);return;}
  await alarms.create(RETRY_ALARM,{when:Math.max(now()+5_000,Math.min(...list.map(entry=>entry.next||now())))});
}
const nextTry=tries=>now()+BACKOFF_MIN[Math.min(tries,BACKOFF_MIN.length-1)]*60_000;

/**
 * Gửi lại các tin còn trong sổ. Gọi khi tới giờ hẹn, khi phần mềm khởi động, và ngay sau khi một tin khác vừa gửi được (đường đã thông).
 * Hỏng vì đường truyền thì dừng luôn: các tin sau cũng sẽ hỏng y như vậy.
 */
let flushing=null;
function flush({all=false}={}){
  if(!flushing)flushing=(async()=>{
    const settings=await readSettings(),token=String(settings.telegramBotToken||'').trim();let sent=0,problem='';
    const old=(await readBox()).filter(entry=>now()-entry.at>OUTBOX_KEEP_MS);
    if(old.length){await changeBox(list=>list.filter(entry=>now()-entry.at<=OUTBOX_KEEP_MS));await logTelegram({ok:false,kind:'send',message:`Bỏ ${old.length} tin quá hai ngày mà chưa gửi được.`});}
    if(token&&settings.telegramEnabled&&!settings.readOnlyMode)for(;;){
      const entry=(await readBox()).find(one=>!inFlight.has(one.id)&&(all||!(one.next>now())));
      if(!entry)break;
      const chatId=String(entry.chatId||settings.telegramChatId||'').trim();
      if(!chatId){await forget(entry.id);continue;}
      inFlight.add(entry.id);
      try{
        const late=now()-entry.at>LATE_MS&&!entry.noted?`<i>Tin soạn lúc ${clockText(entry.at)}, gửi muộn vì máy không tới được Telegram.</i>\n\n`:'';
        const out=await deliver(token,chatId,{...entry,parts:[late+entry.parts[0],...entry.parts.slice(1)]},left=>patchEntry(entry.id,{parts:left,noted:true}));
        // Câu trả lời của bot gửi được thì khỏi ghi nhật ký: hỏi vài câu là đẩy hết các dòng cần xem ra ngoài.
        if(out.ok){await forget(entry.id);sent++;if(entry.kind!=='answer')await logTelegram({ok:true,kind:entry.kind,message:out.blind?BLIND_TEXT:late?'Đã gửi (gửi muộn).':'Đã gửi.'});continue;}
        if(!out.retry){await forget(entry.id);await logTelegram({ok:false,kind:entry.kind,message:out.message});continue;}
        problem=out.message;if(!entry.tries)await logTelegram({ok:false,kind:entry.kind,message:`${out.message} Tin được giữ lại và tự gửi khi có đường tới Telegram.`});
        await patchEntry(entry.id,{tries:(entry.tries||0)+1,next:out.wait?now()+(out.wait+2)*1000:nextTry((entry.tries||0)+1),error:String(out.message).slice(0,300)});
        break;
      }finally{inFlight.delete(entry.id);}
    }
    await schedule();
    return {ok:!problem,sent,left:(await readBox()).length,message:problem};
  })().finally(()=>{flushing=null;});
  return flushing;
}
async function outboxStatus(){const list=await readBox();return {waiting:list.length,oldest:list.length?new Date(Math.min(...list.map(entry=>entry.at))).toISOString():null,error:list.find(entry=>entry.error)?.error||''};}
async function clearOutbox(){await changeBox(()=>[]);await schedule();}

/* ------------------------------------------------------------------ gửi tin --- */
/**
 * Gửi một tin (chuỗi, hoặc mảng các phần đã chia sẵn). Trả {ok, message, queued?, group?}.
 *   force   gửi thử: bỏ qua công tắc, không ghi sổ, không vào nhóm
 *   queue   false thì hỏng là thôi, không để lại gửi sau (câu trả lời cho người đang ngồi chờ)
 *   buttons hàng nút bấm dưới phần cuối · replyTo trả lời đúng tin nào · also xem changeBox
 */
async function sendTelegram(settings,text,opts={}){
  if(!opts.force&&!settings.telegramEnabled)return {ok:false,message:'Chưa bật gửi Telegram trong Cấu hình.'};
  const token=String(settings.telegramBotToken||'').trim();
  const chatId=String(opts.chatId||settings.telegramChatId||'').trim();
  if(!token||!chatId)return {ok:false,message:'Thiếu Bot Token hoặc Chat ID.'};
  const kind=opts.kind||'send',parts=Array.isArray(text)?text.filter(Boolean):chunkForTelegram(text),keep=opts.queue!==false&&!opts.force,count=parts.length;
  if(!count)return {ok:false,message:'Không có nội dung để gửi.'};
  const extra={...(opts.buttons?{buttons:opts.buttons}:{}),...(opts.replyTo?{replyTo:opts.replyTo}:{})};
  /** Gửi tới một nơi nhận, có ghi sổ. */
  const send=async(target,explicit,name,also)=>{
    const entry={id:newId(),at:now(),kind:name,chatId:explicit,parts,tries:0,next:now()+3*60_000,...extra};
    if(keep){inFlight.add(entry.id);await changeBox(list=>[...list,entry],also);}
    try{
      const out=await deliver(token,target,entry,left=>keep?patchEntry(entry.id,{parts:left}):null);
      if(keep){if(out.ok||!out.retry)await forget(entry.id);else{await patchEntry(entry.id,{parts:out.left,tries:1,next:out.wait?now()+(out.wait+2)*1000:nextTry(0),error:String(out.message).slice(0,300)});await schedule();}}
      return out;
    }finally{inFlight.delete(entry.id);}
  };
  // 4.22.0 — nhóm chat của phòng đấu thầu: tin NGHIỆP VỤ (gói mới, bản tin sáng, nhắc hạn, kế hoạch,
  // động thái đối thủ) được gửi thêm một bản vào nhóm. Tin riêng tư (link điện thoại, tệp sao lưu,
  // tin thử, cảnh báo hệ thống) và tin của bộ săn đã có nơi nhận riêng thì KHÔNG. Nhóm lỗi không làm
  // hỏng tin chính: chỉ ghi nhật ký để người dùng thấy.
  const group=safeChatId(settings.telegramGroupChatId),shared=Boolean(group&&!opts.chatId&&!opts.force&&group!==chatId&&GROUP_KINDS.has(kind));
  const out=await send(chatId,opts.chatId?String(opts.chatId):'',kind,opts.also);
  if(!out.ok){
    const queued=keep&&Boolean(out.retry),message=queued?`${out.message} Tin được giữ lại và tự gửi khi có đường tới Telegram.`:out.message;
    // Không tới được Telegram thì bản cho nhóm cũng chờ cùng, khỏi thử thêm một lần chắc chắn hỏng.
    if(queued&&shared)await changeBox(list=>[...list,{id:newId(),at:now(),kind:`${kind}-nhom`,chatId:group,parts,tries:1,next:nextTry(0),...extra}]);
    await logTelegram({ok:false,message,kind});
    return {ok:false,message,...(queued?{queued:true}:{}),...(out.reason?{reason:out.reason}:{})};
  }
  const message=out.blind?BLIND_TEXT:count>1?`Đã gửi (${count} tin nhắn).`:'Đã gửi.';
  await logTelegram({ok:true,message,kind});
  // Đường vừa thông: gửi nốt những tin còn nằm trong sổ, không bắt người đang chờ phải đợi.
  if(!opts.force)void readBox().then(list=>list.some(entry=>!inFlight.has(entry.id))?flush({all:true}):null).catch(()=>{});
  const done={ok:true,message,...(out.blind?{blind:true}:{}),ids:out.ids};
  if(shared){
    const also=await send(group,group,`${kind}-nhom`);
    await logTelegram(also.ok?{ok:true,message:'Đã gửi thêm vào nhóm.',kind:`${kind}-nhom`}:{ok:false,message:`Nhóm: ${also.message}`,kind:`${kind}-nhom`});
    return {...done,group:also.ok};
  }
  return done;
}

/**
 * Ghi tin vào sổ rồi gửi ở phía sau: người gọi (bộ săn, gói theo dõi, câu trả lời của bot) không phải chờ mạng, và tắt máy đúng lúc đó cũng không mất tin.
 * `also`: ghi cùng một lần với sổ chờ.
 */
async function postTelegram(settings,text,opts={}){
  if(!settings.telegramEnabled)return {ok:false,message:'Chưa bật gửi Telegram trong Cấu hình.'};
  const chatId=String(opts.chatId||settings.telegramChatId||'').trim(),kind=opts.kind||'send',parts=(Array.isArray(text)?text:chunkForTelegram(text)).filter(Boolean);
  if(!String(settings.telegramBotToken||'').trim()||!chatId)return {ok:false,message:'Thiếu Bot Token hoặc Chat ID.'};
  if(!parts.length)return {ok:false,message:'Không có nội dung để gửi.'};
  const group=safeChatId(settings.telegramGroupChatId),shared=Boolean(group&&!opts.chatId&&group!==chatId&&GROUP_KINDS.has(kind));
  const entry=(name,target)=>({id:newId(),at:now(),kind:name,chatId:target,parts,tries:0,next:0,...(opts.buttons?{buttons:opts.buttons}:{}),...(opts.replyTo?{replyTo:opts.replyTo}:{})});
  await changeBox(list=>[...list,entry(kind,opts.chatId?String(opts.chatId):''),...(shared?[entry(`${kind}-nhom`,group)]:[])],opts.also);
  // Đang có một đợt gửi dở thì đợt đó có thể đã đi qua chỗ này: xong thì ngó lại một lần.
  void flush({all:true}).then(async out=>{if(out.ok&&(await readBox()).some(one=>!one.tries&&!inFlight.has(one.id)))await flush({all:true});}).catch(()=>{});
  return {ok:true,queued:true,message:'Đã xếp vào hàng gửi Telegram.'};
}

/**
 * Gửi MỘT TỆP vào chat (4.22.0 — sao lưu tự động). Dùng biểu mẫu nhiều phần
 * (multipart/form-data): trình duyệt không phải "hỏi trước" (preflight) nên chạy được
 * cả trong bản Safari, nơi phần mềm là một trang web gọi sang api.telegram.org.
 *
 * 4.33.0 (gửi tệp báo cáo đánh giá, có tệp vài chục MB):
 *   opts.timeoutMs  chờ tối đa bao lâu; mặc định 120 giây như trước
 *   opts.quiet      không ghi nhật ký cho từng tệp: người gọi tự ghi một dòng cho cả gói
 * Gửi dồn bị Telegram bảo chờ (HTTP 429, tới 30 giây) thì chờ rồi gửi lại; nhóm đổi Chat ID thì gửi sang mã mới. Trả thêm `status` khi Telegram từ chối, `reason` khi hỏng vì đường truyền
 * (`slow`: hết giờ chờ mà chưa gửi xong).
 */
async function sendTelegramDocument(settings,file={},opts={}){
  const token=String(settings.telegramBotToken||'').trim();
  let chatId=String(opts.chatId||settings.telegramChatId||'').trim();
  if(!token||!chatId)return {ok:false,message:'Thiếu Bot Token hoặc Chat ID.'};
  const kind=opts.kind||'document',wait=Number(opts.timeoutMs)>0?Number(opts.timeoutMs):120_000;
  let out;
  for(let turn=0;;turn++){
    const stop=new AbortController();let late=false;const timer=setTimeout(()=>{late=true;stop.abort();},wait);
    try{
      const form=new FormData();
      form.append('chat_id',chatId);
      if(file.caption)form.append('caption',String(file.caption).slice(0,1000));
      if(opts.replyTo)form.append('reply_parameters',JSON.stringify({message_id:opts.replyTo,allow_sending_without_reply:true}));
      form.append('disable_content_type_detection','true');
      form.append('document',new Blob([file.bytes],{type:file.mime||'application/octet-stream'}),String(file.filename||'tep.bin').slice(0,120));
      const res=await fetchImpl(botUrl(token,'sendDocument'),{method:'POST',body:form,signal:stop.signal});
      out=verdict({httpOk:res.ok,status:res.status,data:await res.json().catch(()=>({}))});
    }catch(e){
      out=late?{ok:false,retry:true,network:true,reason:'slow',message:`Gửi tệp chưa xong sau ${Math.round(wait/1000)} giây: đường truyền lên Telegram chậm, hoặc bị ngắt giữa chừng.`}:await explain(token,e);
    }
    finally{clearTimeout(timer);}
    if(out.ok||turn>=2)break;
    if(out.moved){await moveChat(chatId,out.moved).catch(()=>{});chatId=out.moved;continue;}
    if(out.status===429&&out.wait>0&&out.wait<=30){await sleep((out.wait+1)*1000);continue;}
    break;
  }
  const message=!out.ok?out.message:out.blind?BLIND_TEXT:`Đã gửi tệp ${String(file.filename||'')}.`;
  if(!opts.quiet)await logTelegram({ok:out.ok,message,kind});
  return {ok:out.ok,message,...(out.blind?{blind:true}:{}),...(out.reason?{reason:out.reason}:{}),...(!out.ok&&out.status?{status:out.status}:{})};
}

/* ------------------------------------------------------------------ nối bot --- */
const BLIND_LINK={ok:false,blind:true,message:'Máy này gửi được tin cho Telegram, nhưng trình duyệt không cho đọc câu trả lời, nên lúc nối phải có thêm Chat ID.'};
const whyNot=out=>out.message===BLOCKED_TEXT?`${BLOCKED_TEXT} ${BLOCKED_WHY}`:out.message;
/** Chưa có bot vẫn thử được đường truyền: hỏi bằng một token không ai có. Telegram thật thì từ chối và nói lý do; tường lửa, trang đăng nhập Wi-Fi thì không nói gì như vậy. */
async function telegramPath(){
  const out=await ask('0','getMe',{},{timeoutMs:15_000});
  if(out.blind)return BLIND_LINK;
  return out.ok||out.description?{ok:true}:{ok:false,message:whyNot(out),...(out.reason?{reason:out.reason}:{})};
}
/** Bot là ai, và máy này có nói chuyện được với Telegram không. */
async function telegramWho(token){
  const t=String(token||'').trim();
  if(!t)return {ok:false,message:'Nhập Bot Token trước đã.'};
  const me=await ask(t,'getMe',{},{timeoutMs:15_000});
  if(me.blind)return BLIND_LINK;
  if(!me.ok)return {ok:false,message:whyNot(me),...(me.reason?{reason:me.reason}:{answered:true})};
  const username=me.result?.username||'';
  return {ok:true,username,botName:username?`@${username}`:'bot của bạn',name:me.result?.first_name||''};
}
/**
 * Dò Chat ID tự động: đọc các tin nhắn gần đây mà bot nhận được.
 * Người dùng chỉ cần nhắn một câu bất kỳ cho bot rồi bấm nút — đỡ phải đi
 * tìm @userinfobot và chép tay con số.
 */
async function telegramDetectChatId(token){
  const who=await telegramWho(token);
  if(!who.ok)return who;
  const upd=await ask(String(token).trim(),'getUpdates',{offset:-50,limit:50});
  if(!upd.ok)return {ok:false,botName:who.botName,username:who.username,message:upd.message,...(upd.reason?{reason:upd.reason}:{})};
  const seen=new Map();
  for(const update of Array.isArray(upd.result)?upd.result:[]){const chat=chatOf(update);if(chat)seen.set(chat.id,{...seen.get(chat.id),...chat});}
  const chats=[...seen.values()];
  if(!chats.length)return {ok:false,empty:true,botName:who.botName,username:who.username,
    message:`Chưa thấy tin nhắn nào. Mở Telegram, tìm ${who.botName}, bấm START và nhắn một câu bất kỳ, rồi bấm lại nút này.`};
  return {ok:true,botName:who.botName,username:who.username,chats};
}

async function dispatchOutbound(settings,text,opts={}){
  // External webhook delivery is not enabled in this release: arbitrary hosts
  // need separate permission and a verified receiving service. Keep the
  // existing user-configured Telegram channel; JSON signing stays local.
  if((await readSettings()).readOnlyMode)return {ok:false,message:'Đang khóa chỉnh sửa và tự động hóa.'};
  return sendTelegram(settings,text,opts);
}

async function pushTelegramMatches(settings,matches,run){
  if(!settings.telegramEnabled||settings.readOnlyMode)return;
  const list=matches||[];
  const partial=run?.status==='PARTIAL'||Boolean(run?.partial);
  const scopeNote=partial?'⚠️ <b>DỮ LIỆU CHƯA ĐẦY ĐỦ</b>: lượt quét bị giới hạn hoặc gián đoạn.':'';

  // Không có gói mới: chỉ nhắn khi người dùng bật "báo cả khi không có gì mới",
  // để biết hệ thống vẫn sống chứ không phải đã chết âm thầm.
  const hunt=(run?.huntId?((await getState()).hunts||[]).find(h=>h.id===run.huntId):null);
  if(hunt&&!hunt.telegram)return;
  const chatId=safeChatId(hunt?.telegramChatId),name=hunt?.name?escapeHtml(hunt.name):'Giáo Sư Cùi Bắp',when=`<i>${clockText(now())}</i>`;
  if(!list.length){
    if(!settings.telegramDailySummary)return;
    await dispatchOutbound(settings,
      [`📡 <b>${name}</b>`,when,`${partial?'Đã quét một phần':'Đã quét xong'}, <b>không có gói mới</b> đạt ngưỡng.`,scopeNote,
      `Tổng cộng đã nhận ${Number(run?.captured||0)} bản ghi từ e-GP.`].filter(Boolean).join('\n'),
      {kind:'summary',chatId});
    return;
  }

  const amended=list.filter(t=>t.alertKind==='amendment').length,shown=[...list].sort((a,b)=>Number(b.score||0)-Number(a.score||0)).slice(0,25);
  const head=[`📡 <b>${name}</b>: ${list.length} gói mới đạt ngưỡng${amended?` · ${amended} gói theo dõi vừa điều chỉnh/gia hạn`:''}`,when,scopeNote].filter(Boolean).join('\n');
  const parts=joinBlocks([head,...shown.map((t,i)=>telegramTenderLine(t,{index:i+1,now:now()})),list.length>25?`Còn ${list.length-25} gói nữa, xem trong phần mềm.`:'']);
  await dispatchOutbound(settings,parts,{kind:'matches',chatId});
}

return {logTelegram,callTelegram,ask,sendTelegram,postTelegram,sendTelegramDocument,telegramPath,telegramWho,telegramDetectChatId,dispatchOutbound,pushTelegramMatches,flush,outboxStatus,clearOutbox};
}
