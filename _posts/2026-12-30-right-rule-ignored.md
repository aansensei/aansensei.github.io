---
title: "I wrote the right rule. Then I ignored it."
date: 2026-12-30
project: Macro Event Lab
project_url: "https://aansensei.dev/macro-event-lab/"
code_url: "https://github.com/aansensei/macro-event-lab/blob/main/pipeline/src/macro_event_lab/arena/gasoline.py"
gist: "My November CPI note held a gasoline rule that pointed to 0.2 percent or below. I forecast 0.3 anyway. The figure was -0.1. The rule was right, and I never filled it in."
languages:
  vi:
    title: "Mình viết đúng quy tắc. Rồi mình lơ nó đi."
    gist: "Bài dự báo CPI tháng 11 của mình có sẵn một quy tắc về giá xăng, chỉ ra mức 0,2 phần trăm trở xuống. Mình vẫn dự báo 0,3. Con số thật là -0,1. Quy tắc đúng, chỉ là mình chưa bao giờ điền số vào nó."
  ja:
    title: "ルールは｛正｜ただ｝しかった。でも、｛無視｜むし｝しました。"
    gist: "｛私｜わたし｝の11｛月｜がつ｝のCPI｛予測｜よそく｝のノートには、ガソリンのルールがありました。｛答｜こた｝えは「0.2パーセント｛以下｜いか｝」。それでも｛予測｜よそく｝は0.3にしました。｛実際｜じっさい｝は-0.1。ルールは｛正｜ただ｝しかったのに、｛数字｜すうじ｝を｛入｜い｝れていなかったのです。"
wax: "#b8432f"
wax_night: "#cf5a44"
drawing: pump
---
Hi, everyone!

Where were you, and what were you doing, at 7:30 a.m. on 10 December, when the November consumer price number came out? I was at Peet's Coffee, saying, "Can I have a large iced vanilla matcha latte with almond milk and no simple syrup?" No simple syrup, so the latte was unsweetened, and so was the news.

<div class="letter-art" data-scene="pumpday" role="img" aria-label="Pixel art of a coffee shop at 7:30. A student in a red sweater holds an iced matcha latte and says no syrup. The screen reveals minus 0.1 percent and the student gapes, while the gas station sign outside reads 3.46"><i></i></div>

The number was -0.1 percent. Prices went down. I had forecast 0.3 percent up, in writing, with a range of 0.0 to 0.6. That range was supposed to be a safety net. The real figure fell through it and kept going.

The embarrassing part is not the miss. Forecasts miss. The embarrassing part is that the same note, a few lines further down, held the rule that predicted it.

## The rule and the number lived in the same note

On 25 November I published my forecast for November CPI. Section 3 says 0.3 percent. A few lines below that, the same section says:

> If the average retail price of gasoline in November fell by more than about 3 percent over October, the print is at 0.2 or below.

The rule is a fraction with a trigger:

<div class="math"><math display="block"><mi>change</mi><mo>=</mo><mfrac><mrow><mi>November</mi><mo>−</mo><mi>October</mi></mrow><mi>October</mi></mfrac></math></div>
<p class="say">The change in the average pump price, as a fraction of October's price. The rule fires when it is below minus 3 percent.</p>

So I wrote an "if", chose a "then" that ignored it, and never looked at the "if". The note even promised not to use anything published since the previous release, and then made one of its own conditions depend on exactly that. A rule nobody fills in is decoration.

## The pump had been talking for weeks

| Reading | Average regular gasoline | Against October |
| --- | ---: | ---: |
| October, four weekly readings | $4.31 | |
| November, the four readings public on 25 November | $3.90 | about 10% lower |
| November, all five readings | $3.82 | about 11% lower |

On the day I committed 0.3, the rule was already firing. The trigger was 3 percent. The pump said 10.

Drag the price and watch the rule and the forecast disagree.

{% include letters/gas-slider.html %}

## What I did about it

On 8 December, two days before the release, I finally looked, and wrote a short note: my own rule points to 0.2 or below.

Did I change the forecast? No. It was already in the ledger, where every row is hashed with the one before it. That feels bad on the day, and it is exactly why the ledger exists. A forecast I can quietly improve after peeking is not a forecast. It is a diary with ambitions.

## Then the real number came

The first published figure was -0.1 percent. A miss of 0.4&nbsp;points, below my whole range.

The rule held. In the BLS report, gasoline fell 8.6 percent after seasonal adjustment and 11.3 percent before it, and it was the largest contributor to the drop. My rule never said which of the two it meant. Here both are far past 3 percent, so the question did not matter. That is luck, not design.

A few honest edges:

1. The rule gave a side, 0.2 or below. It did not predict -0.1.
2. I was in company. All eight model forecasts recorded before the release missed too, and all of them missed high. Company is not a defense.
3. One month proves nothing about anyone's method.

The site already has the dry version of this story, with the full review: [Consumer prices fell in November. My forecast stayed too high.](https://aansensei.dev/macro-event-lab/?page=notes&note=2026-12-10_cpi_november_review) This letter is the one with the jokes.

## What I did with it

I added a contestant to the arena: a ridge regression with one extra input, the gasoline price change using only weekly prices public on the forecast date. On 298 months of history it had a root mean squared error of 0.2258 points, against 0.335 for the plain ridge.

That is a replay, and I added the contestant after I knew the answer, so it proves nothing about the future and I will not call it the best model. The page says so next to its name. December is its first fair test. My own December CPI forecast is -0.1 percent, written down with the pump price next to it this time.

The same fortnight, my November jobs forecast was +100,000 and the first print was -6,000, below the 30,000 to 170,000 range I had written. Another range with no room for a bad month. I am collecting these.

## Three questions for your own forecasts

1. Does every "if" in your note have a number written next to it before you pick the "then"?
2. Does your rule say whether it works before or after seasonal adjustment? Mine did not.
3. Read your rule and your single number side by side. Do they agree with each other?

<details class="surprise" markdown="1">
<summary>One more thing. Open before the new year.</summary>

Right now two forecasts of mine sit in the public ledger, signed before their answers exist. December jobs: +60,000, released on 8 January. December CPI: -0.1 percent, released on 13 January. Each note has a fingerprint, a SHA-256 hash, recorded in the ledger:

<p>Jobs note: <code style="word-break:break-all">c2a2e26f132770e40b08748390e716d81c5fc79172380833e69755375abf88b7</code></p>
<p>CPI note: <code style="word-break:break-all">6f3da7dad6ad6ef8543befc6e4bf37982bc70c45e5528641f180d9abe5ece80e</code></p>

Change one comma in a note after the release and its fingerprint changes completely. So on 13 January you may check my homework. Tell me if I cheated.

</details>

The year is nearly over. I wish you a peaceful 2027, with calm mornings, good health and only the good kind of surprises. Prices can do what they like.

Thank you for reading, all the way down to a gas pump. See you in the next letter,

<p class="sign">aansensei</p>

## Sources

<p class="src">U.S. Bureau of Labor Statistics. (2026, December 10). <i>Consumer Price Index, November 2026</i> [News release]. <a href="https://www.bls.gov/news.release/archives/cpi_12102026.htm">https://www.bls.gov/news.release/archives/cpi_12102026.htm</a></p>
<p class="src">U.S. Energy Information Administration. (2026). <i>Weekly U.S. regular all formulations retail gasoline prices</i> [GASREGW; Data set]. FRED, Federal Reserve Bank of St. Louis. <a href="https://fred.stlouisfed.org/series/GASREGW">https://fred.stlouisfed.org/series/GASREGW</a></p>
