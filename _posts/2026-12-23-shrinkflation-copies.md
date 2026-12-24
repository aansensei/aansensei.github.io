---
title: "Shrinkflation grew 8 times. Most of it was copies."
date: 2026-12-23
project: Shrinkflation Detective
project_url: "https://aansensei.dev/shrinkflation-detective/"
code_url: "https://github.com/aansensei/shrinkflation-detective/blob/main/services/package_sizes/events.py"
gist: "Between 2021 and 2023 my shrink rate rose 8 times. Keep one row per real revision and it rose 2.4 times. The share of changes that were cuts barely moved."
wax: "#0b7a70"
wax_night: "#14907f"
drawing: copies
languages:
  vi:
    title: "Shrinkflation tăng gấp 8 lần. Phần lớn là bản sao."
    gist: "Từ 2021 đến 2023, tần suất thu nhỏ mình đếm được tăng 8 lần. Mỗi lần sửa thật chỉ giữ một dòng thì nó tăng 2,4 lần. Tỷ lệ lần giảm trong các lần đổi kích cỡ gần như đứng yên."
  ja:
    title: "シュリンクフレーション、8｛倍｜ばい｝に。ほとんどコピーでした。"
    gist: "2021｛年｜ねん｝から2023｛年｜ねん｝で、｛縮小｜しゅくしょう｝の｛頻度｜ひんど｝は8｛倍｜ばい｝。｛本当｜ほんとう｝の｛修正｜しゅうせい｝ごとに1｛行｜ぎょう｝だけ｛残｜のこ｝すと、2.4｛倍｜ばい｝。サイズ｛変更｜へんこう｝のうち｛縮小｜しゅくしょう｝の｛割合｜わりあい｝は、ほとんど｛変｜か｝わりませんでした。"
---
Hi, everyone!

The idea for this project came to me at 4:30 in the afternoon, in ECE 532, in the main room of Engineering Hall. The screen said Singular Value Decomposition, which sounds like the name of a final boss. I was losing. My body was still in the seat, but my soul had logged off a while ago. Then, out of nowhere, it logged back in with a question: what if packages keep getting smaller behind the same barcode, and nobody notices?

<div class="letter-art" data-scene="sleepy" role="img" aria-label="Pixel art of a big lecture room at 4:30 pm. A bald professor in a checked shirt points at a chart titled Singular Value Decomposition, while a student sleeps on the front desk and their soul floats off with a bag of snacks that keeps shrinking"><i></i></div>

A project born half asleep gets a first number that is still dreaming. My first count said package shrinking had exploded. In USDA food records, cuts per 1,000 product updates went from 0.31 in 2021 to 2.48 in 2023. Eight times more.

It was wrong. Counted properly, the figures are 1.22 and 2.95. Still up, but 2.4 times. The rest came from rows that were not updates at all.

## The same gummy worms, four times

USDA FoodData Central lists branded foods: barcode, package weight, the date a record was modified, and the date it was published. To find shrinking, I line up the records of one barcode and compare each with the one before it.

Here is every record for one bag of gummy worms, barcode 11110072153. All four say they were modified on 2021-08-25.

| Record id | Published | Package weight |
| ---: | ---: | ---: |
| 2178234 | 2021-10-28 | 8 OZ/226 g |
| 2424768 | 2022-12-22 | 8 OZ/226 g |
| 2453401 | 2023-01-26 | 8 OZ/226 g |
| 2541854 | 2023-05-25 | 8 OZ/226 g |

Nothing happened to these worms. My code saw four rows and counted three updates, each one with no change in size.

Among US records with a readable weight, the release holds 270,273 extra rows like this: same barcode, same modified date as another row. In 69% of them the weight text matches the row I now keep, letter for letter. Almost all the rest say the same size in other words, such as litres in one row and fluid ounces in the other. Only 821, about 0.3%, state a different size or one that cannot be compared.

## Why one number broke and the other did not

The rate is a fraction:

<div class="math"><math display="block"><mi>rate</mi><mo>=</mo><mn>1000</mn><mo>×</mo><mfrac><mi>R</mi><mi>P</mi></mfrac></math></div>
<p class="say">R is the number of size cuts. P is the number of consecutive record pairs, my stand-in for "chances to shrink".</p>

A copy almost never adds a cut, so R hardly moves. It adds a pair every time, so P swells.

A constant swelling would still be harmless for a trend, because it cancels when you divide one year by another. This one was not constant. Copies keep the old modified date, so they pile up in old years. Counting every row made P 4.2 times too big for 2021, 1.6 times for 2022 and 1.2 times for 2023. About three quarters of the 2021 pairs vanish once the copies are gone.

A denominator that is most bloated at the start of a chart draws a lovely rising line.

Press the button.

{% include letters/copies-chart.html %}

The share of size changes that are cuts is cuts divided by cuts plus increases. P is nowhere in it. With copies it reads 64.3%, without them 65.1%. Same data, same mistake, and one number barely notices.

## The fix

Keep one row per modified date, the one published last. This is the whole function, applied to the records of one barcode:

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

## What 2.95 still does not prove

It is tempting to say the corrected line shows shrinkflation rising. It does not, not yet.

These are changes in USDA records, not packages watched on shelves, and the records are not a sample of the market. The year 2021 has only 28 cuts. The rise in the share of cuts after 2021 can only be measured in one of the two data providers, and its 95% interval includes zero once the ten largest brand owners are removed. No interval has been computed for the rise in the rate itself.

## Three questions for your own data

1. Can the same event arrive twice under a new id? Group by the business key and the event time, not by the row id, and count the groups with more than one row.
2. What does your denominator count, in words? "Rows in a table" is rarely the thing you meant.
3. Are duplicates spread evenly over time? Plot rows per real event by month before trusting any trend.

Thank you for reading, all the way down to a denominator. See you in the next letter,

<p class="sign">aansensei</p>

## Sources

<p class="src">U.S. Department of Agriculture, Agricultural Research Service. (2026). <i>FoodData Central: Branded foods</i> [Data set; October 29, 2026 release]. <a href="https://fdc.nal.usda.gov/download-datasets">https://fdc.nal.usda.gov/download-datasets</a></p>
