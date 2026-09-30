# Contract: 嵌入 API（宿主頁面 ↔ 心慌急救包元件）

**Consumers**: HunterWebs 各頁面（001 平台）、任何想嵌入急救包的靜態頁面
**Stability**: 對外公開的介面。屬性名稱、事件名稱、hash 格式一旦變更，就屬於破壞性變更。

## 1. 載入

```html
<!-- 一般 script（IIFE），會自動註冊 <panic-kit> -->
<script src="https://<cdn>/panic-kit/v1/panic-kit.iife.js" defer></script>

<!-- 或 ES module -->
<script type="module" src="https://<cdn>/panic-kit/v1/panic-kit.js"></script>
```

- 載入後會註冊自訂元素 `<panic-kit>`，並提供全域物件 `window.PanicKit`。
- 同一頁重複載入時不會出錯：如果 `<panic-kit>` 已經註冊過，就略過註冊。

## 2. 宣告式嵌入

```html
<panic-kit
  content-src="https://docs.google.com/spreadsheets/d/e/<id>/pub?output=csv"
  line-url="https://lin.ee/<company-oa>"
  launcher="floating"
  analytics="events">
</panic-kit>
```

| 屬性 | 必填 | 值 | 預設 |
|------|------|----|------|
| `content-src` | 否 | 內容的網址，格式見 [content-schema.md](./content-schema.md) | 只使用內建內容 |
| `line-url` | 否 | `https://` 開頭的 LINE 網址 | 不顯示延伸入口 |
| `launcher` | 否 | `floating` \| `none` | `floating` |
| `analytics` | 否 | `events` \| `datalayer` | `events` |

- **數量限制**：同一頁只能有一個 `<panic-kit>`。第二個會被忽略，並在 console 顯示警告。
- **入口按鈕**：`launcher="floating"` 時，在右下角顯示「心慌急救包」按鈕。它的位置會避開 safe-area，而且 `z-index` 可以用 CSS 變數 `--panic-kit-z` 調整。

## 3. 程式化 API

```ts
interface PanicKitAPI {
  open(slug?: string): void;   // 不帶參數開啟選單；帶 slug 直接開指引；slug 為 'other' 開通用指引
  close(): void;               // 關閉並還原 hash、捲動位置、焦點
  readonly isOpen: boolean;
  readonly version: string;    // 元件版本（semver）
}
declare global { interface Window { PanicKit: PanicKitAPI } }
```

- 宿主頁面可以自己放入口，例如導覽列的連結或首頁卡片（FR-014）：

  ```html
  <a href="#panic" onclick="PanicKit.open(); return false;">心慌急救包</a>
  ```

  即使 JS 還沒載入完成，`href="#panic"` 也能在元件載入後由深連結開啟。
- **未知 slug**：`open(slug)` 收到不認得的 slug 時，會開啟選單並提示「找不到這個狀況」，不會拋出錯誤。

## 4. 深連結（FR-015）

| URL hash | 行為 |
|----------|------|
| `#panic` | 開啟選單 |
| `#panic/<slug>` | 直接開啟該狀況的指引 |
| `#panic/other` | 開啟通用冷靜指引 |

- **網址更新**：開啟和切換時用 `history.replaceState` 更新 hash，不會新增瀏覽紀錄。
- **關閉時**：把 hash 還原成開啟前的值。
- **hash 監聽**：元件載入後會監聽 `hashchange`，所以宿主頁面內的 `#panic/...` 連結可以隨時觸發開啟。
- **分享按鈕**：複製的是 `location.origin + location.pathname + '#panic/<slug>'`，不包含原頁的 query 參數，避免洩漏資訊。

## 5. 對宿主頁面的保證

「不遺失原頁操作」的具體承諾：

1. 開啟與關閉都**不會**重新載入頁面、不會跳轉，也不會改動宿主頁面的 DOM（`<panic-kit>` 自身除外）。
2. 開啟時會鎖住背景捲動，關閉時還原到**開啟前的捲動位置**。
3. 關閉後，焦點回到開啟元件的元素：入口按鈕，或呼叫 `open()` 時正在聚焦的元素。
4. 樣式放在 Shadow DOM 中，元件不會影響宿主頁面的 CSS，宿主頁面的 CSS 也不會影響元件。宿主頁面只能透過公開的 CSS 變數調整外觀。
5. 元件**不會**自己發出任何網路請求，除了抓取 `content-src` 的內容。
6. 所有錯誤都不會中斷宿主頁面：內容抓不到、剪貼簿被拒時，元件改用備援方式，並在 console 顯示警告。

## 6. 可調整的 CSS 變數

| 變數 | 用途 | 預設 |
|------|------|------|
| `--panic-kit-accent` | 主色（按鈕、步驟編號） | `#2f6f5e` |
| `--panic-kit-z` | 入口與對話層的 z-index | `2147483000` |
| `--panic-kit-font` | 字體 | 系統字體（包含 Noto Sans TC） |
| `--panic-kit-launcher-offset` | 入口按鈕和右下角的距離 | `16px` |
