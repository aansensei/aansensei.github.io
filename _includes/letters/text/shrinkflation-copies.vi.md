Chào mọi người!

Chuyện là 4 giờ 30 chiều, mình đang ngồi trong giờ ECE 532 ở phòng chính của Engineering Hall. Trên màn chiếu là Singular Value Decomposition, nghe y như tên con trùm cuối, còn mình thì đang thua trắng. Buồn ngủ tới mức hồn siêu phách lạc, người còn ngồi đó chứ hồn đăng xuất từ lâu rồi. Xong tự nhiên nó đăng nhập lại, quăng cho mình một câu: ủa, lỡ mấy gói bánh cứ lén nhỏ lại mà mã vạch vẫn y chang, rồi không ai để ý thì sao?

<div class="letter-art" data-scene="sleepy" role="img" aria-label="Tranh pixel một giảng đường lớn lúc 4 giờ 30 chiều. Một giáo sư đầu trọc mặc áo sơ mi ca rô chỉ vào biểu đồ Singular Value Decomposition, còn một sinh viên ngủ gục trên bàn đầu, hồn bay lên cùng một gói bánh cứ nhỏ dần"><i></i></div>

Dự án ra đời lúc nửa tỉnh nửa mê nên con số đầu tiên của nó cũng còn ngái ngủ. Đếm lần đầu, mình thấy vụ thu nhỏ gói hàng bùng nổ luôn. Trong dữ liệu thực phẩm của USDA, cứ 1.000 lượt cập nhật thì số lần giảm đi từ 0,31 năm 2021 lên 2,48 năm 2023. Gấp tám lần. Xỉu ngang.

Mà sai bét. Đếm lại đàng hoàng thì là 1,22 và 2,95. Vẫn tăng, nhưng 2,4 lần thôi. Phần còn lại là do mấy dòng vốn chẳng phải cập nhật gì hết.

## Cùng một bịch kẹo dẻo, bốn lần

USDA FoodData Central là chỗ ghi lại thực phẩm có nhãn hiệu: mã vạch, khối lượng gói, ngày bản ghi được sửa, ngày nó được công bố. Muốn tìm gói nào bị thu nhỏ, mình xếp các bản ghi của cùng một mã vạch thành hàng, rồi so từng cái với cái đứng ngay trước nó.

Đây là toàn bộ bản ghi của một bịch kẹo dẻo hình con sâu, mã vạch 11110072153. Cả bốn dòng đều nói là được sửa ngày 2021-08-25.

| Mã bản ghi | Ngày công bố | Khối lượng |
| ---: | ---: | ---: |
| 2178234 | 2021-10-28 | 8 OZ/226 g |
| 2424768 | 2022-12-22 | 8 OZ/226 g |
| 2453401 | 2023-01-26 | 8 OZ/226 g |
| 2541854 | 2023-05-25 | 8 OZ/226 g |

Mấy con sâu này có bị gì đâu. Vậy mà code của mình thấy bốn dòng là đếm luôn ba lần cập nhật, lần nào kích cỡ cũng y chang.

Trong số bản ghi ở Mỹ có khối lượng đọc được, bản phát hành này có tới 270.273 dòng dư kiểu vậy: trùng mã vạch, trùng ngày sửa với một dòng khác. 69% trong đó ghi khối lượng giống từng chữ một với dòng mà giờ mình giữ lại. Phần còn lại thì gần như toàn là cùng một kích cỡ nhưng ghi kiểu khác, ví dụ dòng này ghi lít, dòng kia ghi ounce chất lỏng. Chỉ có 821 dòng, khoảng 0,3%, là ghi kích cỡ khác hẳn hoặc không so được.

## Sao một con số toang, con số kia thì không

Tần suất ở đây là một phân số:

<div class="math"><math display="block"><mtext>tần suất</mtext><mo>=</mo><mn>1000</mn><mo>×</mo><mfrac><mi>R</mi><mi>P</mi></mfrac></math></div>
<p class="say">R là số lần giảm kích cỡ. P là số cặp bản ghi đứng liền nhau, mình cho nó đóng vai "số cơ hội để thu nhỏ".</p>

Thêm một bản sao thì gần như chẳng thêm lần giảm nào, nên R đứng im re. Nhưng lần nào nó cũng thêm một cặp, nên P cứ thế phình ra.

Nếu P phình đều thì nhìn xu hướng vẫn ổn, vì lấy năm này chia năm kia là phần phình tự triệt tiêu. Khổ cái là nó không đều. Bản sao giữ nguyên ngày sửa cũ, nên tụi nó dồn cục về mấy năm cũ. Đếm hết mọi dòng thì P to gấp 4,2 lần mức đúng ở năm 2021, 1,6 lần ở năm 2022 và 1,2 lần ở năm 2023. Bỏ bản sao đi, khoảng ba phần tư số cặp của năm 2021 bay màu.

Mẫu số mà phình to nhất ngay đầu biểu đồ thì vẽ ra một đường đi lên đẹp mê ly. Đẹp mà xạo.

Bấm thử cái nút này nha.

{% include letters/copies-chart.html lang='vi' %}

Còn tỷ lệ lần giảm trong các lần đổi kích cỡ thì lấy số lần giảm chia cho tổng số lần giảm và lần tăng. Nhìn kỹ là không có P ở đâu hết. Tính luôn bản sao thì ra 64,3%, bỏ bản sao thì ra 65,1%. Cùng dữ liệu, cùng một lỗi, mà có một con số gần như chẳng hề hấn gì.

## Cách sửa

Mỗi ngày sửa chỉ giữ đúng một dòng, dòng được công bố sau cùng. Nguyên cái hàm có nhiêu đây thôi, chạy trên các bản ghi của một mã vạch:

```python
def latest_revision_per_date(records):
    def age(r):
        return (r.modified_date,
                r.publication_date, r.fdc_id)
    newest = {}
    for r in sorted(records, key=age):
        newest[r.modified_date] = r
    return [newest[d] for d in sorted(newest)]
```

## Khoan, 2,95 vẫn chưa chứng minh được gì đâu

Nhìn cái đường đã sửa, ai cũng muốn chốt luôn là shrinkflation đang tăng. Khoan chốt, chưa được đâu.

Đây là thay đổi trong bản ghi của USDA, chứ không phải có ai đứng canh gói hàng trên kệ, và các bản ghi này cũng không phải một mẫu của thị trường. Năm 2021 chỉ có 28 lần giảm. Tỷ lệ lần giảm có tăng sau năm 2021, nhưng chỉ đo được ở một trong hai nhà cung cấp dữ liệu, và khoảng tin cậy 95% của mức tăng đó chứa số 0 khi bỏ ra mười chủ nhãn hàng lớn nhất. Còn mức tăng của chính cái tần suất thì chưa có khoảng tin cậy nào được tính.

## Ba câu nên hỏi dữ liệu của bạn

1. Cùng một sự kiện có khi nào ghé hai lần dưới id mới không? Nhóm theo khoá nghiệp vụ và thời điểm xảy ra, đừng nhóm theo id của dòng, rồi đếm xem bao nhiêu nhóm có hơn một dòng.
2. Mẫu số của bạn đang đếm cái gì, nói thành lời thử coi? "Số dòng trong bảng" hiếm khi là thứ bạn thật sự muốn đếm.
3. Mấy bản trùng có rải đều theo thời gian không? Vẽ số dòng trên mỗi sự kiện thật theo từng tháng đi, rồi hẵng tin xu hướng.

Cảm ơn bạn đã đọc tới tận khúc mẫu số, đỉnh thật sự. Hẹn gặp ở lá thư sau nha,

<p class="sign">aansensei</p>

## Nguồn

<p class="src">U.S. Department of Agriculture, Agricultural Research Service. (2026). <i>FoodData Central: Branded foods</i> [Data set; October 29, 2026 release]. <a href="https://fdc.nal.usda.gov/download-datasets">https://fdc.nal.usda.gov/download-datasets</a></p>
