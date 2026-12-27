# Dựng các bảng kê kiểu doanh nghiệp hay làm, bằng hai thư viện ghi Excel độc lập, để thử chéo bộ đọc của phần mềm. Mọi tên đều bịa.
import datetime, sys
import xlsxwriter, openpyxl
from openpyxl.styles import Font, Alignment, Border, Side
D = sys.argv[1]
ROWS = [
  (1, 'Sửa chữa, nâng cấp hồ chứa nước Suối Đá', '12/2023/HĐ-XD ngày 15/03/2023', 'Ban Quản lý dự án đầu tư xây dựng khu vực Bình An', 'Lâm Đồng', 18650000000, None, datetime.date(2024, 6, 30), 'Nhà thầu chính', 'Thủy lợi', 'III', 'Đập đất cao 14 m, tràn xả lũ, khoan phụt chống thấm 850 m'),
  (2, 'Kè chống sạt lở bờ suối Đạ Ròn đoạn qua thôn 3', '07/2022/HĐTC', 'UBND xã Tân Lập', 'Lâm Đồng', 9400000000, 0.6, datetime.date(2022, 12, 20), 'Liên danh', 'Thủy lợi', 'IV', 'Kè đá hộc xây dài 620 m'),
  (3, 'Kiên cố hoá kênh N2 xã Tân Lập', '03/2019/HĐ', 'UBND xã Tân Lập', 'Đắk Lắk', 7200000000, None, 2019, 'Nhà thầu chính', 'Thủy lợi', 'IV', 'Kênh bê tông dài 3,2 km'),
  (4, 'Trạm bơm điện Phú Hội', '21/2025/HĐXL', 'Ban Quản lý dự án đầu tư xây dựng khu vực Bình An', 'Lâm Đồng', 12000000000, None, datetime.date(2025, 9, 15), 'Nhà thầu chính', 'Thủy lợi', 'III', 'Nhà trạm, 3 tổ máy bơm'),
  (5, 'Đường giao thông nông thôn thôn 4 xã Tân Lập', '15/2023/HĐ', 'UBND xã Tân Lập', 'Lâm Đồng', 4100000000, None, datetime.date(2023, 11, 10), 'Thầu phụ', 'Giao thông', 'IV', 'Mặt đường bê tông xi măng dài 2,1 km'),
]
HEAD = ['TT', 'Tên công trình / gói thầu', 'Số, ngày hợp đồng', 'Chủ đầu tư', 'Địa điểm', 'Giá trị hợp đồng\n(đồng)', 'Tỷ lệ tham gia', 'Ngày hoàn thành', 'Tư cách tham gia', 'Loại công trình', 'Cấp công trình', 'Quy mô, hạng mục chính']

# 1. xlsxwriter: ghi giống Microsoft Excel nhất (bảng chuỗi dùng chung, kiểu ô, ô ngày, ô phần trăm, ô gộp, công thức tổng có giá trị đệm, khung cố định, lọc tự động, trang ẩn)
wb = xlsxwriter.Workbook(f'{D}/xlsxwriter-bang-ke.xlsx')
ws = wb.add_worksheet('NĂNG LỰC KINH NGHIỆM')
title = wb.add_format({'bold': True, 'size': 14, 'align': 'center'}); head = wb.add_format({'bold': True, 'border': 1, 'text_wrap': True, 'align': 'center', 'valign': 'vcenter', 'bg_color': '#D9E1F2'})
money = wb.add_format({'num_format': '#,##0', 'border': 1}); pct = wb.add_format({'num_format': '0%', 'border': 1}); day = wb.add_format({'num_format': 'dd/mm/yyyy', 'border': 1}); cell = wb.add_format({'border': 1, 'text_wrap': True}); bold = wb.add_format({'bold': True})
ws.merge_range('A1:L1', 'CÔNG TY TNHH XÂY LẮP AN BÌNH', title); ws.merge_range('A2:L2', 'BẢNG KÊ CÁC HỢP ĐỒNG TƯƠNG TỰ ĐÃ THỰC HIỆN', title)
for c, h in enumerate(HEAD): ws.write(3, c, h, head)
for r, row in enumerate(ROWS, start=4):
    for c, v in enumerate(row):
        if v is None: ws.write_blank(r, c, None, cell)
        elif c == 5: ws.write_number(r, c, v, money)
        elif c == 6: ws.write_number(r, c, v, pct)
        elif c == 7 and isinstance(v, datetime.date): ws.write_datetime(r, c, v, day)
        elif c == 1 and r == 4: ws.write_rich_string(r, c, bold, 'Sửa chữa, nâng cấp ', 'hồ chứa nước Suối Đá', cell)   # chữ nhiều đoạn kiểu
        else: ws.write(r, c, v, cell)
ws.write(9, 1, 'Tổng cộng', head); ws.write_formula(9, 5, '=SUM(F5:F9)', money, 51350000000)
ws.freeze_panes(4, 2); ws.autofilter(3, 0, 8, 11); ws.set_column(1, 1, 48); ws.set_column(5, 5, 20)
hid = wb.add_worksheet('Nháp'); hid.write(0, 0, 'Tên hợp đồng'); hid.write(0, 1, 'Giá trị'); hid.write(1, 0, 'Dòng nháp không được nạp'); hid.write(1, 1, 5000000000); hid.hide()
wb.add_worksheet('Sheet3'); wb.close()

# 2. xlsxwriter, kiểu khác: tiền ghi theo TỶ ĐỒNG có số lẻ, tiêu đề ghi đơn vị trong ngoặc, ngày là chữ, chuỗi ghi thẳng trong ô (không qua bảng chuỗi dùng chung), lịch 1904
wb = xlsxwriter.Workbook(f'{D}/xlsxwriter-ty-dong-1904.xlsx', {'date_1904': True, 'strings_to_numbers': False, 'in_memory': True})
ws = wb.add_worksheet('HĐ tương tự'); num = wb.add_format({'num_format': '0.00'}); day = wb.add_format({'num_format': 'd/m/yyyy'})
for c, h in enumerate(['STT', 'Tên hợp đồng', 'Giá trị HĐ (tỷ đồng)', 'Phần công ty mình làm (tỷ đồng)', 'Ngày nghiệm thu', 'Vai trò', 'Ghi chú']): ws.write(0, c, h)
ws.write_row(1, 0, [1, 'Sửa chữa, nâng cấp hồ chứa nước Suối Đá']); ws.write_number(1, 2, 18.65, num); ws.write_datetime(1, 4, datetime.date(2024, 6, 30), day); ws.write(1, 5, 'Nhà thầu chính')
ws.write_row(2, 0, [2, 'Kè chống sạt lở bờ suối Đạ Ròn đoạn qua thôn 3']); ws.write_number(2, 2, 9.4, num); ws.write_number(2, 3, 5.64, num); ws.write(2, 4, '20/12/2022'); ws.write(2, 5, 'Thành viên liên danh')
ws.write_row(3, 0, [3, 'Trạm bơm điện Phú Hội']); ws.write_number(3, 2, 12, num); ws.write(3, 4, 'Tháng 9/2025'); ws.write(3, 6, 'đã quyết toán')
wb.close()

# 3. openpyxl: một thư viện khác hẳn (ô ngày kiểu riêng, chuỗi dùng chung, dòng trống xen giữa, tiêu đề hai tầng với ô gộp)
wb = openpyxl.Workbook(); ws = wb.active; ws.title = 'Hợp đồng tương tự'
ws.merge_cells('A1:H1'); ws['A1'] = 'DANH MỤC HỢP ĐỒNG TƯƠNG TỰ'; ws['A1'].font = Font(bold=True, size=13); ws['A1'].alignment = Alignment(horizontal='center')
for c, h in enumerate(['STT', 'Tên gói thầu', 'Số hợp đồng', 'Chủ đầu tư', 'Tỉnh', 'Giá trị hợp đồng (triệu đồng)', 'Năm hoàn thành', 'Hạng mục chính'], start=1): ws.cell(row=3, column=c, value=h).font = Font(bold=True)
data = [(1, 'Sửa chữa, nâng cấp hồ chứa nước Suối Đá', '12/2023/HĐ-XD', 'Ban Quản lý dự án đầu tư xây dựng khu vực Bình An', 'Lâm Đồng', 18650, 2024, 'Đập đất, tràn xả lũ'), None,
        (2, 'Cống tiêu Đạ Mí', None, 'UBND xã Đạ Mí', 'Lâm Đồng', 3500, datetime.date(2023, 5, 12), None), (3, 'Khoan phụt chống thấm đập Đạ Tô Tôn', '05/2023/HĐ', None, 'Lâm Đồng', 3000.5, 2023, None)]
r = 4
for row in data:
    if row is None: r += 1; continue
    for c, v in enumerate(row, start=1):
        x = ws.cell(row=r, column=c, value=v)
        if isinstance(v, datetime.date): x.number_format = 'DD/MM/YYYY'
        if c == 6: x.number_format = '#,##0.0'
    r += 1
ws.cell(row=r, column=2, value='CỘNG'); ws.cell(row=r, column=6, value='=SUM(F4:F7)')
wb.create_sheet('Ghi chú')['A1'] = 'Số liệu tính đến 31/12/2025'
wb.save(f'{D}/openpyxl-trieu-dong.xlsx')
print('đã ghi 3 tệp')
