# 刷題網站

公開網站：**https://xy0415.github.io/finance-practice/**

大型多科目刷題網站。首頁依「科目分類」列出各份考試／題庫，點進去即可刷題：答對顯示綠色、答錯將選錯的答案顯示紅色並標出正解，作答後附觀念與逐步詳解。「重做此題」可清除此題作答重新練習。進度保存在目前瀏覽器的 localStorage，不會跨裝置同步；無登入、追蹤、廣告或付費 API。

## 目前收錄

| 科目分類 | 考試／題庫 | 內容 | 題數 |
| --- | --- | --- | ---: |
| 財務管理 | 二上期末考 | Ch6 債券評價、Ch8 投資決策、Ch9 資本預算現金流量、Ch10 資本預算與風險分析 | 97 |
| 財務管理 | 二上期末勾選計算題 | 2026/12/25 最新勾選範圍，英文原題與中文詳解，自行核對 | 22 |

「二上期末考」依銘傳大學 Moodle「11501-54202 財務管理（一）」四章的六份已完成練習整理，保留原始題號、選項和重複出現的題目；原有97題線上練習獨立保留；期末勾選課本計算題另列於「二上期末勾選計算題」。題庫擷取及核對日期：2026-12-23。答案由 Moodle 作答回顧的「正確答案」取得；每題詳解為重新撰寫，少數原題條件不足處在詳解「題目補充」說明，判分維持 Moodle 指定答案。私人作答分數、帳號、學號、時間與登入資訊未放入本專案。

## 之後如何新增科目或考試（不用改程式）

每一份題庫就是 `src/data/subjects/` 資料夾裡的一個 `.json` 檔。網站會自動讀取該資料夾所有 `.json` 檔，依檔案裡寫的科目分類顯示在首頁。所以新增科目只需要：

1. 複製 `src/data/subjects/_template.json.example`，改名成例如 `economics.json`（英文小寫、不要空格），放在同一個資料夾。
2. 打開檔案，改最上面的分類與名稱：
   - `subject.name`：科目分類名稱，例如「經濟學」。同一個科目有第二份題庫時，`subject.id` 和 `subject.name` 寫一樣，就會歸在同一分類底下。
   - `exam.title`：這份題庫的名稱，例如「期中考」。
   - `order`：數字越小排越前面，不寫也可以。
3. 在 `sets` 裡列出單元（章節）：每個單元給一個英文 `id`、`group`（左側分組標題，例如「第一章」）、`title`（完整標題）、`shortTitle`（左側短標題）。
4. 在 `questions` 裡一題一題填：`id`（每題不同，建議用「單元id-q01」格式）、`setId`（屬於哪個單元）、`number`（題號）、`question`（題目）、`options`（選項，至少 2 個）、`correctIndex`（正解是第幾個選項，從 0 開始數：0＝A、1＝B、2＝C、3＝D）、`explanation`（`concept` 核心觀念、`steps` 逐步詳解、`note` 補充說明，沒有就寫 `null`）。
5. 存檔後執行 `npm run pages` 重新建置，再把變更提交（commit）並推送（push）到 GitHub，網站就會更新。也可以直接把題目交給 Winter，請他照這個格式放進去並上線。

注意：`id` 一旦上線就不要改，作答進度是靠 `id` 記錄的，改了舊進度會對不上。

## 技術與設計

採用 Astro 5、React、Tailwind CSS 4。按鈕元件基於 [shadcn/ui](https://github.com/shadcn-ui/ui) 官方元件調整，來源與 MIT 授權見 [THIRD_PARTY.md](THIRD_PARTY.md) 及 [SHADCN-LICENSE.md](SHADCN-LICENSE.md)。設計依 [Hallmark](https://github.com/Nutlope/hallmark)（MIT 授權的設計 skill，非元件庫）的 Editorial 主題與 Floor 準則手工套用：暖白紙面、粗墨線配細線、目錄式列、方角、印刷綠點綴，顏色與字體集中在 CSS token，遵循減少動態效果設定。極簡留白、克制配色；桌面版題目與詳解分欄，手機改為單欄並保留底部安全區。

## 開發與驗證

```sh
npm ci
npm test
npm run build
npm run test:ui
npm run pages
```

`npm test` 驗證每份題庫格式（科目／考試／單元／題目 id 不重複、每題有唯一答案與詳解）及財管題庫的計算核對。`npm run test:ui` 使用 @sparticuz/chromium，在 1440、390、320 像素寬度從首頁進入題庫逐題測試作答、顏色、詳解、單元切換、溢出及進度保存；需能執行 Linux Chromium。

發布採 GitHub Pages：`main` 分支的 `/docs`。原始碼保留於 `src/`，發布產物保留於 `docs/`；不需伺服器或秘密金鑰。修改後執行 `npm run pages` 並提交，GitHub Pages 會重新部署。可從提交歷史還原版本。驗證紀錄見 [VERIFICATION.md](VERIFICATION.md)。

## 期末勾選計算題與後續整合

所有新增科目與題庫統一加入本網站 https://xy0415.github.io/finance-practice/ 。沿用科目分類與獨立題庫檔，不另建立刷題網站。

計算題來源為使用者提供的「財管期末_新版勾選題庫.pdf」，勾選範圍已於2026-12-25對照 Moodle 財二乙財管「115-1 期末考勾選習題」（https://moodle4-01.mcu.edu.tw/mod/resource/view.php?id=41454）。收錄 CH6：4、6、16、24；CH8：12、13、15、19、25、33、34；CH9：4、11、14、17、27；CH10：8、10、11、14、19、21。共22題，保留原題所有小題與中文詳解；表格改成具名資料列，CH10第19題附上第14題共用條件。

計算題使用 `type: "calculation"`，先自行計算，再點選「查看答案與詳解」；只有選擇「答對」或「需複習」才計入進度，屬自行核對結果，並非自動批改。題庫與舊97題使用不同且固定的題目ID，沿用同一個 localStorage 進度。可用 `node tests/calculation-ui.mjs` 驗證22題在1440、390、320像素的顯示、展開詳解、自評、重做、進度保存與原選擇題相容性。

### 答案核對（2026-12-25）

已依原題獨立重算22題，並對照Moodle教師上傳的四章參考解答。第六章題目摘錄未明示面額，詳解先以F給一般答案，再將面額1,000美元列為明示的數值前提。第十章第11題若要求整顆銷量，至少6,625顆。完整精度與參考解答的0.01美元取位差異、PI定義、實質現金流等前提均列於詳解補充；可執行 `python scripts/audit-selected-answers.py` 重現全部22題數值核對。
