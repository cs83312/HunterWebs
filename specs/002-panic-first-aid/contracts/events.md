# Contract: 使用紀錄事件（FR-020）

元件在 `<panic-kit>` 元素上發出 `CustomEvent`，設定為 `bubbles: true` 和 `composed: true`。宿主頁面可以在 `document` 上監聽。元件本身**不會**把事件送到任何伺服器。

## 事件清單

| 事件名稱 | 觸發時機 | `detail` |
|----------|----------|----------|
| `panickit:open` | 對話層開啟 | `{ source, slug?, contentVersion }` |
| `panickit:situation-select` | 進入某個狀況的指引，包含從深連結直接進入 | `{ source, slug, contentVersion }` |
| `panickit:template-copy` | 按下複製按鈕 | `{ slug, templateId, result, contentVersion }` |
| `panickit:close` | 對話層關閉 | `{ lastView, contentVersion }` |

## 欄位定義

```ts
type Source = 'launcher' | 'deeplink' | 'api' | 'switch' | 'menu';

interface OpenDetail            { source: Source; slug?: string; contentVersion: string }
interface SituationSelectDetail { source: Source; slug: string;  contentVersion: string }
interface TemplateCopyDetail    { slug: string; templateId: string;
                                  result: 'clipboard' | 'fallback' | 'manual';
                                  contentVersion: string }
interface CloseDetail           { lastView: 'menu' | string /* slug */; contentVersion: string }
```

- **`result` 的值**：
  - `clipboard`：使用 Clipboard API 複製成功
  - `fallback`：使用 execCommand 備援複製成功
  - `manual`：兩種方式都失敗，已提示使用者手動複製
- **SC-005 的計算**：複製使用率 = `template-copy` 事件數 ÷ `situation-select` 事件數。

## 隱私規則（不可違反）

- **禁止的內容**：`detail` 中**禁止**出現範本文字、剪貼簿內容、使用者輸入、網址 query 字串、Cookie，或任何裝置與使用者識別碼。
- **dataLayer 格式**：`analytics="datalayer"` 時，元件額外執行以下程式，欄位和事件 `detail` 相同，不會加入其他資料。只有在宿主頁面已經取得追蹤同意時，才應該開啟這個設定。

  ```js
  window.dataLayer.push({ event: 'panickit_<type>', ...detail })
  ```

## 宿主頁面串接範例

```js
document.addEventListener('panickit:template-copy', (e) => {
  if (hasAnalyticsConsent()) gtag('event', 'panickit_template_copy', e.detail);
});
```
