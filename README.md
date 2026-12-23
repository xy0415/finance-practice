# 財務管理題庫

公開網站：**https://xy0415.github.io/finance-practice/**

依銘傳大學 Moodle「11501-54202 財務管理（一）」四章的六份已完成練習整理，共 **97 題**。保留原始題號、選項和重複出現的題目；依使用者指定，未加入期末勾選課本計算題。題庫擷取及核對日期：2026-12-23。

| 章節 | 練習 1 | 練習 2 | 合計 |
| --- | ---: | ---: | ---: |
| Ch6 債券評價 | 15 | 20 | 35 |
| Ch8 投資決策 | 10 | 15 | 25 |
| Ch9 資本預算現金流量 | 17 | — | 17 |
| Ch10 資本預算與風險分析 | 20 | — | 20 |

## 使用

選擇單元與題號後，點選一個答案。答對顯示綠色；答錯將選錯的答案顯示紅色、正解顯示綠色，並提供觀念與逐步詳解。計算題含公式、代入、計算結果及必要假設。「重做此題」可清除此題作答重新練習。

進度保存在目前瀏覽器的 localStorage，不會跨裝置同步。無登入、追蹤、廣告或付費 API。若儲存空間不可用，仍可於本次瀏覽中練習。初次載入後作答不需向 Moodle 請求資料。

## 技術與設計

採用 Astro 5、React、Tailwind CSS 4。按鈕元件基於 [shadcn/ui](https://github.com/shadcn-ui/ui) 官方元件調整，沿用其中性色階、細邊框、元件間距與鍵盤焦點規則；[Astro 官方整合指引](https://ui.shadcn.com/docs/installation/astro)。按鈕來源與 MIT 授權見 [THIRD_PARTY.md](THIRD_PARTY.md) 及 [SHADCN-LICENSE.md](SHADCN-LICENSE.md)。

桌面版使用全螢幕工作區，題目與詳解分欄；手機改為單欄，文字自動換行，底部保留安全區空間。僅首次進入頁面有一次淡入，遵循減少動態效果設定。

## 資料核對與限制

答案由 Moodle 作答回顧的「正確答案」取得，未使用使用者當次選擇推測答案。97 題的選項及正解已逐項對照原始頁面；原頁題幹均為文字，未發現待補的題目圖片或表格。私人作答分數、帳號、學號、時間與登入資訊未放入本專案。

每題詳解為重新撰寫。少數原題條件不足，練習判分維持 Moodle 指定答案，另在詳解的「題目補充」說明，避免把特例視為通則。包括：

- 半年付息債券精確價格約 97,378.93 元，原選項 97,377 元為最近答案。
- 財務損平點約 597.05 單位，原選項誤用金額符號；整數且 NPV 不得為負時應取 598 單位。
- 「PI 能力」題門檻 0 的定義不明；標準 PI 的接受門檻為 1，與淨獲利指數不同。
- 營業租賃題依舊式承租人會計觀念作答，現行 IFRS 16 大多須認列使用權資產與租賃負債。
- 折價／溢價債券殖利率高低比較、MIRR 接受決策、不同年限 EAA 等題，均明示必要前提。
- 第十章停車場題移除句尾多出的左括號；第六章重複選項保留並註明。

核對資料：[IFRS 16](https://www.ifrs.org/issued-standards/list-of-standards/ifrs-16-leases/)、[Moody’s 信用評等定義](https://www.moodys.com/web/en/us/solutions/ratings/understanding-ratings.html)、[中華信評評等定義](https://www.taiwanratings.com/tw/E/Understanding_TRC_Definition08062010_ch.pdf)。

## 開發與驗證

```sh
npm ci
npm test
npm run build
npm run test:ui
npm run pages
```

`npm run test:ui` 使用 @sparticuz/chromium 提供的測試瀏覽器，在 1440、390、320 像素寬度逐題測試作答、顏色、詳解、單元切換、溢出及進度保存。需能執行 Linux Chromium；其他系統可改用 Playwright 對應的瀏覽器。

發布採 GitHub Pages：`main` 分支的 `/docs`。原始碼保留於 `src/`，發布產物保留於 `docs/`；不需伺服器或秘密金鑰。修改後執行 `npm run pages` 並提交，GitHub Pages 會重新部署。可從提交歷史還原版本。

驗證紀錄見 [VERIFICATION.md](VERIFICATION.md)。
