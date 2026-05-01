# FoxFold Writer

> 結構優先的長篇寫作 MVP。為「非線性思考、跳段寫作、寫作中容易失去上下文」的寫作者打造。
> Structure-first long-form writing tool for non-linear writers.

## 為什麼？ / Why?

傳統寫作軟體把文字綁死在線性順序上；知識管理工具又太重；AI 寫作助手通常會直接覆寫使用者的字。
這套工具把寫作流程明確分成三層：

1. **素材整理（Setup）** — 把碎片變成可編輯的條目（Entries），AI 永遠以「提案」呈現，不直接覆寫。
2. **寫作（Write）** — 中央是 TipTap 長篇編輯器；左側章節樹、右側狀態地圖只是輔助。
3. **查詢（Query Drawer）** — 檢索優先，使用者勾選後才能讓 AI 摘要。

所有的 AI 動作（補完／改寫／切分／關聯生成／摘要）都必須由使用者明確觸發。

---

## Quick start

需求：Node.js 20+。本機儲存使用 IndexedDB（不需任何後端）。

```bash
# 安裝相依套件
npm install

# 啟動開發伺服器（http://localhost:5173）
npm run dev
```

或在 Windows 直接點 `start.bat`，在 macOS/Linux 跑 `./start.sh`。

第一次開啟會自動載入示範小說資料（兩章四場 + 六個條目 + 三層狀態地圖）。
要清空重來：右上角「設定」→「危險區」→「重新載入示範資料」。

---

## 設定 AI 提供者

工具支援任何 OpenAI 相容 API。打開右上角「設定」：

| 提供者 | Base URL | API Key | 範例模型 |
|---|---|---|---|
| OpenAI | `https://api.openai.com/v1` | `sk-...` | `gpt-4o-mini` |
| OpenRouter | `https://openrouter.ai/api/v1` | `sk-or-...` | `anthropic/claude-3.5-sonnet`、`google/gemini-2.0-flash-exp:free` |
| Ollama (本機) | `http://localhost:11434/v1` | 留空或 `ollama` | `llama3.1`、`qwen2.5:7b` |
| LM Studio (本機) | `http://localhost:1234/v1` | 留空 | 使用者載入的模型 |

**API Key 只存於本機 IndexedDB，不上傳、不寫入 git。**

---

## 開發指令

```bash
npm run dev          # 開發
npm run build        # 編譯產出（dist/）
npm run preview      # 預覽 build 結果
npm run typecheck    # TypeScript 型別檢查
npm run lint         # ESLint
npm run test         # 跑 Vitest 一次
npm run test:watch   # 跑 Vitest watch mode
npm run format       # Prettier 格式化
```

---

## 手動驗證 Definition of Done 的方法

### A · 素材整理
1. 開啟 Setup 頁面。
2. 在左側貼一段中文素材。
3. 勾選「切分為條目」→ 按「產生提案」。
4. 等候 AI 回傳，下方「待審提案」會出現多個 `create` 提案。
5. 點「預覽」確認內容。「採用」會把條目寫入；「拒絕」則丟棄。
6. 在右側 Tab 中編輯任意條目，按「儲存」。
7. 從左下角下拉選一個現有條目作為「目標條目」→ 勾「補完／擴寫」→ 「產生提案」。確認原條目**不被覆寫**，而是出現新的 `append` / `branch` 提案。

### B · 寫作流程
1. 切到 Write 頁面。
2. 左側選「第一章 → 場景 1.1」，中央會出現預載草稿，可繼續寫。
3. 字數會即時更新（中文「字」與英文 words 分計）。
4. 約 0.6 秒後自動存檔，標題列出現「已儲存於 ...」。
5. 右側「狀態地圖」用 [章節 / 全書 / 材料] 三個按鈕切換，視覺語法相同。

### C · 查詢流程
1. 任一頁面，按右上角「🔍 查詢」開啟 Drawer。
2. 輸入關鍵字（例：「書店」），按 Enter 或「檢索」。
3. 結果列出符合的 entries / nodes，每個可預覽。
4. 勾選 ≥1 個條目 → 「AI 摘要選取項」。摘要僅針對勾選項，不會偷塞別的內容。
5. 「加入寫作上下文」會把選項釘到 store；下次在 Write 頁面觸發 AI 時可帶入（待整合，目前先為釘選功能）。

### D · 地圖流程
- Setup → 沒有開啟地圖（Setup 頁不放地圖避免雜訊）。
- Write → 右側可在三種地圖之間切換，著色由狀態決定：

  | 顏色 | 狀態 |
  |---|---|
  | 灰 | empty 未開始 |
  | 藍 | planned 已規劃 |
  | 黃 | in_progress 進行中 |
  | 綠 | stable 穩定 |
  | 紅 | needs_attention 待處理 |

點擊 chapter map 區塊可跳到對應節點。

---

## 已知簡化（intentional）

- 查詢用 substring + tag 比對，不做向量檢索（MVP 範圍）。
- Diff 預覽是並列 before/after，不做 token-level 紅綠標記。
- 沒有匯出 / 同步 / 版本控制。資料只存在你瀏覽器的 IndexedDB。
- 沒有桌面殼（Tauri / Electron），純 web app。要當桌面用可以用瀏覽器書籤裝成 PWA。
- 雙語只覆蓋 UI；條目內容本身保持你寫入的語言。

---

## 授權 / License

個人專案。內部使用。
