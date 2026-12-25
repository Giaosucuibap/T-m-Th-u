import { isEgpUrl } from './egp-host.js';
import { foldText, cleanText } from './core.js';
import { codesForProvinceName, recordCodes } from './area-match.js';
import { parseInvestorFilter } from './investor-filter.js';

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
const boardRank = entry => {
  const name=String(entry?.name||''), level=entry?.organizationLevel;
  if(entry?.former)return 4;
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
      for(const provinceName of names)out.push({id:`observed:${provinceIdentity(provinceName)}:${eGpCode.toLowerCase()}`,kind:'organization',name,eGpCode,provinceName,
        provinceAliases:unique([provinceName,provinceIdentity(provinceName),...codesForProvinceName(provinceName)]),aliases:[],status:'observed',queryValue:eGpCode,
        checkedAt:seenAt,sourceDate:seenAt.slice(0,10),sourceUrl,
        egpProof:{sourceUrl,reference,version:String(row.version||row.notifyVersion||'00'),nameAtSource:name,codeAtSource:eGpCode,provinceName,codeField,seenAt,recordDecisionDate:row.decisionDate||row.publicDate||''},
        evidenceLabel:'Mã e-GP trong hồ sơ tại tỉnh · chưa xác nhận tình trạng pháp lý hiện tại'});
    }
  }
  return out;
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
    if(prior&&String(prior.checkedAt)>String(raw.checkedAt))continue;
    map.set(id,{...raw,id,aliases:unique([...array(prior?.aliases),...array(raw.aliases),prior?.name].filter(n=>n!==raw.name)).slice(-16)});
  }
  return [...map.values()].sort((a,b)=>String(b.checkedAt).localeCompare(String(a.checkedAt))).slice(0,10000);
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
  }).concat(observed.filter(o=>!consumed.has(o.id)));
  const indexed=entries.map(entry=>{
    const province=provinceIdentity(entry.provinceName),labels=unique([entry.name,...array(entry.aliases),entry.eGpCode].map(resolveKey));
    const qualified=unique(labels.concat(labels.map(label=>label+' '+province)));
    // Typing an old name also suggests the board that took it over. Suggestion
    // only: an exact old name still resolves to the old-name record.
    const findable=unique(qualified.concat(array(entry.formerNames).map(name=>resolveKey(name)+' '+province),servedBy(entry).map(place=>labels[0]+' '+provinceIdentity(place))));
    return {entry,labels:qualified,words:findable.map(l=>l.split(' ')),province,rank:boardRank(entry)};
  });
  const provinceIndex=new Map();
  for(const item of indexed)for(const key of unique([item.province,...array(item.entry.provinceAliases).map(provinceIdentity)])){
    if(!provinceIndex.has(key))provinceIndex.set(key,[]);provinceIndex.get(key).push(item);
  }
  const scoped=provinces=>!provinces.length?indexed:[...new Set(provinces.flatMap(p=>provinceIndex.get(p)||[]))];
  const inScope=(item,provinces)=>!provinces.length||provinces.some(p=>item.province===p||array(item.entry.provinceAliases).map(provinceIdentity).includes(p));
  function search({province='',query='',limit=20,officialOnly=false}={}) {
    const provinces=scopeNames(province),q=resolveKey(query),tokens=q.split(' ').filter(Boolean),candidates=scoped(provinces);
    // Where all of a province's own boards are regional (Quảng Ninh, Phú Thọ),
    // they still come before the ministry's board.
    const provinceWide=candidates.some(i=>i.rank===0&&i.entry.status==='official'),rankIn=i=>i.rank===1&&!provinceWide?2.5:i.rank;
    const ranked=candidates.filter(i=>(!officialOnly||i.entry.status==='official')).map(i=>{
      const labels=i.labels;
      const score=!q?1:labels.some(l=>l===q)?100:labels.some(l=>l.startsWith(q))?80:i.words.some(words=>tokens.every(t=>words.some(w=>w.startsWith(t))))?50:0;
      return {entry:i.entry,score,rank:rankIn(i)};
    }).filter(i=>i.score).sort((a,b)=>b.score-a.score||(a.entry.status==='official'?0:1)-(b.entry.status==='official'?0:1)||a.rank-b.rank||a.entry.name.localeCompare(b.entry.name,'vi'));
    const total=ranked.length, count=Math.min(Math.max(Number(limit)||20,1),500);
    const officialCount=candidates.filter(i=>i.entry.status==='official').length;
    return {ok:true,entries:ranked.slice(0,count).map(i=>i.entry),total,coverage:{officialCount,observedCount:candidates.filter(i=>i.entry.status==='observed').length,
      checkedAt:data.checkedAt||'',text:`${officialCount} đơn vị có nguồn trong danh mục (văn bản chính thức hoặc tin báo chí)${data.checkedAt?' · rà soát '+data.checkedAt:''}. Danh mục không thay thế xác nhận pháp lý; mã e-GP được ghi riêng khi có hồ sơ đối chiếu.`}};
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
