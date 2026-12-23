import { selectInvestorDirectoryEntry } from './investor-input.js';
import { isCommuneBoard } from './lib/organization-directory.js';

/** Ban của tỉnh, Ban khu vực đứng trước danh sách xã/phường; Ban cấp xã và tên cũ đứng sau. Hà Nội có 126 Ban cấp xã:
 *  xếp hết lên đầu thì mở ô ra không thấy xã/phường nào. Gõ tên xã thì xã đó và Ban của xã đó đều ra. */
const leading=o=>!o.former&&!isCommuneBoard(o);

/** Shared UI selector: administrative identities and organization entries stay distinct. */
export function wardCatalogErrorMessage(error){
  const raw=String(error?.message||error||'');
  const retry=' Tiêu chí đã chọn được giữ nguyên; chọn lại tỉnh để tải lại danh mục, hoặc xóa xã/phường nếu chỉ muốn lọc theo tỉnh.';
  if(/failed to fetch|networkerror|load failed|err_(internet|network|connection)|ngoại tuyến/i.test(raw))return 'Không kết nối được tới e-GP để lấy danh mục xã/phường. Kiểm tra kết nối mạng.'+retry;
  if(/timeout|quá thời gian|aborted/i.test(raw))return 'Lấy danh mục xã/phường quá thời gian.'+retry;
  const status=raw.match(/\b(?:40[013]|429|5\d\d)\b/)?.[0];
  if(status||/HTTP/i.test(raw))return `e-GP chưa trả được danh mục xã/phường${status?' (HTTP '+status+')':''}. Thử lại sau ít phút.`+retry;
  return 'Chưa lấy được danh mục xã/phường từ e-GP.'+retry;
}

export function createWardPicker({send,province,ward,list,hint,investor}){
  let options=[],organizations=[],saved=[],request=0,transferring=false,loadedFor='';
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const organizationChoice=()=>{
    if(transferring)return false;
    const picked=organizations.find(o=>o.label===ward.value.trim());
    if(!picked)return false;
    const originalValue=ward.value,originalSaved=saved;
    // Owner input listeners may synchronously read this picker to save criteria.
    // Remove the organization from the administrative field before notifying them.
    saved=[];ward.value='';transferring=true;
    let added=false;
    try{added=Boolean(investor&&selectInvestorDirectoryEntry(investor,picked,{append:true}));}
    finally{transferring=false;}
    if(!added){
      ward.value=originalValue;saved=originalSaved;
      ward.setCustomValidity?.('Chưa thêm được Ban QLDA. Kiểm tra tỉnh và giới hạn 20 chủ đầu tư / 500 ký tự.');
      ward.reportValidity?.();
      return false;
    }
    ward.setCustomValidity?.('');
    hint.textContent=`Đã thêm ${picked.name} vào Chủ đầu tư. Ban QLDA được lọc theo đơn vị, không dùng như mã xã/phường.`;
    ward.dispatchEvent?.(new Event('change',{bubbles:true}));
    return true;
  };
  for(const event of ['input','change'])ward.addEventListener?.(event,()=>{ward.setCustomValidity?.('');organizationChoice();});
  const read=()=>{
    organizationChoice();
    const value=ward.value.trim(),picked=options.find(o=>o.label===value);
    if(picked)return {ward:picked.name,wardIdentities:[{code:picked.code,parentCode:picked.parentCode,name:picked.name}]};
    if(saved.length&&value===saved[0].name)return {ward:value,wardIdentities:saved};
    return {ward:value};
  };
  const fill=()=>{list.innerHTML=[...organizations.filter(leading),...options,...organizations.filter(o=>!leading(o))].map(o=>`<option value="${esc(o.label)}"></option>`).join('');};
  /* 4.25.6 — trang gọi load() cả khi đổi tỉnh lẫn khi con trỏ rời ô tỉnh. Lần thứ hai không được lấy lại danh mục vừa có: dòng chữ
     dưới ô đổi từ ba dòng về một dòng, nút "Tra cứu" xê lên đúng lúc người dùng đang bấm nó, và cú bấm mất (thấy trong Chromium
     thật 23/12/2026). Cũng vì vậy, câu "Đang lấy…" chỉ hiện khi danh mục về chậm hơn một nhịp bấm chuột. */
  async function load(){
    const selectedProvince=province.value.trim();
    if(selectedProvince&&selectedProvince===loadedFor)return;
    const id=++request;loadedFor=selectedProvince;options=[];organizations=[];list.innerHTML='';
    if(!selectedProvince){hint.textContent='Chọn tỉnh trước để xem xã/phường và Ban QLDA có nguồn.';return;}
    const wait=setTimeout(()=>{if(id===request)hint.textContent='Đang lấy danh mục xã/phường và Ban QLDA…';},250);
    try{
      const result=await send('AREA_OPTIONS',{province:selectedProvince});
      clearTimeout(wait);
      if(id!==request||province.value.trim()!==selectedProvince)return;
      if(!result?.ok)loadedFor='';                       // lấy hỏng: lần rời ô sau được thử lại
      organizations=investor?(result?.organizationOptions||[]).filter(o=>o.name&&o.queryValue).map(o=>({...o,label:`Ban QLDA · ${o.name}${o.former?' (tên cũ)':''} · ${o.provinceName}${o.eGpCode?' · mã e-GP '+o.eGpCode:' · tìm theo tên'}`})):[];
      if(!result?.ok){
        // Ban QLDA có sẵn trong phần mềm nên vẫn chọn được dù e-GP chưa trả danh mục xã/phường.
        if(organizations.length)fill();
        hint.textContent=wardCatalogErrorMessage(result?.message)+(organizations.length?` Vẫn chọn được ${organizations.length} Ban QLDA trong ô này.`:'');
        return;
      }
      options=(result.wardIdentities||[]).map(o=>({...o,label:`${o.name} · mã ${o.code} · tỉnh ${o.parentCode}${o.current?' · hiện hành':' · mã cũ'}`}));
      fill();
      // Trên màn hình chỉ một câu ngắn; phần giải thích nguồn nằm ở chú thích (rê chuột) và ở mục "Cách tra cứu và phạm vi dữ liệu".
      const reviewed=/rà soát (\d{4})-(\d{2})-(\d{2})/.exec(result.organizationCoverage?.text||'');
      hint.textContent=`${options.length} xã/phường · ${organizations.length} Ban QLDA${reviewed?` (rà soát ${reviewed[3]}/${reviewed[2]}/${reviewed[1]})`:''}. Chọn Ban thì tên Ban vào ô Chủ đầu tư.`;
      hint.title=['Chọn xã thì tra theo đúng cặp mã xã và tỉnh.',result.organizationCoverage?.text].filter(Boolean).join(' ');
      const first=saved[0],picked=first&&options.find(o=>o.code===first.code&&o.parentCode===first.parentCode);
      if(picked&&ward.value.trim()===first.name)ward.value=picked.label;
    }catch(e){clearTimeout(wait);if(id===request){loadedFor='';if(province.value.trim()===selectedProvince)hint.textContent=wardCatalogErrorMessage(e);}}
  }
  return {read,load,set(identities=[]){saved=Array.isArray(identities)?identities:[];},clear(){saved=[];options=[];organizations=[];loadedFor='';ward.value='';ward.setCustomValidity?.('');list.innerHTML='';request++;}};
}
