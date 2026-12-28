import { isEgpUrl } from './egp-host.js';
import { foldText, cleanText, parseDate, VN_UTC_OFFSET_HOURS } from './core.js';
import { codesForProvinceName, recordCodes } from './area-match.js';
import { parseInvestorFilter } from './investor-filter.js';
import { expandShortForms, hasShortForm } from './unit-words.js';

const array = v => Array.isArray(v) ? v : [];
const unique = v => [...new Set(v.filter(Boolean))];
export const directoryFold = v => foldText(v).replace(/([a-z])(\d)/g,'$1 $2').replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
export const provinceIdentity = v => directoryFold(v).replace(/^(?:tinh|thanh pho|tp)\s+/,'');
/** Use current legal labels for display while keeping portal numeric identities
 * and legacy names untouched in the area catalog used for filtering. */
export function directoryProvinceNames(names=[],data={}) {
  const current=new Map(array(data.provinces).map(name=>[provinceIdentity(name),name]));
  return unique(array(names).map(name=>current.get(provinceIdentity(name))||name));
}
const legalKey = v => directoryFold(v).replace(/\b(?:tinh|thanh pho)\b/g,'').replace(/\s+/g,' ').trim();
const resolveKey = legalKey;
const scopedLegalKey = (name,province) => legalKey(name).replace(/\bbqlda\b/g,'ban quan ly du an').replace(/\bqlda\b/g,'quan ly du an').replace(/\bdtxd\b/g,'dau tu xay dung').replace(new RegExp(' '+provinceIdentity(province)+'$'),'');
export const isEgpOrganizationCode = v => /^vn(?:[a-z]\w{5,}|\d{8,}(?:-\d+)?)$/i.test(String(v||''));
const safeSource = v => {try {const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:'';}catch{return '';}};
const scopeNames = v => String(v||'').split(/[,;\n]+/).map(provinceIdentity).filter(Boolean);

/** A newspaper report is not a government document: say which one the
 * evidence is, so a press sighting is never shown as "official". */
const PRESS_LABELS={'bidding-newspaper':'Theo Báo Đấu thầu',newspaper:'Theo báo chí'};
const sourceLabel = source => PRESS_LABELS[source?.kind]||'Nguồn chính thức';
/** People type "Ban QLDA …" or "Ban QLDA ĐTXD …". Derive those forms from the
 * legal name instead of storing them with every record. */
const shortNames = name => /^ban quản lý dự án\s/iu.test(name)
  ? [name.replace(/^ban quản lý dự án đầu tư xây dựng/iu,'Ban QLDA ĐTXD'),name.replace(/^ban quản lý dự án/iu,'Ban QLDA')].filter(short=>short!==name) : [];
/** Suggestion order: boards that serve the whole province first, then the
 * ministry's boards that invest there, then regional, subordinate and
 * single-purpose boards (a province can have dozens), then commune-level boards
 * (xã, phường, đặc khu), and old names last. Some boards do not say which they
 * are: "… xây dựng Tô Châu" belongs to a ward (the record says so), "… xây dựng
 * Buôn Hồ" to a former district (named after a place only). */
export const isCommuneBoard = entry => entry?.organizationLevel==='commune-board'||/(?:^|\s)(?:xã|phường|đặc khu)\s/iu.test(String(entry?.name||''));
const REGIONAL_NAME=/dự án(?: đầu tư xây dựng)?(?: và phát triển quỹ đất)? khu vực(?:\s|$)/iu;
const PROVINCE_WIDE_NAME=/công trình|\ssố\s+\d/iu;
const OBSERVED_RANK={so:2.2,xa:3,congty:3.2,trungtam:3.4,yte:3.6,truong:3.8,khac:3.9};
const boardRank = entry => {
  const name=String(entry?.name||''), level=entry?.organizationLevel;
  if(entry?.former)return 4;
  // 4.36.0 — đơn vị học từ e-GP mà máy chỉ gặp hồ sơ trước 01/07/2025, hoặc tên còn mang cấp huyện: sau cùng.
  if(entry?.status==='observed'){
    if(entry.stale||entry.group==='huyen')return 5;
    // Ban quản lý thì xếp như Ban trong danh mục; còn lại theo nhóm: sở ngành, xã phường, doanh nghiệp, rồi các đơn vị sự nghiệp.
    if(entry.group&&entry.group!=='ban')return OBSERVED_RANK[entry.group]??3.9;
  }
  if(level==='ministry-board')return 1;
  if(isCommuneBoard(entry))return 3;
  if(['subordinate-board','specialized-board'].includes(level)||REGIONAL_NAME.test(name))return 2;
  return PROVINCE_WIDE_NAME.test(name)||directoryFold(name).includes(provinceIdentity(entry?.provinceName))?0:2;
};
/** A ministry's board (Ban Quản lý Đầu tư và Xây dựng Thủy lợi 7) invests in
 * several provinces. Its record names the ministry (authority) and the provinces
 * it serves instead of one provinceName. */
const placeOf = raw => cleanText(raw?.provinceName||raw?.authority);
const servedBy = raw => array(raw?.servesProvinces).map(cleanText).filter(Boolean);
export const placesOf = entry => {const serves=servedBy(entry);return unique((serves.length?serves:[entry?.provinceName]).map(provinceIdentity));};
const coversProvince = (entry,province) => placesOf(entry).includes(provinceIdentity(province));
/** A reorganised board keeps its old name on everything it posted before the
 * change. It stays selectable for that, never as a current organisation. */
const formerDate = raw => {
  const since=/^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(String(raw?.supersededFrom||''));
  return since?(since[3]?`${since[3]}/${since[2]}/${since[1]}`:`tháng ${since[2]}/${since[1]}`):'';
};

/** e-GP keeps the name a board had when each file was posted: "… tỉnh Đồng Nai"
 * before the province became a city, "… thành phố Đồng Nai" or "TP. Đồng Nai"
 * after it. A name query needs EVERY chosen word in the record, so the level
 * word before the province's own name is left out; the province name stays. */
const LEVEL_WORDS=[['tinh'],['thanh','pho'],['tp']];
export const portalSearchName = (name,provinceName) => {
  const parts=cleanText(name).split(' '),folded=parts.map(directoryFold),province=provinceIdentity(provinceName).split(' '),drop=new Set();
  folded.forEach((_,at)=>{for(const level of LEVEL_WORDS)
    if([...level,...province].every((word,i)=>folded[at+i]===word))level.forEach((_,i)=>drop.add(at+i));});
  return parts.filter((_,i)=>!drop.has(i)).join(' ');
};
/** In "thay cho …" / "thay bằng …": the everyday name, so the line stays short on a phone. */
const briefName = name => shortNames(name)[0]||name.replace(/^Ban Quản lý Đầu tư và Xây dựng (?=Thủy lợi \d)/u,'Ban ');

/** Official existence and an e-GP identity are separate evidence. A tax number
 * in a government PDF is never promoted into a portal code. */
export function officialDirectoryEntries(data={}) {
  // A board lists the names it took over in formerNames, so an old name can
  // say who replaced it and the current board can say what it replaced.
  const records=[...array(data.entries),...array(data.ministryBoards)];
  const nameKeyOf=(name,province)=>provinceIdentity(province)+'|'+legalKey(name), heirs=new Map();
  for(const raw of records)if(!formerDate(raw))for(const old of array(raw.formerNames)){
    const key=nameKeyOf(old,placeOf(raw));
    heirs.set(key,[...(heirs.get(key)||[]),cleanText(raw.name||raw.legalName)]);
  }
  return records.flatMap(raw=>{
    const name=cleanText(raw.name||raw.legalName), provinceName=placeOf(raw), serves=servedBy(raw);
    const sources=array(raw.sources).map(s=>({...s,url:safeSource(s.url)})).filter(s=>s.url);
    if(!name||!provinceName||!sources.length||[raw.status,raw.legalState].some(s=>['inactive','dissolved','superseded','unverified','proposal','needs-verification','needs-review','uncertain'].includes(s)))return [];
    const proof=raw.egpProof, candidateCode=String(raw.eGpCode||raw.egpCode||'');
    const proofBound=isEgpOrganizationCode(candidateCode)&&isEgpUrl(proof?.sourceUrl)
      && proof.reference && proof.codeAtSource?.toLowerCase()===candidateCode.toLowerCase()
      && coversProvince({provinceName,servesProvinces:serves},proof.provinceName)
      && scopedLegalKey(proof.nameAtSource,proof.provinceName)===scopedLegalKey(name,proof.provinceName);
    const eGpCode=proofBound?candidateCode:'';
    const desiredDate=raw.evidenceDate||raw.sourceDate||'';
    const primary=sources.find(s=>s.date===desiredDate)||sources[0];
    const date=primary.date||desiredDate;
    const provinceAliases=unique((serves.length?serves:[provinceName]).flatMap(province=>[province,provinceIdentity(province),...codesForProvinceName(province)]));
    const former=formerDate(raw), heir=former?unique(heirs.get(nameKeyOf(name,provinceName))||[]):[];
    const replaced=former?[]:unique(array(raw.formerNames).map(cleanText)).filter(old=>legalKey(old)!==legalKey(name));
    const searchName=cleanText(raw.searchName);
    return [{...raw,id:raw.id||`official:${provinceIdentity(provinceName)}:${legalKey(name)}`,kind:'organization',name,provinceName,provinceAliases,
      aliases:unique([...array(raw.aliases).map(cleanText),...shortNames(name)]),sources,status:'official',sourceUrl:primary.url,sourceDate:date,
      checkedAt:raw.verifiedAt||raw.reviewedAt||raw.checkedAt||data.checkedAt||'',eGpCode,queryValue:eGpCode||portalSearchName(name,provinceName),
      ...(searchName?{searchName}:{}),...(former?{former:true}:{}),
      evidenceLabel:former?`Tên cũ · ${heir.length===1?`từ ${former} thay bằng ${briefName(heir[0])}`:`đã tổ chức lại từ ${former}`} · chỉ để tìm hồ sơ đăng dưới tên này${eGpCode?' · mã e-GP đã đối chiếu':''}`
        :`${sourceLabel(primary)}${date?' · '+date:''}${replaced.length?` · thay cho ${replaced.slice(0,2).map(briefName).join(' và ')}${replaced.length>2?` và ${replaced.length-2} Ban khác`:''}`:''}${eGpCode?' · mã e-GP đã đối chiếu':' · tìm theo tên; chưa xác nhận mã e-GP'}`}];
  });
}

/* ---------------------------------------------------------------------------
 *  TÊN ĐƠN VỊ THEO HỒ SƠ MỚI NHẤT (4.36.0)
 *
 *  e-GP giữ nguyên tên đơn vị lúc đăng từng hồ sơ, nên một mã có thể mang nhiều tên: đổi tên doanh nghiệp, sắp xếp lại sau 01/07/2025.
 *  Trước 4.36.0 tên được chọn theo THỨ TỰ NẠP: trong một lượt tra, e-GP trả hồ sơ mới trước nên tên của hồ sơ CŨ NHẤT lại thắng, và
 *  đơn vị đã đổi tên vẫn hiện tên cũ. Nay tên là tên trên hồ sơ có ngày đăng MỚI NHẤT; các tên khác giữ lại làm "trước đây" để gõ
 *  tên cũ vẫn ra. Hồ sơ không đọc được ngày thì không được thay tên của hồ sơ có ngày.
 * ------------------------------------------------------------------------- */
/** Mốc sắp xếp đơn vị hành chính. Hồ sơ đăng từ ngày này mang tên đơn vị sau sáp nhập. */
export const MERGER_DAY='2025-07-01';
const NAMES_KEPT=8;
/** Ngày theo giờ Việt Nam (YYYY-MM-DD) của một mốc thời gian e-GP ghi; không đọc được thì chuỗi rỗng. */
export const recordDay = value => {
  // Trước năm 2000 chưa có đấu thầu qua mạng: ngày như 01/01/1970 là mốc 0 của máy tính, tức là hồ sơ không ghi ngày.
  const sane=day=>day>='2000-01-01'?day:'';
  if(typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value))return sane(value);
  const iso=parseDate(value),at=iso?Date.parse(iso):NaN;
  return Number.isFinite(at)?sane(new Date(at+VN_UTC_OFFSET_HOURS*3600000).toISOString().slice(0,10)):'';
};
/** Ngày ĐĂNG của hồ sơ, là lúc tên đơn vị được ghi vào hồ sơ. Gói đã có kết quả không ghi ngày đăng thông báo thì lấy ngày đóng, mở thầu:
 *  ngày đăng kết quả đến sau nhiều tuần, lấy nó là gán tên cũ cho một ngày mới hơn thật. */
const RECORD_DATE_FIELDS=['publicDate','publishDate','createdDate','bidCloseDate','closeDate','bidOpenDate','decisionDate','publicDateKqlcnt'];
export const recordDayOf = row => {for(const field of RECORD_DATE_FIELDS){const day=recordDay(row?.[field]);if(day)return day;}return '';};
const dayOfEntry = raw => recordDay(raw?.egpProof?.recordDate)||recordDay(raw?.egpProof?.recordDecisionDate);
const monthText = day => day?`${day.slice(5,7)}/${day.slice(0,4)}`:'';
const sameName = (a,b) => directoryFold(a)===directoryFold(b);
/** Các tên một mã đã mang, mới nhất trước: [tên, ngày hồ sơ gần nhất mang tên đó]. Tên không rõ ngày xếp sau cùng. */
function namesOfEntry(raw) {
  const out=[];
  const add=(name,day)=>{
    const text=cleanText(name);if(!text)return;
    const had=out.find(pair=>sameName(pair[0],text));
    if(!had)out.push([text,day||'']);
    else if((day||'')>had[1]){had[0]=text;had[1]=day;}
  };
  add(raw?.name,dayOfEntry(raw));
  for(const pair of array(raw?.nameDays))if(Array.isArray(pair))add(pair[0],recordDay(pair[1]));
  // Bản lưu cũ xếp tên gọi khác cũ trước, mới sau; ở đây mới trước.
  for(const name of [...array(raw?.aliases)].reverse())add(name,'');
  return out;
}
/** Nhóm đơn vị, đoán từ tên: để người dùng thấy lượt quét đã gom được những loại chủ đầu tư nào. Chỉ là nhãn, không dùng để lọc hồ sơ.
 *  Cấp huyện đã bỏ từ 01/07/2025, nên tên còn chữ huyện, thị xã, quận là tên trước sáp nhập. "Thành phố" thì không đoán: có thành phố
 *  thuộc tỉnh (đã bỏ) và thành phố trực thuộc trung ương (còn). */
const UNIT_HEAD='(?:uy ban nhan dan|ubnd|hoi dong nhan dan|hdnd|van phong [a-z ]{2,40}?|phong [a-z ]{2,50}?|ban quan ly [a-z ]{0,70}?|ban qlda[a-z ]{0,70}?|bqlda[a-z ]{0,70}?|trung tam [a-z ]{2,70}?|doi [a-z ]{2,50}?|huyen uy|quan uy|thi uy)';
const DISTRICT=new RegExp(`^${UNIT_HEAD} ?(?:huyen|thi xa|quan(?! (?:su|doi|khu|y|chung|doan|nhan|dan|cang|trac|ly) )) `);
const COMMUNE=new RegExp(`^${UNIT_HEAD} (?<!thi )(?:xa|phuong|dac khu|thi tran) `);
const GROUPS=[
  ['ban','Ban quản lý dự án',text=>/^(?:ban quan ly|ban qlda|bqlda|ban ql) /.test(text)&&!DISTRICT.test(text)],
  ['xa','UBND và đơn vị cấp xã, phường, đặc khu',text=>COMMUNE.test(text)],
  ['huyen','Đơn vị cấp huyện (tên trước sáp nhập)',text=>DISTRICT.test(text)||/^(?:huyen uy|quan uy|thi uy) /.test(text)],
  ['truong','Trường học',text=>/^(?:truong|nha tre|dai hoc|hoc vien) /.test(text)],
  ['yte','Đơn vị y tế',text=>/^(?:benh vien|trung tam y te|tram y te|trung tam kiem soat benh tat|trung tam cap cuu|trung tam giam dinh|trung tam phap y|phong kham) /.test(text)],
  ['congty','Doanh nghiệp',text=>/(?:^| )(?:cong ty|tong cong ty|tap doan|doanh nghiep|hop tac xa|ngan hang|chi nhanh)(?: |$)/.test(text)],
  ['so','Sở, ngành, UBND tỉnh và đơn vị trực thuộc',text=>/^(?:so|chi cuc|cuc|van phong|ban|thanh tra|uy ban nhan dan|ubnd|hoi dong nhan dan|hdnd|vien kiem sat|toa an|cong an|bo chi huy|kho bac|bao hiem xa hoi|thi hanh an|tinh uy|thanh uy|dang uy|uy ban mat tran|mat tran|hoi|lien hiep|lien minh|tinh doan|thanh doan|dai phat thanh|bao|phong) /.test(text)],
  ['trungtam','Trung tâm, đơn vị sự nghiệp khác',text=>/^(?:trung tam|vuon quoc gia|khu bao ton|bao tang|thu vien|nha hat|doan|quy|dai|tram|hat|doi) /.test(text)]
];
export const OWNER_GROUP_LABEL=Object.freeze(Object.fromEntries([...GROUPS.map(([key,label])=>[key,label]),['khac','Đơn vị khác']]));
export const OWNER_GROUP_ORDER=Object.freeze([...GROUPS.map(([key])=>key),'khac']);
/** Tên ngắn của nhóm, dùng trong câu đếm: "13 xã, phường; 2 Ban quản lý dự án; 2 sở, ngành". */
export const OWNER_GROUP_SHORT=Object.freeze({ban:'Ban quản lý dự án',xa:'xã, phường',huyen:'đơn vị cấp huyện cũ',truong:'trường học',yte:'đơn vị y tế',congty:'doanh nghiệp',so:'sở, ngành',trungtam:'trung tâm, đơn vị sự nghiệp',khac:'đơn vị khác'});
export function ownerGroup(name) {
  const text=directoryFold(name)+' ';
  for(const [key,,fits] of GROUPS)if(fits(text))return key;
  return 'khac';
}
/** Đơn vị máy chỉ gặp trong hồ sơ đăng trước ngày sắp xếp: có thể đã giải thể hoặc đổi tên, nên xếp sau và ghi rõ. */
export const isStaleOwner = entry => entry?.status==='observed'&&Boolean(entry.lastRecordAt)&&entry.lastRecordAt<MERGER_DAY;
/** Câu ghi dưới một đơn vị học từ hồ sơ e-GP. Luôn nói rõ đây chưa phải xác nhận pháp lý. Tên không rõ ngày thì chỉ gọi là "tên khác",
 *  không dám nói là tên cũ. */
function observedLabel(entry) {
  const last=entry.lastRecordAt||'',rest=array(entry.nameDays).slice(1).filter(pair=>Array.isArray(pair)&&pair[0]),dated=rest.find(pair=>pair[1]);
  const when=!last?'chưa rõ ngày hồ sơ':last<MERGER_DAY?`hồ sơ gần nhất ${monthText(last)}, trước sáp nhập`:`hồ sơ gần nhất ${monthText(last)}`;
  const other=dated?` · trước đây: ${dated[0]}`:rest.length?` · tên khác trên e-GP: ${rest[0][0]}`:'';
  return `Tên và mã theo hồ sơ e-GP · ${when}${other} · chưa xác nhận tình trạng pháp lý hiện tại`;
}

/** Pair each name with its own code only. Project geography means observed
 * participation in that province, not the registered address of the entity. */
export function observationsFromRows(rows, areas={}, seenAt=new Date().toISOString()) {
  const out=[];
  for(const row of array(rows)){
    const codes=recordCodes(row);
    const provincials=array(areas.provinces).filter(p=>codes.includes(String(p.code)));
    const named=array(row.locations).map(p=>p?.provName||p?.provinceName).filter(Boolean);
    // A name/code contradiction must not create suggestions in both provinces.
    // Prefer explicit numeric geography and require the names to agree with it.
    if(codes.length&&named.some(name=>!codesForProvinceName(name,areas).some(code=>codes.includes(String(code)))))continue;
    const names=unique(provincials.map(p=>p.name).concat(named).filter(Boolean));
    const sourceUrl=safeSource(row.detailUrl||row.sourcePageUrl);
    const reference=cleanText(row.notifyNo||row.planNo);
    if(!isEgpUrl(sourceUrl)||!reference||!names.length)continue;
    for(const [codeField,nameField] of [['investorCode','investorName'],['procuringEntityCode','procuringEntityName']]){
      const eGpCode=cleanText(row[codeField]),name=typeof row[nameField]==='string'?cleanText(row[nameField]):'';
      if(!isEgpOrganizationCode(eGpCode)||!name)continue;
      const recordDate=recordDayOf(row);
      for(const provinceName of names){
        const entry={id:`observed:${provinceIdentity(provinceName)}:${eGpCode.toLowerCase()}`,kind:'organization',name,eGpCode,provinceName,
          provinceAliases:unique([provinceName,provinceIdentity(provinceName),...codesForProvinceName(provinceName)]),aliases:[],status:'observed',queryValue:eGpCode,
          checkedAt:seenAt,sourceDate:seenAt.slice(0,10),sourceUrl,
          egpProof:{sourceUrl,reference,version:String(row.version||row.notifyVersion||'00'),nameAtSource:name,codeAtSource:eGpCode,provinceName,codeField,seenAt,recordDecisionDate:row.decisionDate||row.publicDate||'',recordDate},
          nameDays:[[name,recordDate]],firstRecordAt:recordDate,lastRecordAt:recordDate,group:ownerGroup(name)};
        out.push({...entry,evidenceLabel:observedLabel(entry)});
      }
    }
  }
  return out;
}

/** Gộp hai lần gặp cùng một mã ở cùng một tỉnh. Tên, bằng chứng lấy của hồ sơ có ngày đăng mới hơn; cùng ngày (hoặc đều không rõ ngày)
 *  thì lấy lần máy gặp sau; vẫn bằng nhau thì giữ bản đã có, là bản e-GP xếp trước. */
function joinObservations(prior, raw) {
  const a=dayOfEntry(prior),b=dayOfEntry(raw);
  const newer=b>a||(b===a&&String(raw.checkedAt||'')>String(prior.checkedAt||''));
  const lead=newer?raw:prior,names=[];
  for(const [name,day] of [...namesOfEntry(lead),...namesOfEntry(newer?prior:raw)]){
    const had=names.find(pair=>sameName(pair[0],name));
    if(!had)names.push([name,day]);else if(day>had[1])had[1]=day;
  }
  // Tên đang dùng đứng đầu; các tên còn lại xếp theo ngày, mới trước, không rõ ngày sau cùng.
  const rest=names.slice(1).sort((x,y)=>(y[1]||'').localeCompare(x[1]||'')).slice(0,NAMES_KEPT-1);
  // Ngày hồ sơ đầu và hồ sơ gần nhất: chỉ tính khi ít nhất một bên là hồ sơ có ghi ngày (từ 4.36.0). Khi đó ngày của hồ sơ mà bản lưu cũ còn
  // giữ cũng được tính, vì đó là một hồ sơ thật; hai bản lưu cũ gộp với nhau thì vẫn là chưa rõ.
  const known=[prior.firstRecordAt,raw.firstRecordAt,prior.lastRecordAt,raw.lastRecordAt].map(recordDay).filter(Boolean);
  const days=known.length?[...known,a,b,...names.map(pair=>pair[1])].map(recordDay).filter(Boolean).sort():[];
  const checkedAt=String(raw.checkedAt||'')>String(prior.checkedAt||'')?raw.checkedAt:prior.checkedAt;
  return {...lead,checkedAt,sourceDate:String(checkedAt||'').slice(0,10),nameDays:[names[0],...rest],
    // Tên gọi khác xếp cũ trước, mới sau: tên vừa bị thay nằm cuối.
    aliases:rest.map(pair=>pair[0]).reverse(),firstRecordAt:days[0]||'',lastRecordAt:days.at(-1)||''};
}
export function mergeDirectoryObservations(old=[], fresh=[]) {
  const map=new Map();
  for(const raw of [...array(old),...array(fresh)]){
    const proof=raw?.egpProof;
    if(raw?.status!=='observed'||!isEgpOrganizationCode(raw.eGpCode)||!raw.name||!raw.provinceName
      ||!isEgpUrl(safeSource(proof?.sourceUrl))||!proof.reference
      ||String(proof.codeAtSource||'').toLowerCase()!==String(raw.eGpCode).toLowerCase()
      ||provinceIdentity(proof.provinceName)!==provinceIdentity(raw.provinceName)
      ||scopedLegalKey(proof.nameAtSource,raw.provinceName)!==scopedLegalKey(raw.name,raw.provinceName))continue;
    const id=`observed:${provinceIdentity(raw.provinceName)}:${String(raw.eGpCode).toLowerCase()}`, prior=map.get(id);
    const names=namesOfEntry(raw),tracked=Array.isArray(raw.nameDays);
    // Bản lưu từ trước 4.36.0 chỉ giữ hồ sơ nạp sau cùng, thường là hồ sơ CŨ NHẤT của lượt tra, và không ghi ngày cho từng tên. Ngày của hồ sơ đó
    // vẫn dùng để so tên nào mới hơn, nhưng KHÔNG được coi là ngày hồ sơ gần nhất: máy đã gặp hồ sơ mới hơn mà không ghi ngày. Coi nó là hồ sơ gần
    // nhất thì đơn vị đang hoạt động bị ghi "trước sáp nhập" và bị đẩy xuống cuối danh sách ngay sau khi nâng cấp.
    const one={...raw,id,nameDays:names.slice(0,NAMES_KEPT),aliases:names.slice(1,NAMES_KEPT).map(pair=>pair[0]).reverse(),
      firstRecordAt:tracked?recordDay(raw.firstRecordAt):'',lastRecordAt:tracked?recordDay(raw.lastRecordAt):''};
    map.set(id,prior?joinObservations(prior,one):one);
  }
  return [...map.values()].map(entry=>({...entry,group:ownerGroup(entry.name),evidenceLabel:observedLabel(entry)}))
    .sort((a,b)=>String(b.checkedAt).localeCompare(String(a.checkedAt))).slice(0,10000);
}

/** Index once after an ingest. Never scan the warehouse or call e-GP per key. */
export function createOrganizationDirectory(data={}, observations=[]) {
  const official=officialDirectoryEntries(data), observed=mergeDirectoryObservations([],observations);
  // Look organizations up by province and name. Comparing every board with every
  // organization seen on e-GP took seconds per ingest once the directory had
  // hundreds of boards, and on Safari that work blocks the page.
  const placeKey=(name,province)=>province+'|'+scopedLegalKey(name,province), seen=new Map();
  observed.forEach((o,order)=>{
    const key=placeKey(o.name,provinceIdentity(o.provinceName));
    if(!seen.has(key))seen.set(key,[]);seen.get(key).push({o,order});
  });
  const seenAs=entry=>placesOf(entry).flatMap(province=>seen.get(placeKey(entry.name,province))||[]).sort((a,b)=>a.order-b.order).map(({o})=>o);
  const consumed=new Set(), entries=official.map(entry=>{
    // A successor's former name is not proof that the former organization's
    // code now belongs to it. Only a current full name links the two sources.
    const matches=seenAs(entry);
    // Older project history cannot displace a more recent bound identity.
    const seedDate=entry.egpProof?.recordDecisionDate||'';
    const relevant=entry.eGpCode?matches.filter(o=>!seedDate||!o.egpProof?.recordDecisionDate||String(o.egpProof.recordDecisionDate)>=String(seedDate)):matches;
    const codes=unique([entry.eGpCode,...relevant.map(o=>o.eGpCode)].filter(Boolean).map(code=>code.toLowerCase()));
    if(codes.length>1)return {...entry,eGpCode:'',queryValue:portalSearchName(entry.name,entry.provinceName),codeConflict:true,evidenceLabel:entry.evidenceLabel.replace(/mã e-GP đã đối chiếu|tìm theo tên; chưa xác nhận mã e-GP/,'nhiều mã e-GP cần đối chiếu · tìm theo tên')};
    if(entry.eGpCode||codes.length!==1)return {...entry,codeConflict:Boolean(entry.codeConflict)};
    const latest=matches[0];matches.forEach(o=>consumed.add(o.id));
    return {...entry,eGpCode:latest.eGpCode,queryValue:latest.eGpCode,egpProof:latest.egpProof,evidenceLabel:entry.evidenceLabel.replace('tìm theo tên; chưa xác nhận mã e-GP','mã e-GP đã đối chiếu')};
  }).concat(observed.filter(o=>!consumed.has(o.id)).map(o=>isStaleOwner(o)?{...o,stale:true}:o));
  const indexed=entries.map(entry=>{
    const province=provinceIdentity(entry.provinceName),labels=unique([entry.name,...array(entry.aliases),entry.eGpCode].map(resolveKey));
    const qualified=unique(labels.concat(labels.map(label=>label+' '+province)));
    // Typing an old name also suggests the board that took it over. Suggestion
    // only: an exact old name still resolves to the old-name record.
    const findable=unique(qualified.concat(array(entry.formerNames).map(name=>resolveKey(name)+' '+province),servedBy(entry).map(place=>labels[0]+' '+provinceIdentity(place))));
    const words=findable.map(l=>l.split(' '));
    // 4.37.0 — tên có chữ viết tắt ("TNHH MTV", "Ban QLDA") được đọc thêm ra đủ chữ, để gõ kiểu nào cũng gặp. Chữ gốc vẫn giữ: gõ dở "tnh" vẫn khớp "tnhh".
    const wide=words.filter(hasShortForm).map(list=>[...new Set([...list,...expandShortForms(list)])]);
    return {entry,labels:qualified,words,wide,province,rank:boardRank(entry)};
  });
  const provinceIndex=new Map();
  for(const item of indexed)for(const key of unique([item.province,...array(item.entry.provinceAliases).map(provinceIdentity)])){
    if(!provinceIndex.has(key))provinceIndex.set(key,[]);provinceIndex.get(key).push(item);
  }
  const scoped=provinces=>!provinces.length?indexed:[...new Set(provinces.flatMap(p=>provinceIndex.get(p)||[]))];
  const inScope=(item,provinces)=>!provinces.length||provinces.some(p=>item.province===p||array(item.entry.provinceAliases).map(provinceIdentity).includes(p));
  function search({province='',query='',limit=20,officialOnly=false}={}) {
    const provinces=scopeNames(province),q=resolveKey(query),tokens=q.split(' ').filter(Boolean),candidates=scoped(provinces);
    // 4.37.0 — chữ viết tắt trong câu gõ ("cty", "ubnd", "qlda") đọc ra đủ chữ. Khớp kiểu này xếp sau khớp đúng chữ đã gõ.
    const spelled=expandShortForms(tokens),typedShort=spelled.length!==tokens.length;
    const covers=(lists,wanted)=>lists.some(words=>wanted.every(t=>words.some(w=>w.startsWith(t))));
    // Where all of a province's own boards are regional (Quảng Ninh, Phú Thọ),
    // they still come before the ministry's board.
    const provinceWide=candidates.some(i=>i.rank===0&&i.entry.status==='official'),rankIn=i=>i.rank===1&&!provinceWide?2.5:i.rank;
    const ranked=candidates.filter(i=>(!officialOnly||i.entry.status==='official')).map(i=>{
      const labels=i.labels;
      const score=!q?1:labels.some(l=>l===q)?100:labels.some(l=>l.startsWith(q))?80:covers(i.words,tokens)?50
        :(typedShort&&covers(i.words,spelled))||(i.wide.length&&covers(i.wide,spelled))?40:0;
      return {entry:i.entry,score,rank:rankIn(i)};
    }).filter(i=>i.score).sort((a,b)=>b.score-a.score||(a.entry.status==='official'?0:1)-(b.entry.status==='official'?0:1)||a.rank-b.rank||a.entry.name.localeCompare(b.entry.name,'vi'));
    const total=ranked.length, count=Math.min(Math.max(Number(limit)||20,1),500);
    const officialCount=candidates.filter(i=>i.entry.status==='official').length,observedCount=candidates.filter(i=>i.entry.status==='observed').length;
    return {ok:true,entries:ranked.slice(0,count).map(i=>i.entry),total,coverage:{officialCount,observedCount,
      checkedAt:data.checkedAt||'',text:`${officialCount} đơn vị có nguồn trong danh mục (văn bản chính thức hoặc tin báo chí)${data.checkedAt?' · rà soát '+data.checkedAt:''}${observedCount?`, và ${observedCount} đơn vị máy đã gặp trong hồ sơ e-GP`:''}. Danh mục không thay thế xác nhận pháp lý; mã e-GP được ghi riêng khi có hồ sơ đối chiếu.`}};
  }
  function resolve(value,province='') {
    const parsed=parseInvestorFilter(value);if(!parsed.ok)return parsed;
    const provinces=scopeNames(province),resolved=[],substitutions=[];
    for(const term of parsed.terms){
      const q=resolveKey(term);
      // Free geographic fragments (e.g. Đức Trọng) keep their original OR
      // semantics. Only exact complete names or explicitly curated aliases
      // resolve; fuzzy suggestions require a human selection.
      const matches=scoped(provinces).filter(i=>i.entry.status==='official'&&i.labels.includes(q));
      // With the province fixed, a curated searchName drops words that e-GP
      // does not print for this board; without a province it would be too broad.
      const values=unique(matches.map(({entry})=>!entry.eGpCode&&entry.searchName&&provinces.length?entry.searchName:entry.queryValue));
      if(unique(matches.map(i=>i.entry.id)).length>1)return {ok:false,error:'ambiguous-directory',message:`Tên “${term}” khớp nhiều đơn vị. Chọn tỉnh và một đơn vị trong danh sách gợi ý.`};
      if(matches.some(i=>i.entry.codeConflict))return {ok:false,error:'ambiguous-directory-code',message:`Đơn vị “${term}” có nhiều mã e-GP cần đối chiếu. Chọn mã cụ thể từ hồ sơ nguồn trong danh sách gợi ý.`};
      if(values.length===1){resolved.push(values[0]);if(values[0]!==term)substitutions.push({input:term,value:values[0],id:matches[0].entry.id,name:matches[0].entry.name,sourceUrl:matches[0].entry.sourceUrl});}
      else resolved.push(term);
    }
    const checked=parseInvestorFilter(resolved.join('; '));
    return {...checked,substitutions,inputValue:parsed.value};
  }
  return {search,resolve,entries};
}
