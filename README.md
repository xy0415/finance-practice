# FinQuiz（刷題網站）

公開網站：**https://xy0415.github.io/finance-practice/**

大型多科目刷題網站。首頁依「科目分類」列出各份考試／題庫，點進去即可刷題：答對顯示綠色、答錯將選錯的答案顯示紅色並標出正解，作答後附觀念與逐步詳解。「重做此題」可清除此題作答重新練習。進度保存在目前瀏覽器的 localStorage，不會跨裝置同步；無登入、追蹤、廣告或付費 API。

## 功能

作答先選取、按「送出答案」才判分（防誤觸，可改選）。三種作答模式：**練習**（即時對錯與詳解、篩選、收藏、每題筆記、單元標籤列切換、全部重刷）、**錯題複習**（答錯自動收集、依答錯次數排序、連續答對 2 次移出）、**模擬考**（隨機抽題、計時、交卷後看成績與逐題詳解）。設定區可切換深色模式、字體大小、題目/選項洗牌、答對自動下一題。鍵盤 1–4 選答案、Enter 下一題、左右鍵切題；手機可左右滑動切題。題型支援單選與計算題（數值輸入、容差判分）；詳解可附 `calculator` 欄位顯示 FC-200V 按鍵步驟。

## 目前收錄

| 科目分類 | 考試／題庫 | 內容 | 題數 |
| --- | --- | --- | ---: |
| 財務管理 | 二上期末考 | Ch6 債券評價、Ch8 投資決策、Ch9 資本預算現金流量、Ch10 資本預算與風險分析 | 97 |
| 財務管理 | 二上期末勾選計算題 | Ch6、Ch8、Ch9、Ch10（58小題） | 22 |

「二上期末考」依銘傳大學 Moodle「11501-54202 財務管理（一）」四章的六份已完成練習整理，保留原始題號、選項和重複出現的題目；依使用者指定，未加入期末勾選課本計算題於這份選擇題庫；另有獨立的22題勾選計算題庫（58小題）。題庫擷取及核對日期：2026-12-23。答案由 Moodle 作答回顧的「正確答案」取得；每題詳解為重新撰寫，少數原題條件不足處在詳解「題目補充」說明，判分維持 Moodle 指定答案。私人作答分數、帳號、學號、時間與登入資訊未放入本專案。

## 之後如何新增科目或考試（不用改程式）

每一份題庫就是 `src/data/subjects/` 資料夾裡的一個 `.json` 檔。網站會自動讀取該資料夾所有 `.json` 檔，依檔案裡寫的科目分類顯示在首頁。所以新增科目只需要：

1. 複製 `src/data/subjects/_template.json.example`，改名成例如 `economics.json`（英文小寫、不要空格），放在同一個資料夾。
2. 打開檔案，改最上面的分類與名稱：
   - `subject.name`：科目分類名稱，例如「經濟學」。同一個科目有第二份題庫時，`subject.id` 和 `subject.name` 寫一樣，就會歸在同一分類底下。
   - `exam.title`：這份題庫的名稱，例如「期中考」。
   - `order`：數字越小排越前面，不寫也可以。
3. 在 `sets` 裡列出單元（章節）：每個單元給一個英文 `id`、`group`（左側分組標題，例如「第一章」）、`title`（完整標題）、`shortTitle`（左側短標題）。
4. 在 `questions` 裡一題一題填：`id`（每題不同，建議用「單元id-q01」格式）、`setId`（屬於哪個單元）、`number`（題號）、`question`（題目）、`options`（選項，至少 2 個）、`correctIndex`（正解是第幾個選項，從 0 開始數：0＝A、1＝B、2＝C、3＝D）、`explanation`（`concept` 核心觀念、`steps` 逐步詳解、`note` 補充說明，沒有就寫 `null`，可另加 `calculator` 寫計算機按鍵步驟）。計算題把 `type` 寫 `"numeric"`，並給 `answerValue`（正解數值）、`tolerance`（容差）、`unit`（單位），`options` 可留空陣列。
5. 存檔後執行 `npm run pages` 重新建置，再把變更提交（commit）並推送（push）到 GitHub，網站就會更新。也可以直接把題目交給 Winter，請他照這個格式放進去並上線。

注意：`id` 一旦上線就不要改，作答進度是靠 `id` 記錄的，改了舊進度會對不上。

## 技術與設計

採用 Astro 7、React、Tailwind CSS 4。按鈕元件基於 [shadcn/ui](https://github.com/shadcn-ui/ui) 官方元件調整，來源與 MIT 授權見 [THIRD_PARTY.md](THIRD_PARTY.md) 及 [SHADCN-LICENSE.md](SHADCN-LICENSE.md)。設計依 [Hallmark](https://github.com/Nutlope/hallmark)（MIT 授權的設計 skill，非元件庫）的 Editorial 主題與 Floor 準則手工套用：深藍、白色與淡藍配色、簡潔資訊層級，顏色與字體集中在 CSS token，遵循減少動態效果設定。極簡留白、克制配色；桌面版題目與詳解分欄，手機改為單欄並保留底部安全區。

## 開發與驗證

建置須使用 Node.js 22.23.4 或以上（已以 Node.js 24.24.0 驗證）。

```sh
npm ci
npm audit --audit-level=high
npm test
npm run build
npm run test:ui
npm run pages
```

`npm test` 驗證每份題庫格式（科目／考試／單元／題目 id 不重複、每題有唯一答案與詳解）及財管題庫的計算核對。`npm run test:ui` 使用 @sparticuz/chromium，在 1440、390、320 像素寬度從首頁進入題庫逐題測試作答、顏色、詳解、單元切換、溢出及進度保存；需能執行 Linux Chromium。

資安：升級 Astro 與 React 整合後，針對 SVG 最佳化套件舊版 CSS 選擇器及 DOM 處理相依項加入已修補版本的精準 overrides；不要用 `npm audit fix --force` 自動降級框架。日後更新時檢查上游版本是否已解除 overrides 的需要，再完成全部測試。

發布採 GitHub Pages：`main` 分支的 `/docs`。原始碼保留於 `src/`，發布產物保留於 `docs/`；不需伺服器或秘密金鑰。修改後執行 `npm run pages` 並提交，GitHub Pages 會重新部署。可從提交歷史還原版本。驗證紀錄見 [VERIFICATION.md](VERIFICATION.md)。


## 學期與考試類型欄位

題庫 JSON 可加兩個欄位，首頁會依「學期 → 科目 → 考試 → 單元」分類：

- `term`（最外層）：學期，如 `"二上"`、`"二下"`、`"三上"`。首頁學期篩選 chips 依資料自動產生；缺欄位歸入「未分類」。
- `exam.type`：考試類型，如 `"期中"`、`"期末"`、`"小考"`、`"作業"`、`"練習"`，顯示為考試列上的標籤；缺欄位不顯示標籤。

範例見 `src/data/subjects/_template.json.example`。


## iPhone 網頁 App（PWA）

1. 使用 Safari 開啟正式網站，等首頁完整載入。
2. 分享 → 加入主畫面 → 開啟「打開為網頁 App」→ 加入。
3. 從 FinQuiz 圖示首次開啟時保持網路連線，讓題庫和介面完成快取。之後可離線刷題；瀏覽器仍可能因儲存空間不足或清除網站資料而移除快取。

App 與 Safari 若使用不同儲存空間，可先在原 Safari「設定 → 作答紀錄備份」備份，再在主畫面 App 的同一區域還原。還原前會提示確認；所有備份皆只在本機，不會上傳、沒有跨裝置自動同步。

PWA 使用相同的 GitHub Pages 路徑 `/finance-practice/`，不改既有題庫與 localStorage 欄位。每次 `npm run build` 自動產生無外部依賴的 service worker，完整快取該次發布的頁面、程式及圖示。新版會在使用者關閉舊頁面後啟用，不會強制重整作答中的頁面。若需要新版，請連網並關閉再重新開啟 App。

驗證：`npm run build` 後執行 `npm run test:pwa`，測試 manifest、圖示、service worker 啟用、離線重新載入與作答、跨隔離瀏覽器環境的本機備份還原；實體 iPhone 安裝仍需裝置實測。
