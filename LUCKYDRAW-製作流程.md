# LUCKYDRAW — 製作流程、工具、模型、方法

> 專案名稱：`lucky-spin`（Lucky Wheel 抽獎應用）
> 倉庫：https://github.com/chengkaho98-svg/luckydraw
> 文件生成日期：2026-12-07
> 用途：記錄整個專案係點樣由零建到而家嘅狀態，包括工具鏈、AI 模型、核心方法同關鍵技術決策。

---

## 1. 專案概述

一個**公司年度派獎用嘅抽獎輪盤 Web 應用**：

- 全螢幕可拖拽 / 甩尾（fling）嘅 3D 風格 SVG 輪盤
- 禮物清單、參與人數、每人中獎上限
- 每樣禮物獨立「中獎機率」（slider）＋「存貨數量」（抽完自動變 0% 但**唔會消失**，保留喺輪盤上面）
- 公司企業藍（Navy `#12244D`）＋ 香檳金主題，藍白交替扇形
- 設定彈窗（gear 齒輪）用**書面語**
- localStorage 持久化（refresh 唔會 reset）
- 中獎彈窗 + 彩帶 + 音效（Web Audio）
- 拖拽甩尾 = 真實抽獎（指針會精準落喺中獎格）；細力甩 = 抽獎無效 + 提示

**技術棧**：React 18 + Vite 5 + 純 CSS（零 UI 庫）＋ 零第三方動畫庫（自研 SVG + requestAnimationFrame 引擎）。

---

## 2. 製作流程（時間線）

| # | 階段 | 內容 | 對應 commit |
|---|------|------|-----------|
| 1 | **初始化** | 建立 Vite + React 專案、Vercel Pages deploy workflow（後移除） | `01993c4` → `aeaf6a3` |
| 2 | **核心功能** | 抽獎邏輯、SVG 輪盤、pointer 落點修正（`rot ≡ -mid mod 360`） | `4726b01` |
| 3 | **視覺升級** | 全螢幕輪盤、gear 設定彈窗、隱藏機率、公司 logo hub、存貨自動扣減 | `34bb5bf` `cf583e9` |
| 4 | **主題定型** | 企業藍 + 香檳金主題；藍白交替扇形（參考實物相片） | `5758037` `7fa72c2` |
| 5 | **交互升級** | 移除支架 + 放大輪盤 + +30% 開始按鈕 + 全螢幕 toggle；設定文字改書面語 | `1ff1783` |
| 6 | **拖拽交互** | Pointer 拖轉輪盤（grab 中斷動畫、甩尾慣性） | `08a20e9` |
| 7 | **甩尾 = 真實抽獎** | 甩尾速度 → 圈數 + 時長，精確減速停喺中獎格；細力甩（< 0.15 deg/ms）= 無效 + 提示 | `f17008a` |
| 8 | **持久化** | localStorage 存所有設定（禮物、機率、存貨、歷史、靜音），refresh 唔 reset；加「重置為預設」按鈕 | `438efea` |

> **現況**：`src/App.jsx` 有一處**未提交**改動（0 存貨保留喺輪盤、機率 0、spin guard），尚未 commit/push。

---

## 3. 工具鏈（Tools）

### 3.1 開發環境
| 工具 | 用途 |
|------|------|
| **Node.js 22**（Windows） | 執行環境 |
| **npm** | 包管理（`npm.cmd`，Windows） |
| **Vite 5.4** | 開發 server + 構建工具 |
| **PowerShell 7（pwsh）** | 執行指令、git、build |
| **DeepSeek Harness（DSH）** | 本 coding agent 嘅執行環境（Web GUI + 工具鏈） |
| **Git + GitHub** | 版本管理，remote `main` 分支 |

### 3.2 前端
| 工具 | 用途 |
|------|------|
| **React 18.3** | UI 框架（functional components + hooks） |
| **@vitejs/plugin-react** | Vite 用 React |
| **純 CSS**（`index.css`） | 樣式（CSS variables + 無 UI 庫） |
| **SVG** | 輪盤（path 扇形、gradient、filter） |
| **Pointer Events** | 拖拽 / 甩尾（`onPointerDown/Move/Up` + `setPointerCapture`） |
| **requestAnimationFrame** | 動畫幀循環 |
| **Web Audio API** | 音效（tick、fanfare） |
| **localStorage** | 持久化 |
| **Fullscreen API** | 全螢幕 toggle |
| **Node test（`tests/engine-test.mjs`）** | 引擎單元測試（stubbed rAF / performance） |

### 3.3 部署
- **GitHub Pages**（`chengkaho98-svg.github.io/luckydraw`）
- Vercel Pages workflow 已建立後移除（`658078d`）

---

## 4. AI 模型（Models）

本專案由 **DeepSeek Harness（DSH）coding agent** 協作完成。

| 項 | 內容 |
|----|------|
| **模型系列** | **Qwen 3.8**（Qwen 3.8-27B 系列） |
| **Route** | `z6qwenq3` provider → `z6-qwen-3.8-128K`（128K context） |
| **角色** | 負責所有程式碼撰寫、除錯、refactor、build、git 操作 |
| **驗證方式** | Node 單元測試 + `vite build` + HMR log（browser / vision 工具喺該模型下唔可用，所以**唔靠截圖驗證**） |

> 註：session 期間曾喺幾個 Qwen 3.8 版本之間切換過（context checkpoint 有記錄），而家呢個 turn 行緊 `z6-qwen-3.8-128K`。

---

## 5. 核心方法（Methods）

### 5.1 輪盤幾何 — 均分扇形 + 隱藏機率
- 畫面扇形**一律均分**：slice `i` 佔 `[i*seg, (i+1)*seg)`，`seg = 360/n`
- **唔喺畫面顯示機率**（公司要求）；真實機率只喺設定彈窗
- 座標約定：`a-座標 → 螢幕角度 = a - 90`，所以 `a=0` 正正係指針所在嘅頂部

### 5.2 落點計算（pointer 一定停喺中獎格）
- 輪盤用 CSS `rotate()` 旋轉（順時針為正）
- 目標中點 `mid` 要停喺指針（頂部）：**`rot ≡ -mid (mod 360)`**
- 加「格內落點 jitter」：按真實權重分佈（大獎傾向格中線、細機率偏側），令視覺自然又唔穿幫
- 公式：`landing = (-mid + jitter) mod 360`；`final = startRot + turns*360 + Δ`

### 5.3 抽獎 — `drawByWeight(weights)`（單一抽獎入口）
- 按真實權重抽一次，返回 index
- **全零權重 = 平均分**（fallback）
- **button spin** 同 **drag fling** 共用同一個 `drawByWeight`，確保公平性一致

### 5.4 動畫引擎（`wheel-engine.js`，純函數、無 React 依賴）
| 函數 | 用途 | 關鍵參數 |
|------|------|---------|
| `spinOne` | 按鈕 spin：5 圈、T=4200ms、damping 3.2（easeOutQuart-ish）、權重偏置 jitter | `T=4200`, `turns=5` |
| `inertialSpin` | 慣性甩尾（純物理、唔派獎）：指數摩擦減速 | `FRICTION=0.97`, `STOP_V=0.02`, `MAX_V=8` |
| `flingTo` | 甩尾抽獎：先按真實權重抽好 result，再按甩尾速度決定圈數，精確減速停喺中獎格 | 2~8 圈、T 3.2~5.6s |
| `drawByWeight` | 權重抽一次 | — |
- **每個動畫都返回 `cancel()`**（rAF + stopped flag），可被 grab 中斷

### 5.5 拖拽 / 甩尾交互（Pointer Events）
- `onPointerDown`：ignore button≠0、ignore hub 中心、`preventDefault`、`cancelActive()`、init dragRef、`setPointerCapture`
- `onPointerMove`：delta wrap ±180、**指數平滑** `v = 0.75v + 0.25*(delta/dt)`（避免手抖）、tick on seg change
- `endDrag`：
  - `totalMove < 8deg` → 當 click，唔觸發
  - `avg < 0.15 deg/ms` → **抽獎無效** + 「💪 甩得太細力」提示 + 短慣性
  - 否則 → `drawByWeight` + `flingTo`（onDone → 派獎 + fanfare）
- **grab 中斷動畫**：手指一抝住就 `cancelActive()` + 中止派獎

### 5.6 存貨 + 機率重新分配（App 層）
```js
// 0 存貨嘅禮物保留喺輪盤(機率 0),唔會消失
const inStock = all.filter((g) => stockOf(g) > 0)
const t = inStock.reduce((s, g) => s + weightOf(g), 0)
return all.map((g) => {
  const rem = stockOf(g)
  if (rem <= 0) return { name: g, weight: 0, pct: 0, remaining: rem } // 已派完:機率 0
  if (t === 0)  return { name: g, weight: 1, pct: 1/inStock.length, remaining: rem }
  return { name: g, weight: weightOf(g), pct: weightOf(g)/t, remaining: rem }
})
```
- 抽中即扣減存貨
- 剩 0 份 → 權重 0 / pct 0，**保留喺輪盤**，剩餘機率按有存貨嘅重新分配
- `noGifts`（無禮物）/ `allGivenOut`（全數派完）→ disable spin 按鈕

### 5.7 持久化（`storage.js`）
- 單一 key `luckydraw-settings-v1`
- **lazy init**（`useMemo(() => loadSettings(), [])`）+ **write-back effect**（任何欄位變就 `saveSettings`）+ **reset 按鈕**（`clearSettings`）
- 儲存失敗（空間爆 / private mode）靜默處理，唔會阻住用家
- ⚠️ localStorage 係跟「瀏覽器 + 網址」綁嘅（換 browser / port / private window = 新空白設定）

### 5.8 狀態管理（React hooks）
- `useState` / `useMemo` / `useCallback` / `useRef` / `useEffect`
- **`forwardRef` + `useImperativeHandle`** → `{ spinTo(idx) }`；App 經 `wheelSpinRef.current?.spinTo(idx)` 調用
- `onLanded(idx)` → 扣減存貨 + setWinner + 加入 history

---

## 6. 關鍵技術決策 / 踩坑記錄

| 問題 | 解決 |
|------|------|
| `wheelSpinRef.current is not a function` | 用 `.spinTo(idx)` |
| pointer 落點 ≠ 中獎格 | 用 cumulative-pct slice 幾何 + 正確落點角 `rot ≡ -mid (mod 360)` |
| HMR `PALETTE is not defined`（stale module graph） | clean reload |
| `git push` rejected（remote 被外部 advance） | 先 `git pull --rebase origin main` 再 push（多次） |
| node_modules 被 stage | `git rm --cached` + `.gitignore` |
| Windows OneDrive 令 `edit` 工具 EIO（`ReplaceFileW EIO Win32 32`，Vite/OneDrive 攞住 write handle） | 寫 `.new` 暫存檔 → `Move-Item -Force` 覆蓋原檔（普通 Copy/Move 可行，in-place ReplaceFileW 唔得） |
| 拖拽速度手抖 | 指數平滑 EMA（0.75/0.25） |
| browser / vision 工具唔可用 | 改靠 Node 單元測試 + build + HMR log 驗證 |

---

## 7. 檔案結構

```
luckydraw/
├── src/
│   ├── App.jsx            # 主組件：state、segments、spin、持久化、fullscreen
│   ├── LuckyWheel.jsx     # SVG 輪盤 + 拖拽/甩尾 + pointer 落點
│   ├── wheel-engine.js    # 純函數動畫引擎（spinOne/inertialSpin/flingTo/drawByWeight）
│   ├── SettingsPanel.jsx  # gear 設定彈窗（書面語）
│   ├── WinnerModal.jsx    # 中獎彈窗（auto-close 4800ms、唔顯示 pct）
│   ├── Confetti.jsx       # 彩帶
│   ├── sfx.js             # Web Audio 音效（tick / fanfare）
│   ├── storage.js         # localStorage 持久化
│   ├── index.css          # 企業藍 + 香檳金主題
│   ├── main.jsx           # entry
│   └── assets/            # logo_hp.png + 參考相片
├── tests/
│   └── engine-test.mjs    # 引擎單元測試（50 trials 落點、分佈、cancel）
├── package.json
├── vite.config.js
└── .gitignore
```

---

## 8. 常規指令

```powershell
# 開發 server（OneDrive 要開 polling，否則 EBUSY）
$env:CHOKIDAR_USEPOLLING='true'; npm.cmd run dev -- --port 5050 --strictPort

# 構建驗證
npm.cmd run build

# 引擎測試
node tests/engine-test.mjs

# 版本管理（push 前一定先 rebase pull）
git add -A; git commit -m "feat: ..."; git pull --rebase origin main; git push
```

---

## 9. 未決 / 可改進

1. **未提交改動**：`src/App.jsx`（0 存貨保留輪盤、機率 0）尚未 commit/push。
2. **已派完扇形視覺標記**：目前 0 存貨只係機率 0，扇形**未**加灰暗 / 「已派完」視覺標記（可加 `.slice-out` 樣式）。
3. **SettingsPanel 提示文字**：可補充「已派完」顯示 + 停用對應 slider + 改提示文字。
4. **多人共享設定**：目前 localStorage 跟 browser 綁；如果想多人同一台機共享，要改檔案 / 後端存。
5. **Browser / vision 驗證**：目前靠 Node 測試 + build；如果之後有 browser 工具，可以加 e2e 截圖驗證。
