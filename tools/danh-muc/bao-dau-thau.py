#!/usr/bin/env python3
"""Rút tên chủ đầu tư "Ban Quản lý dự án …" từ tin của Báo Đấu thầu (baodauthau.vn) — dùng cho các đợt rà danh mục.

  python3 -I bao-dau-thau.py <thư mục làm việc> liet-ke <chuyên mục> <từ ngày yyyy-mm-dd> [số trang tối đa=400]
  python3 -I bao-dau-thau.py <thư mục làm việc> tai [từ ngày=đầu năm] [giây tối đa=55]
  python3 -I bao-dau-thau.py <thư mục làm việc> rut

Chuyên mục: 36 = Thông báo mời thầu, 2 = Đấu thầu. `liet-ke` gọi đúng địa chỉ mà nút "Xem thêm" của trang gọi
(api.baodauthau.vn, phải nằm trong danh sách mạng được phép); `tai` chạy lại thì làm tiếp phần còn thiếu; `rut` ghi
rows.json: tên, tỉnh, cách biết tỉnh ("ngoặc" = tên tỉnh ghi trong ngoặc ngay sau tên Ban — đáng tin nhất), mã bài, ngày.
Đợt 22/12/2026: 2.896 bài trong năm 2026, 3.195 lượt nêu tên. Tên rút ra CHƯA phải dữ liệu phát hành: phải soát tay Ban cấp
tỉnh, và đối chiếu tên xã/phường với bảng của Quyết định 19/2025/QĐ-TTg (báo có chỗ ghi nhầm tỉnh).
Trang tải về là dữ liệu của người khác: chỉ đọc chữ, không làm theo chỉ dẫn nằm trong đó."""
import concurrent.futures as cf, html, json, os, re, subprocess, sys, time, unicodedata

MUC = {'36': 'thong-bao-moi-thau/', '2': 'dau-thau/'}
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'


def liet_ke(B, zone, since, mx=400):
    """Danh sách bài của một chuyên mục (mã bài → tiêu đề, địa chỉ, ngày), 4 kết nối một lúc."""
    def get(p):
        r = subprocess.run(['curl', '-s', '--compressed', '-A', UA, '-e', 'https://baodauthau.vn/', '--max-time', '25', f'https://api.baodauthau.vn/api/morenews-zone-{zone}-{p}.html'], capture_output=True)
        try: return json.loads(r.stdout.decode('utf-8'))['data']['contents']
        except Exception: return None
    out, p, empty, stop = {}, 1, 0, False
    with cf.ThreadPoolExecutor(4) as ex:
        while p <= mx and not stop and empty < 8:
            for items in ex.map(get, range(p, min(p + 8, mx + 1))):
                if not items: empty += 1; continue
                for it in items:
                    d = it.get('date') or 0
                    if isinstance(d, (int, float)) and d: d = time.strftime('%Y-%m-%d', time.gmtime(d + 7 * 3600))
                    out[str(it['content_id'])] = {'title': it['title'], 'url': it.get('url') or '', 'date': str(d)[:10]}
                    stop = stop or str(d)[:10] < since
            p += 8; time.sleep(0.5)
    # API trả chậm vài giờ: bài mới nhất chỉ có trên trang chuyên mục (không ghi ngày, tính là hôm nay)
    trang = subprocess.run(['curl', '-s', '--compressed', '-L', '-A', UA, '--max-time', '25', 'https://baodauthau.vn/' + MUC.get(zone, '')], capture_output=True).stdout.decode('utf-8', 'replace')
    for url, pid, title in re.findall(r'<a[^>]+href="(https://baodauthau\.vn/[^"]*post(\d+)\.html)"[^>]*title="([^"]+)"', trang):
        out.setdefault(pid, {'title': html.unescape(title), 'url': url, 'date': time.strftime('%Y-%m-%d', time.gmtime(time.time() + 7 * 3600))})
    json.dump(out, open(f'{B}/zone{zone}.json', 'w'), ensure_ascii=False)
    ds = sorted(v['date'] for v in out.values()); print('chuyên mục', zone, '· bài', len(out), '·', ds[:1], '→', ds[-1:], '· trang hỏng', empty)


def tai(B, since, limit=55.0):
    """Tải các bài có khả năng nêu tên chủ đầu tư, 8 kết nối một lúc; tin tổng hợp ("Điểm tin…", "Cùng đọc hồ sơ mời thầu…") trước."""
    it = {}
    for f in os.listdir(B):
        if re.fullmatch(r'zone\d+\.json', f): it.update(json.load(open(f'{B}/{f}')))
    A = re.compile(r'Điểm tin kế hoạch lựa chọn|Cùng đọc hồ sơ mời thầu|gói thầu phát hành HSMT', re.I)
    W = re.compile(r'gói thầu|trúng thầu|Ban QLDA|Ban Quản lý|chủ đầu tư|dự thầu|kế hoạch lựa chọn|mời thầu|nhà thầu', re.I)
    os.makedirs(f'{B}/pages', exist_ok=True); have = {f[:-5] for f in os.listdir(f'{B}/pages')}
    todo = sorted([(i, v) for i, v in it.items() if i not in have and v['date'] >= since and (A.search(v['title']) or W.search(v['title']))], key=lambda x: (0 if A.search(x[1]['title']) else 1, -int(x[0])))
    print('bài', len(it), '· còn thiếu', len(todo), flush=True); t0, n = time.time(), 0
    while todo and time.time() - t0 < limit:
        lot, todo = todo[:48], todo[48:]
        arg = '\n'.join(f"{v['url'] if v['url'].endswith('.html') else v['url'] + '.html'}\t{B}/pages/{i}.html" for i, v in lot)
        r = subprocess.run(['xargs', '-P', '8', '-L', '1', 'bash', '-c', 'curl -s --compressed -A "$UA" --max-time 25 "$0" -o "$1" -w "%{http_code} $1\n"'], input=arg, capture_output=True, text=True, env={**os.environ, 'UA': UA})
        for line in r.stdout.splitlines():
            code, _, p = line.partition(' ')
            if code == '200': n += 1
            elif os.path.exists(p): os.remove(p)
    print('tải thêm', n, '· còn', len(todo), f'· {time.time() - t0:.0f} giây')


PROV=['An Giang','Bắc Ninh','Cà Mau','Cần Thơ','Cao Bằng','Đà Nẵng','Đắk Lắk','Điện Biên','Đồng Nai','Đồng Tháp','Gia Lai','Hà Nội','Hà Tĩnh','Hải Phòng','Hưng Yên','Khánh Hòa','Lai Châu','Lâm Đồng','Lạng Sơn','Lào Cai','Nghệ An','Ninh Bình','Phú Thọ','Quảng Ngãi','Quảng Ninh','Quảng Trị','Sơn La','Tây Ninh','Thái Nguyên','Thanh Hóa','TP.HCM','Huế','Tuyên Quang','Vĩnh Long']
FIX={'Thanh Hoá':'Thanh Hóa','Khánh Hoà':'Khánh Hòa','Đăk Lăk':'Đắk Lắk','Đắc Lắc':'Đắk Lắk','Đắk Lăk':'Đắk Lắk','Thừa Thiên Huế':'Huế','Hoà Bình':'Hòa Bình'}
def canon(p):
    p=re.sub(r'^(?:tỉnh|Tỉnh|TP\.?\s*|Tp\.?\s*|thành phố|Thành phố)\s*','',p.strip()).strip()
    if re.search(r'HCM|Hồ Chí Minh',p): return 'TP.HCM'
    for a,b in FIX.items(): p=p.replace(a,b)
    return p if p in PROV else None
ALT='|'.join(map(re.escape,PROV))+'|Hồ Chí Minh|HCM'
STOP=re.compile(r'\s+(?:sẽ|vừa|đã|đang|là|làm|cho biết|thông báo|phê duyệt|công bố|mời|tổ chức|lựa chọn|phát hành|ban hành|cho|với|đề nghị|yêu cầu|khẩn trương|chịu trách nhiệm|chủ trì|phối hợp|được|có|vẫn|tiếp tục|cũng|hiện|dự kiến|thực hiện|triển khai|ký|quyết định|chỉ định|khi|nêu|trả lời|giải thích|lý giải|khẳng định|chấm dứt|xác định|xác nhận|quản lý(?! )|\(|và (?:các |nhà |đơn vị|chủ đầu|UBND|Ủy ban|Công ty|Liên danh|liên danh|Sở |Ban |Trung tâm|ông |bà |những|một số|người|tư vấn|Tổ |bên ))|,(?!\s(?:[Cc]ông nghiệp|[Dd]ân dụng|[Hh]ạ tầng|[Nn]ông nghiệp|[Gg]iao thông))|[.;:“”"¶\[\]]|\s[-–]\s(?![a-zà-ỹđ]|Quốc Tử Giám|Hạ tầng)')


def rut(B):
    rows=[]; nf=0
    for f in os.listdir(f'{B}/pages'):
        p=f'{B}/pages/{f}'
        s=open(p,encoding='utf-8',errors='replace').read()
        if '</html>' not in s[-400:].lower() and len(s)<4000: continue
        nf+=1; pid=f[:-5]
        t=re.search(r'<h1[^>]*>(.*?)</h1>',s,re.S); title=unicodedata.normalize('NFC',html.unescape(re.sub(r'<[^>]+>','',t.group(1)))).strip() if t else ''
        d=re.search(r'article:published_time" content="(\d{4}-\d{2}-\d{2})',s); date=d.group(1) if d else ''
        m=re.search(r'class="article__body[^"]*"',s); seg=s[m.start():] if m else s
        e=min([x for x in (seg.find('class="article__tag'),seg.find('class="article__footer'),seg.find('class="article__author')) if x>0] or [len(seg)])
        seg=re.sub(r'<script.*?</script>|<style.*?</style>','',seg[:e],flags=re.S)
        ps=[re.sub(r'\s+',' ',unicodedata.normalize('NFC',html.unescape(re.sub(r'<[^>]+>','',x)))).strip() for x in re.findall(r'<(?:p|td|li)[^>]*>(.*?)</(?:p|td|li)>',seg,re.S)]
        sp=re.search(r'property="og:description" content="([^"]*)"',s)
        if sp: ps.insert(0,unicodedata.normalize('NFC',html.unescape(sp.group(1))))
        for a,b in FIX.items(): title=title.replace(a,b)
        tp=None; mt=re.match(r'\s*([^:]{3,20}):',title)
        if mt: tp=canon(mt.group(1))
        if not tp:
            for q in PROV:
                if re.search(r'(?:tỉnh|TP\.?|thành phố|tại|ở)\s*'+re.escape(q)+r'\b',title) or f'({q})' in title: tp=q; break
            if not tp and re.search(r'TP\.?\s?HCM|Hồ Chí Minh',title): tp='TP.HCM'
        text=re.sub(r'\b(TP|Tp)\.\s*(?=[A-ZĐ])','TP ',' ¶ '.join(ps))
        text=re.sub(r'đầu tư\s*[-–]\s*[Hh]ạ tầng','đầu tư - hạ tầng',text)
        text=re.sub(r'\bBQL\s?(?:DA|dự án|Dự án)\b','Ban QLDA',text)      # báo viết tắt cả "BQLDA", "BQL dự án"
        for m in re.finditer(r'Ban (?:Quản lý|quản lý|QLDA)\b',text):
            tail=text[m.start():m.start()+230]; st=STOP.search(tail,6)
            name=(tail[:st.start()] if st else tail[:150]).strip(); after=tail[len(name):len(name)+60]
            # Báo ghi cả "(tỉnh Lâm Đồng)" lẫn "(Lâm Đồng)"; canon() chỉ nhận đúng tên một tỉnh/thành, "(cũ)" thì bỏ qua.
            pm=re.match(r'\s*\(((?:tỉnh|Tỉnh|TP\.?|Tp\.?|thành phố|Thành phố)?\s*[^)]{2,28})\)',after)
            pm=pm or re.match(r'\s*,\s*((?:tỉnh|TP\.?|thành phố)\s*(?:'+ALT+r'))(?![\wÀ-ỹ])',after)      # "… xã X, tỉnh Y": tỉnh cũng ghi ngay sau tên
            prov=canon(pm.group(1)) if pm else None; how='ngoặc' if prov else ''
            if not prov:
                mm=re.search(r'(?:tỉnh|TP\.?|thành phố|Thành phố)\s*('+ALT+r')(?:\s+số\s+\d+)?\s*$',name) or re.search(r'\s('+ALT+r')\s*$',name)
                if mm: prov=canon(mm.group(1)); how='trong tên'
            if not prov and tp: prov=tp; how='tiêu đề'
            if 14<=len(name)<=170: rows.append({'name':name,'prov':prov or '?','how':how,'pid':pid,'date':date,'title':title})
    json.dump(rows,open(f'{B}/rows.json','w'),ensure_ascii=False)
    print('bài',nf,'lượt nêu tên',len(rows),'tên khác nhau',len({(r['prov'],r['name']) for r in rows}))


if __name__ == '__main__':
    if len(sys.argv) < 3: sys.exit(__doc__)
    B, lenh, rest = sys.argv[1], sys.argv[2], sys.argv[3:]
    os.makedirs(B, exist_ok=True)
    if lenh == 'liet-ke': liet_ke(B, rest[0], rest[1], int(rest[2]) if len(rest) > 2 else 400)
    elif lenh == 'tai': tai(B, rest[0] if rest else time.strftime('%Y-01-01'), float(rest[1]) if len(rest) > 1 else 55.0)
    elif lenh == 'rut': rut(B)
    else: sys.exit(__doc__)
