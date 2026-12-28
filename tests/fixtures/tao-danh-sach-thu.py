# Dựng danh sách nhân sự, danh sách xe máy kiểu doanh nghiệp hay làm, bằng hai thư viện ghi Excel độc lập, để thử chéo bộ đọc của bản 4.35.0
# (lib/resources-sheet.js). Mọi họ tên, biển số, tên công ty đều bịa.  Cách chạy: python tao-danh-sach-thu.py <thư mục ra>
import datetime, sys
import xlsxwriter, openpyxl
from openpyxl.styles import Font, Alignment
D = sys.argv[1]
PEOPLE = [
  (1, 'Lê Văn Bình', 'Chỉ huy trưởng công trường', 'Kỹ sư thủy lợi', 'Giám sát thi công xây dựng công trình NN&PTNT hạng II', datetime.date(2028, 6, 30), 12, datetime.date(2027, 3, 15)),
  (2, 'Trần Quốc Dũng', 'Cán bộ kỹ thuật thi công', 'Đại học', None, None, 7, None),
  (3, 'Phạm Thị Hoa', 'Cán bộ kỹ thuật thi công; cán bộ khối lượng', 'Cao đẳng xây dựng', None, None, 5, None),
  (4, 'Đỗ Minh Khang', 'Cán bộ phụ trách an toàn lao động', 'Cao đẳng', None, None, 6, datetime.date(2027, 1, 20)),
  (5, 'Võ Thành Long', 'Trắc đạc', 'Trung cấp', None, None, 9, None),
]
MACHINES = [
  (1, 'Máy đào bánh xích Komatsu PC200', 'gầu 0,8 m3', 2, 2019, 'Sở hữu', None, datetime.date(2027, 8, 31)),
  (2, 'Ô tô tự đổ Howo', '10 tấn', 3, 2021, 'Thuê', '49C-123.45; 49C-123.46; 49C-123.47', datetime.date(2027, 2, 28)),
  (3, 'Máy lu rung Sakai', '16 tấn', 1, 2018, 'Sở hữu', None, None),
  (4, 'Máy trộn bê tông', '250 lít', 4, 2022, 'Sở hữu', None, None),
  (5, 'Máy khoan phụt vữa XY-1', None, 1, 2020, 'Sở hữu', None, None),
  (6, 'Máy toàn đạc điện tử Leica', None, 1, 2023, 'Sở hữu', None, datetime.date(2027, 5, 10)),
]

# 1. xlsxwriter: ba trang trong một tệp, như sổ năng lực của một công ty. Tiêu đề lớn có ô gộp, dòng tiêu đề cột ở dòng 4, dòng đánh số cột (1) (2)…, ô ngày kiểu Excel,
#    trang xe máy có cột "Năm sản xuất" (bộ đọc bảng kê hợp đồng từng đoán nhầm một bảng có cột năm là bảng hợp đồng).
wb = xlsxwriter.Workbook(f'{D}/danh-sach-xlsxwriter.xlsx')
title = wb.add_format({'bold': True, 'size': 14, 'align': 'center'}); head = wb.add_format({'bold': True, 'border': 1, 'text_wrap': True, 'align': 'center', 'valign': 'vcenter', 'bg_color': '#D9E1F2'})
day = wb.add_format({'num_format': 'dd/mm/yyyy', 'border': 1}); cell = wb.add_format({'border': 1, 'text_wrap': True}); money = wb.add_format({'num_format': '#,##0', 'border': 1})
ws = wb.add_worksheet('HĐ tương tự')
for c, h in enumerate(['STT', 'Tên công trình', 'Chủ đầu tư', 'Giá trị hợp đồng (đồng)', 'Ngày hoàn thành', 'Vị trí công trình']): ws.write(0, c, h, head)
ws.write_row(1, 0, [1, 'Sửa chữa, nâng cấp hồ chứa nước Suối Đá', 'Ban Quản lý dự án đầu tư xây dựng khu vực Bình An'], cell); ws.write_number(1, 3, 18650000000, money); ws.write_datetime(1, 4, datetime.date(2024, 6, 30), day); ws.write(1, 5, 'Xã Tân Lập', cell)
ws.write_row(2, 0, [2, 'Trạm bơm điện Phú Hội', 'Ban Quản lý dự án đầu tư xây dựng khu vực Bình An'], cell); ws.write_number(2, 3, 12000000000, money); ws.write_datetime(2, 4, datetime.date(2025, 9, 15), day); ws.write(2, 5, 'Xã Phú Hội', cell)
ws = wb.add_worksheet('DS nhân sự')
ws.merge_range('A1:H1', 'CÔNG TY TNHH XÂY LẮP AN BÌNH', title); ws.merge_range('A2:H2', 'DANH SÁCH CÁN BỘ CHỦ CHỐT', title)
for c, h in enumerate(['TT', 'Họ và tên', 'Chức danh', 'Trình độ chuyên môn', 'Chứng chỉ hành nghề', 'Chứng chỉ có hiệu lực đến', 'Thâm niên\n(năm)', 'Thẻ an toàn lao động hết hạn']): ws.write(3, c, h, head)
for c in range(8): ws.write(4, c, f'({c + 1})', cell)
for r, row in enumerate(PEOPLE, start=5):
    for c, v in enumerate(row):
        if v is None: ws.write_blank(r, c, None, cell)
        elif isinstance(v, datetime.date): ws.write_datetime(r, c, v, day)
        else: ws.write(r, c, v, cell)
ws.freeze_panes(5, 2); ws.set_column(1, 2, 30); ws.set_column(4, 4, 44)
ws = wb.add_worksheet('DS xe máy')
ws.merge_range('A1:H1', 'DANH SÁCH XE MÁY, THIẾT BỊ THI CÔNG', title)
for c, h in enumerate(['TT', 'Tên xe máy, thiết bị', 'Công suất / tải trọng', 'Số lượng', 'Năm sản xuất', 'Sở hữu hay đi thuê', 'Biển kiểm soát', 'Hạn đăng kiểm']): ws.write(2, c, h, head)
for r, row in enumerate(MACHINES, start=3):
    for c, v in enumerate(row):
        if v is None: ws.write_blank(r, c, None, cell)
        elif isinstance(v, datetime.date): ws.write_datetime(r, c, v, day)
        else: ws.write(r, c, v, cell)
ws.write(9, 1, 'Tổng cộng', head); ws.write_formula(9, 3, '=SUM(D4:D9)', cell, 12)
wb.close()

# 2. openpyxl: tệp CHỈ có danh sách nhân sự (công ty gửi riêng), ô ngày kiểu openpyxl, một dòng trống xen giữa, hạn ghi bằng chữ, một người chưa có chức danh.
wb = openpyxl.Workbook(); ws = wb.active; ws.title = 'Nhân sự'
ws.merge_cells('A1:F1'); ws['A1'] = 'DANH SÁCH NHÂN SỰ CHỦ CHỐT'; ws['A1'].font = Font(bold=True, size=13); ws['A1'].alignment = Alignment(horizontal='center')
for c, h in enumerate(['STT', 'Họ tên', 'Vị trí công việc', 'Bằng cấp', 'Hạng chứng chỉ', 'Ngày hết hạn chứng chỉ', 'Số năm kinh nghiệm'], start=1): ws.cell(row=3, column=c, value=h).font = Font(bold=True)
data = [(1, 'Lê Văn Bình', 'Chỉ huy trưởng', 'Đại học', 'II', datetime.date(2028, 6, 30), 12), (2, 'Trần Quốc Dũng', 'Cán bộ kỹ thuật', 'Đại học', None, None, 7), None,
        (3, 'Ngô Văn Mạnh', None, 'Cao đẳng', None, None, 3), (4, 'Đỗ Minh Khang', 'Cán bộ an toàn lao động', 'Cao đẳng', 'III', '15/01/2027', 6)]
r = 4
for row in data:
    if row is None: r += 1; continue
    for c, v in enumerate(row, start=1):
        x = ws.cell(row=r, column=c, value=v)
        if isinstance(v, datetime.date): x.number_format = 'DD/MM/YYYY'
    r += 1
wb.create_sheet('Ghi chú')['A1'] = 'Cập nhật đến 31/12/2026'
wb.save(f'{D}/danh-sach-openpyxl-nhan-su.xlsx')
