import { ORGANIZATION_DIRECTORY } from './organization-directory-data.js';
import { createOrganizationDirectory, observationsFromRows, mergeDirectoryObservations, directoryProvinceNames, provinceIdentity, placesOf, directoryFold } from './organization-directory.js';
import { census } from './owner-scan.js';

export const ORGANIZATION_CACHE_KEY='organizationDirectoryObservations';
/** Những chỗ trong máy còn giữ hồ sơ e-GP: kho gói thầu và các lượt tra gần nhất. */
const WAREHOUSE=Object.freeze({tenders:[],planLookup:null,winnerLookup:null,areaScan:null,investorScan:null,bidOpenScan:null,areas:null,provinceCatalog:null});
/** A small separate store and a reusable index. Typing does not read tenders,
 * run histories, credentials, or issue any portal search. */
export function createDirectoryRuntime({local,storage,data=ORGANIZATION_DIRECTORY,getCatalog}={}) {
  let cached=null,loading=null,queue=Promise.resolve(),seen=new Set(),epoch=0;
  const serial=fn=>{const next=queue.then(fn,fn);queue=next.catch(()=>{});return next;};
  const rowsOf=patch=>[
    ...(Array.isArray(patch.tenders)?patch.tenders:[]),
    ...['planLookup','winnerLookup','areaScan','investorScan','bidOpenScan'].flatMap(k=>{
      const j=patch[k]||{};return ['packages','insufficientPackages','excludedPackages','plans','insufficientPlans','excludedPlans'].flatMap(p=>Array.isArray(j[p])?j[p]:[]);
    })];
  function index(entries){cached={entries,directory:createOrganizationDirectory(data,entries)};return cached;}
  async function ready(){
    if(cached)return cached;if(loading)return loading;
    const generation=epoch;
    loading=(async()=>{
      const stored=(await local.get({[ORGANIZATION_CACHE_KEY]:null}))[ORGANIZATION_CACHE_KEY];
      if(generation!==epoch){await queue;return cached||index([]);}
      if(stored?.schema===1){
        const kept=Array.isArray(stored.entries)?stored.entries:[];
        if(!kept.some(entry=>!Array.isArray(entry?.nameDays)))return index(mergeDirectoryObservations([],kept));
        // 4.36.0 — danh bạ lưu từ bản trước không ghi ngày theo từng tên, nên một mã nhiều tên còn mang tên của hồ sơ cũ nhất. Đọc lại MỘT LẦN
        // các hồ sơ còn trong máy (kho gói thầu và các lượt tra gần nhất): đơn vị nào còn hồ sơ thì tên được sửa theo hồ sơ mới nhất ngay sau khi
        // nâng cấp, không chờ người dùng tra lại. Ghi xong thì mọi dòng đã có ngày theo từng tên, lần mở sau không đọc kho nữa.
        // Thời điểm gặp ghi là lần danh bạ được ghi gần nhất, không phải bây giờ: đọc lại hồ sơ cũ không phải là vừa gặp lại đơn vị.
        let fresh;
        const lastWrite=[stored.updatedAt,stored.migratedAt].find(value=>typeof value==='string'&&Number.isFinite(Date.parse(value)))||new Date().toISOString();
        try{const old=await storage.get({...WAREHOUSE});fresh=observationsFromRows(rowsOf(old),old.provinceCatalog||old.areas||{},lastWrite);}
        catch{return index(mergeDirectoryObservations([],kept));}          // không đọc được kho: dùng danh bạ như đang có, lần mở sau thử lại
        const entries=mergeDirectoryObservations(kept,fresh);
        return serial(async()=>{
          if(generation!==epoch)return cached||index([]);
          await local.set({[ORGANIZATION_CACHE_KEY]:{schema:1,entries,redatedAt:new Date().toISOString()}}).catch(()=>{});return index(entries);
        });
      }
      // Upgrade migration once only, then only the small organization store.
      const old=await storage.get({...WAREHOUSE});
      const entries=mergeDirectoryObservations([],observationsFromRows(rowsOf(old),old.provinceCatalog||old.areas||{}));
      return serial(async()=>{
        if(generation!==epoch)return cached||index([]);
        await local.set({[ORGANIZATION_CACHE_KEY]:{schema:1,entries,migratedAt:new Date().toISOString()}});return index(entries);
      });
    })().finally(()=>{loading=null;});return loading;
  }
  async function observe(patch){
    const generation=epoch;
    const keyOf=r=>JSON.stringify([r?.key,r?.investorCode,r?.investorName,r?.procuringEntityCode,r?.procuringEntityName,r?.provinceCode,r?.locations,r?.detailUrl]);
    const rows=rowsOf(patch).filter(r=>{
      return !seen.has(keyOf(r));
    });
    // 4.36.0 — trả về đã gặp mấy đơn vị, mấy đơn vị mới, mấy đơn vị vừa đổi tên: lượt cập nhật chủ đầu tư dùng để báo cho người dùng.
    const nothing={seen:0,added:0,renamed:0};
    if(!rows.length)return nothing;if(seen.size>50000)seen=new Set();
    await ready();
    return serial(async()=>{
      if(generation!==epoch)return nothing;
      const state=cached,catalog=(await getCatalog?.())||{};
      const fresh=observationsFromRows(rows,catalog);
      if(!fresh.length)return nothing;
      const before=new Map(state.entries.map(entry=>[entry.id,entry.name])),touched=new Set(fresh.map(entry=>entry.id));
      const entries=mergeDirectoryObservations(state.entries,fresh);
      await local.set({[ORGANIZATION_CACHE_KEY]:{schema:1,entries,updatedAt:new Date().toISOString()}});index(entries);
      // Missing geography or a transient persistence failure must be retryable.
      for(const row of rows)if(observationsFromRows([row],catalog).length)seen.add(keyOf(row));
      let added=0,renamed=0;
      for(const entry of entries)if(touched.has(entry.id)){
        if(!before.has(entry.id))added++;else if(directoryFold(before.get(entry.id))!==directoryFold(entry.name))renamed++;
      }
      return {seen:touched.size,added,renamed};
    });
  }
  return {
    provinceNames:names=>directoryProvinceNames(names,data),
    search:async payload=>(await ready()).directory.search(payload),
    resolve:async(value,province)=>(await ready()).directory.resolve(value,province),
    observe,
    /** Mã e-GP của các đơn vị đã gặp ở những tỉnh này, gặp gần đây nhất trước (4.28.0): để khoanh tỉnh cho gói đã có kết quả. */
    ownersIn:async names=>{
      const want=new Set(names.map(provinceIdentity).filter(Boolean)),rows=(await ready()).directory.entries.filter(e=>e.eGpCode&&placesOf(e).some(place=>want.has(place)));
      return [...new Set(rows.sort((a,b)=>String(b.checkedAt||'').localeCompare(String(a.checkedAt||''))).map(e=>String(e.eGpCode).toLowerCase()))];
    },
    /** Mã e-GP → các tỉnh máy đã gặp hồ sơ của đơn vị đó. Mã chưa gặp thì không có trong bảng. */
    provincesOf:async codes=>{
      const want=new Set(codes.map(code=>String(code).toLowerCase())),out=new Map();
      if(!want.size)return out;
      for(const e of (await ready()).directory.entries){
        const code=String(e.eGpCode||'').toLowerCase();if(!want.has(code))continue;
        const names=Array.isArray(e.servesProvinces)&&e.servesProvinces.length?e.servesProvinces:[e.provinceName];
        out.set(code,[...new Set([...(out.get(code)||[]),...names.filter(Boolean)])]);
      }
      return out;
    },
    /** 4.36.0 — đếm các đơn vị máy đã gặp trên e-GP ở một tỉnh, theo nhóm (xã phường, Ban, sở ngành…). Chỉ đọc danh bạ trên máy. */
    census:async province=>census((await ready()).entries,province),
    clear:()=>{epoch++;return serial(async()=>{await local.set({[ORGANIZATION_CACHE_KEY]:{schema:1,entries:[],clearedAt:new Date().toISOString()}});seen.clear();index([]);});},
    invalidate:()=>{epoch++;cached=null;seen.clear();}
  };
}
