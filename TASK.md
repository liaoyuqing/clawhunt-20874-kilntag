# TASK · 窑签 KILNTAG：共享陶艺工坊的跨端装窑与弱网观察

> 原创虚构场景。委托人「慢火共烧工坊」、窑次、坯件、釉色、观察记录全部为合成内容；不含真实客户、生产数据、有效凭证或个人隐私。本仓库是「一道完整的 React + Node 跨端适配题」：任务说明（本文）、初始 workspace、参考解、独立 verifier 与反规避对照。

## 1. 背景与初始工程

慢火共烧工坊的办公室排窑台是一个 React + Node 桌面应用，可以切换窑次、按釉色筛选坯件，并用鼠标把坯件拖到棚板槽位；窑房观察则用一张在线表单记录。它的数据模型是：3 个窑次（F1/F2/F3），每个窑次 2 块棚板、每块 3 个槽位（共 18 个槽位）；5 种釉色、42 件坯件（P01–P42）；初始 3 件已入窑（P01→F1-A1、P02→F2-A1、P03→F3-A1），2 条既有观察记录。种子由 `scripts/generate-seed.mjs` 确定性生成，写入 `data/seed.json`。

初始工程在 `workspace/kilntag/`，可安装并运行：

```sh
cd workspace/kilntag
npm ci
npm run build
npm test        # 旧桌面基线 2 项通过（其中一项把旧缺陷写成断言）
npm start       # 默认 http://127.0.0.1:4173 ，可用 PORT / HOST / DATA_FILE 覆盖
```

现有接口只有 `GET /api/health`、`GET /api/state`、`POST /api/firings/:firingId/slots/:slotId/assign`、`GET|POST /api/firings/:firingId/observations`（旧语义）。旧行为是题面故意保留的待改部分：装窑用最后写入者覆盖、不校验槽位占用与版本、不释放旧槽位；观察每次提交都新增一条、必须联网、没有设备序号；界面固定 1120px 宽、只能拖拽、没有确认步骤。

## 2. 三轮增量反馈（必须逐轮累加，且始终回归旧桌面能力）

- **第一轮（移动可用）**：「保留办公室排窑和筛选，让手机、平板能单手选件、选棚板槽位并确认，不要逼我们拖拽。」360×800、768×1024、1440×900 三个视口都不得横向溢出；手机上的坯件、槽位和确认按钮触控热区至少 44×44 CSS px，滚动到位后不能被遮挡；点选坯件 → 点选槽位 → 点「确认装入所选槽位」即可完成装窑。
- **第二轮（双端不抢位、不重复）**：「两台设备同时抢一个槽位，旧页面不能覆盖新占用；断线重点确认不能多出一件。」装窑必须携带当前槽位 revision 与 `Idempotency-Key`；冲突返回 409 并在界面用中文说明最新占用；同一幂等键重试只落一笔；同一坯件不能同时在两个窑次里烧。
- **第三轮（窑房弱网）**：「窑房没信号，我要离线记温度、锥号与观察备注；回来按原顺序补传，不能重复、漏传或冲掉别人刚记的。」观察在 IndexedDB 里排队，先落本机再发送；待同步条数可见；刷新后待同步记录仍在；恢复网络后按设备序号顺序补传，每条恰好一次；同序号同内容重试视为重放，不新增；同序号不同内容或跳号必须被拒绝且保留原记录。

## 3. 目标数据与后端契约（公开、黑盒可测）

### 3.1 状态

`GET /api/state` 返回 200 JSON，至少包含：

- `firings[]`：每项 `{ id, title, date, status, shelves[] }`，每个 shelf 为 `{ id, name, slots[] }`，每个 slot 为 `{ id, label, pieceId: string|null, revision: integer >= 0 }`；
- `pieces[]`：每项 `{ id, name, glaze, form, size, placed: null | { firingId, shelfId, slotId } }`；
- `observations[]`：已保存观察（至少含 `firingId, deviceId, clientSeq, tempC, cone, note`）；`glazes[]`：5 种釉色。

槽位 revision 从 0 起（种子中已占用的槽位为 1）；每次有效占用或释放都必须 +1，其他槽位不变。允许附加只读字段。

### 3.2 装窑：`PATCH /api/pieces/:pieceId/placement`

请求头 `Content-Type: application/json`、`Idempotency-Key: <1–200 字符>`。请求体 `{ firingId: string, slotId: string, revision: integer >= 0 }`（revision 是客户端读到的目标槽位版本）。

成功 200：`{ ok: true, replayed: boolean, pieceId, firingId, slot: { firingId, shelfId, slotId, label, pieceId, revision }, freedSlot: null | { firingId, shelfId, slotId, revision } }`。

判定顺序与语义：

| 情况 | 结果 |
| --- | --- |
| `firingId`/`slotId`/`pieceId` 缺失或类型不对、revision 不是非负整数 | 400 `BAD_REQUEST` |
| 缺少/空白 Idempotency-Key | 400 `IDEMPOTENCY_KEY_REQUIRED` |
| 同一 Idempotency-Key，请求指纹 `[pieceId, firingId, slotId, revision]` 与首次完全相同 | 200，`replayed: true`，返回首次成功响应，不再写状态 |
| 同一 Idempotency-Key，但任一字段不同 | 422 `IDEMPOTENCY_KEY_REUSED`，不写状态 |
| 坯件不存在 | 404 `PIECE_NOT_FOUND` |
| 窑次/槽位不存在或不属于该窑次 | 404 `SLOT_NOT_FOUND` |
| `revision` 不等于槽位当前 revision | 409 `STALE_REVISION` |
| 槽位已放着**同一件**坯件 | 200 成功（无副作用，revision 不变） |
| 槽位被其他坯件占用（revision 已是最新） | 409 `SLOT_OCCUPIED` |
| 该坯件已在**另一个窑次**的某个槽位 | 409 `PIECE_IN_OTHER_FIRING` |
| 其他情况：槽位空；或坯件已在本窑次的另一个槽位 | 200：目标槽位放入坯件且 revision+1；若为同窑次移动，旧槽位清空且 revision+1，`freedSlot` 返回旧槽位最新状态 |

任何 409 槽位冲突响应都必须带 `slot` 字段，内容为**处理后**该槽位的最新状态（`pieceId` 为当前占用者、`revision` 为最新版本），并带可读中文 `message`；可附 `latest: { pieceId, revision }`。被拒绝的请求不得改变任何槽位或 revision。并发请求下同一槽位只能有一个成功写入：两个客户端用同一 revision 争抢同一空槽位，必须恰好一个 200、一个 409，且 409 的 `slot.pieceId` 指向胜者、`slot.revision` 比原值大 1。幂等重试（相同键相同体）即使并发也只落一笔。

### 3.3 观察：`POST /api/firings/:firingId/observations`

请求体 `{ deviceId, clientSeq, tempC, cone, note?, recordedAt? }`：`deviceId` 匹配 `^[A-Za-z0-9_-]{1,64}$`；`clientSeq` 是 1..1000000 的整数；`tempC` 是 0..1400 的数字；`cone` 是去空白后 1..8 字符的字符串；`note` 可选、≤500 字符；`recordedAt` 可选、可解析时间。校验失败 400 `BAD_REQUEST`；窑次不存在 404 `FIRING_NOT_FOUND`。

每个 `(firingId, deviceId)` 是一条独立的有序流。已接收的最大序号为 max（初始 0）：

- `clientSeq > max + 1`：409 `SEQ_GAP`，带 `expectedNext: max + 1`，不写状态。
- 该序号已存在且 `tempC/cone/note` 完全一致：200 `{ ok:true, replayed:true, observation }`，不新增。
- 该序号已存在但内容不同：409 `OBSERVATION_CONFLICT`，不覆盖原记录。
- `clientSeq === max + 1`：201 `{ ok:true, replayed:false, observation }`，写入并分配唯一 id；`receivedAt` 由服务端生成。不同 deviceId 互不影响。

`GET /api/firings/:firingId/observations` 返回 200 `{ ok:true, firingId, observations:[...] }`（按写入顺序或按 deviceId+clientSeq 均可）。无鉴权，仅为本地/局域网练习环境，不面向公网部署。

## 4. 目标界面契约（data-testid 是公开接口，verifier 按此黑盒操作）

| testid | 要求 |
| --- | --- |
| `firing-select` | `<select>`，选项 value 为窑次 id，切换后下方槽位随之切换 |
| `glaze-filter` | `<select>`，包含 value=`all`（全部）与 5 个釉色 value（如 `月白釉`） |
| `piece-<pieceId>` | 每件当前筛选下应显示的坯件一个元素；`glaze-filter=all` 时必须渲染全部 42 件，选择了釉色时恰好渲染该釉色的坯件；可点选（不能依赖拖拽）；已在别的窑次的坯件可禁用但要保留元素 |
| `slot-<slotId>` | 当前窑次每个槽位一个元素；可点选作为目标槽位；是桌面拖拽的 drop 目标 |
| `confirm-placement` | 按钮；选中坯件和槽位后可用；点击后用当前槽位 revision 与新的 Idempotency-Key 发 `PATCH`；成功后刷新状态、清空选择 |
| `conflict-banner` | 409 冲突后可见（建议 role=alert）的中文提示；槽位冲突时必须包含最新占用坯件的名字（或 id），并说明已被占用/需重选；不得静默覆盖 |
| `pending-count` | `textContent` 是待同步观察条数的十进制整数（如 `3`），随入队/出队实时更新，刷新后仍正确 |
| `obs-temp` / `obs-cone` / `obs-note` / `obs-submit` | 观察表单的温度、锥号、备注输入与提交按钮；点击提交只负责把记录可靠入队（离线也应成功入队） |
| `obs-error` | 发生可读错误（如同序号冲突、本机存储失败）时出现并给出中文下一步说明；正常路径可不渲染 |

布局与交互：

- 360×800、768×1024、1440×900 下 `document.documentElement.scrollWidth <= window.innerWidth + 1` 且 body 同样不横向溢出；
- 360×800 下坯件、槽位、确认按钮的可点击盒至少 44×44 CSS px；滚动到视口内后中心点不被其他元素遮挡；
- 360×800 与 768×1024：不拖拽，点坯件 → 点槽位 → 点确认即可完成装窑并持久化；
- 1440×900：保留全部 42 件显示、釉色筛选精确过滤、鼠标拖拽坯件到槽位即可装窑（HTML5 Drag & Drop 或 Pointer Events 均可）；
- 观察表单在断网时仍能入队；恢复网络后自动按序补传，`pending-count` 归零；写接口不可达时刷新页面，待同步记录不丢失，恢复后每条恰好补传一次。

## 5. 离线队列要求

客户端为每台浏览器生成并持久化 `deviceId`（localStorage 即可）；每个 `(deviceId, firingId)` 流的下一个 `clientSeq` 在入队时分配并持久化（IndexedDB），刷新、离线、重启浏览器后不得回退或重号。待同步观察存 IndexedDB；只发送队首，收到 200/201 才删除；网络错误或 5xx 按退避重试（建议 400ms 起、上限约 5s），`online` 事件尽快重试；4xx（如内容冲突）保留草稿并向用户显示可读错误，不静默丢弃、不盲目重试覆盖。不同窑次的队列项互不阻塞；同流必须按 clientSeq 升序。

## 6. 验收标准（对应平台 acceptance_criteria 原文）

1. 一道完整的「React + Node·跨端适配」题：任务说明、初始 workspace、参考解、verifier 齐全。
2. 环境能独立启动并稳定复现。
3. verifier 由工程师独立设计复核，覆盖功能与回归，含正确性检查，适用时含性能/交互。
4. 不完整实现与规避测试不通过；不同正确实现均通过。
5. 附来源与授权说明。

逐条证据与验收结果见 `verify/ac-matrix.md`、`verify/RUBRIC.md`、`evidence/`。

## 7. 约束与非目标

- 保留初始工程的数据模型与桌面既有能力（窑次切换、釉色筛选、桌面拖拽装窑、观察列表）；不得删除初始种子数据或改动其业务含义。
- 运行时不得依赖公网服务、CDN、外部字体/图片或付费 API；不要求真实窑炉/传感器、账号体系、公网部署、数据库中间件。
- 不要修改 `verify/`、`evidence/`、`TASK.md` 来「通过」验收；不要硬编码 verifier 的测试数据或检测测试环境。
- 不绑定实现方式：只要公开 HTTP 契约、data-testid 契约、可访问性与行为断言满足，内部文件组织、样式、文案（除 verifier 明确列出的字段/编码外）自由。

## 8. 验收运行

```sh
# 依赖已安装时（Node >= 22）：
npm ci --dir verify
node verify/run.mjs --target reference/kilntag --out <report-dir> --label reference
node verify/run.mjs --target workspace/kilntag --out <report-dir> --label initial
node verify/controls.mjs --out <controls-dir>
```

`run.mjs` 默认在目标工程执行 `npm ci` 与 `npm run build`，再以随机端口和全新 `DATA_FILE` 启动服务；`--skip-install` / `--skip-build` 仅用于对照矩阵复用已安装依赖。报告 `report.json` 逐项给出 expected/actual/status/error 与耗时，全部通过退出 0，任一失败退出 1。期望结果：参考解 18/18 退出 0；初始工程失败退出 1；四个负对照各自被对应断言抓住；正对照 18/18 退出 0。
