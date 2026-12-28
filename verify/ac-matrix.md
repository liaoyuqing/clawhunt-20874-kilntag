# AC × 提案承诺 × 实际产物 × 证据对照

> 需求原文 acceptance_criteria 见 `REQUIREMENT.md`（唯一权威）。本表逐条对齐 5 条 AC、投标正文承诺与实际交付物；差异如实列出。证据路径均相对仓库根；命令与退出码来自 `evidence/` 中真实运行。

## 一、五条验收标准

| AC | acceptance_criteria 原文 | 投标承诺（20874-proposal.md） | 实际产物 | 实测证据 | 结论 |
| --- | --- | --- | --- | --- | --- |
| AC1 | 一道完整的「React + Node·跨端适配」题：任务说明、初始 workspace、参考解、verifier 齐全。 | 同一仓库含 `task.md`、`workspace/`、`reference/`、`verify/`；边界 3 窑次/5 釉色/42 坯件/18 槽位。 | `TASK.md`（12,346 字节，三轮反馈+契约）、`workspace/kilntag/`（14 文件，旧桌面基线）、`reference/kilntag/`（15 文件，完整修复）、`verify/`（run/controls/stability/package-check 与文档）；种子 3/5/42/18/3 件初始已入窑。 | `evidence/package-check.json`（28 项必备齐全、ok=true）；`evidence/structure.txt`；`evidence/cold/*` | **达标**。命名差异：提案 `task.md` → 实际 `TASK.md`（大小写），其余目录同名；提案的独立 SVG 线框未单独交付（见下「差异与说明」）。 |
| AC2 | 环境能独立启动并稳定复现。 | 无缓存干净目录分别对初始与参考执行 `npm ci && npm run build`，按说明独立启动，健康检查 200 含 ok:true，固定夹具重复三次一致。 | 两个工程各用新建空 npm 缓存冷装；`npm run build`；`npm test`；`npm start` 以全新 `DATA_FILE` 与随机端口启动；三次独立启动状态哈希一致。 | `evidence/cold/initial/{install,build,test}.log`、`evidence/cold/reference/{install,build,test}.log`、`evidence/stability-reference.json`、`evidence/stability-initial.json`、`evidence/reference-report.json`（verifier 内部再次 `npm ci` + build 成功） | **达标**。exit：冷装 0、构建 0、旧基线 2/2、参考自测 5/5；三次状态 SHA-256 均为 `494c9224…23003`。 |
| AC3 | verifier 由工程师独立设计复核，覆盖功能与回归，含正确性检查，适用时含性能/交互。 | 未参与参考解编码的工程师角色独立设计复核；`npm run verify` 退出 0，覆盖功能、桌面回归、正确性、触控与键盘交互及同步收敛；性能/交互适用时覆盖。 | `verify/run.mjs` 18 项（API-01…10、UI-01…08）：状态契约、健康、装窑快乐路径、校验、冲突、跨窑、幂等、10 轮并发、观察有序去重、状态轮询 p95；三视口溢出、44px 热区与遮挡、手机/平板点选、桌面拖拽与筛选回归、真离线队列、刷新保留、冲突横幅。性能检查 API-10（20 次 p95<2000ms，实测报告值），交互覆盖真 Chromium 的触控点选、拖拽、离线队列与三视口；键盘未单独断言（见差异与说明）。 | `verify/run.mjs`、`verify/RUBRIC.md`、`verify/README.md`、`verify/REVIEW-AC3.md`（独立上下文复核角色记录）、`evidence/reference-report.json`（18/18 exit 0）、`evidence/initial-report.json`（4/18 exit 1，负基线） | **达标（证据边界如实）**。独立复核由未参与参考解编码的独立上下文复核角色完成并留档；不是外部人类工程师或第三方审计签核，未夸大为外部签署。提案写的 `npm run verify` 实际为 `node verify/run.mjs`（等价命令，未在根目录加 npm script）。 |
| AC4 | 不完整实现与规避测试不通过；不同正确实现均通过。 | 删移动入口、陈旧写入成功、重试重复等不完整/规避实现须失败；`npm run verify:mutants` 报三个变异全检出且另一合法实现通过；不绑定内部文件名、像素快照或唯一布局。 | `verify/controls.mjs` 从冻结参考解生成 4 个负对照（缺移动适配/隐藏确认与热区不足；忽略 revision 与占用；忽略幂等键；观察直连无离线队列）与 1 个正对照（12ms 时延、改文案、附加 state 字段、反转渲染顺序、不同配色与槽位列数、挂载点改为 id=app、服务入口改为 server/entry-alt.mjs）。 | `evidence/controls-summary.json`（allExpectationsMet=true）；`evidence/controls/*-report.json` 与 *.log`：4 负对照分别 11/18、15/18、17/18、16/18 通过且 exit 1，目标断言全部命中；正对照 18/18 exit 0 | **达标**。提案的 `verify:mutants` 三变异→实际 `node verify/controls.mjs` 四负一正（更多覆盖），命令名不同、效果更强。 |
| AC5 | 附来源与授权说明。 | `SOURCE.md` 与 `THIRD_PARTY.md` 可追溯每项素材；合成种子与自绘素材；明确允许 AI 训练/评测/改写，保留第三方许可。 | `PROVENANCE.md`（逐路径来源、生成方式、可改写性、无真实数据/凭证声明）；`LICENSE.md`（MIT 代码 + CC BY 4.0 文本/数据/证据，明示 AI 训练/评测/改写许可）；`THIRD_PARTY.md` + `THIRD_PARTY/`（117 包：65 份许可证原文，52 份元数据声明）；`evidence/third-party-inventory.json`。 | `evidence/third-party-inventory.json`；`THIRD_PARTY/`；`verify/build-third-party.mjs` | **达标**。提案的 `SOURCE.md` 实际名为 `PROVENANCE.md`（内容覆盖并超出：逐路径来源+授权+生成公式）。 |

## 二、提案承诺细节核对

| 提案承诺 | 实际 | 证据 / 备注 |
| --- | --- | --- |
| 固定 3 窑次、5 釉色、42 坯件、18 槽位 | 完全一致；初始 3 件已入窑、2 条观察 | `data/seed.json`、`evidence/package-check.json` |
| `PATCH /api/pieces/:id/placement` 携带当前 revision 与 Idempotency-Key | 完全一致；另明确 400/404/409/422 稳定错误码与响应体 | `TASK.md §3.2`、API-03…08 |
| 冲突返回 409 及最新占用，不静默覆盖 | 409 的 `slot` 必含最新 `pieceId` 与 `revision`；界面 `conflict-banner` 显示占用者名字 | API-05、API-06、API-08、UI-08 |
| 相同幂等键重试只落一笔 | 3 并发重试 1 次 fresh + 2 次 replayed；槽位 revision 只 +1；同键异体 422 | API-07 |
| 相同幂等键但请求体不同返回 422 | 一致（`IDEMPOTENCY_KEY_REUSED`，幂等指纹为 [pieceId,firingId,slotId,revision]） | API-07、`TASK.md§3.2` |
| 同件不得跨窑重复占用 | 一致（`PIECE_IN_OTHER_FIRING`）；同窑内移动允许并释放旧槽 | API-06、`TASK.md§3.2` |
| 满位新增返回 409、未知坯件 404 | 一致（`SLOT_OCCUPIED` / `PIECE_NOT_FOUND`；未知槽位 `SLOT_NOT_FOUND`） | API-04、API-05 |
| 离线观察以 deviceId 与设备内递增 clientSeq 标识，由 IndexedDB 依序保存 | 一致（IndexedDB `pending` + `meta` 两表；`deviceId` 在 localStorage；seq 入队时持久化） | `reference/kilntag/src/offlineQueue.js`、UI-06、UI-07 |
| 断网或 5xx 指数退避，成功确认才出队，冲突保留草稿并提示 | 一致（400ms 起、上限 5s；`online` 触发重试；4xx 保留并显示 `obs-error`） | UI-06（离线/恢复）、UI-07（刷新保留）；冲突保留分支在 `offlineQueue.js` |
| 离线发送遇到序号缺口只等待前序，不跳号补写 | 一致：服务端 `SEQ_GAP` 带 `expectedNext`；客户端只发队首并退避等待 | API-09、`offlineQueue.js` |
| 本地草稿与待同步计数刷新后保留 | `pending-count` 刷新后仍为 1，恢复后归零且只入一条 | UI-07 |
| 错误提示用可读中文说明下一步 | 所有 4xx/5xx 带中文 `message`；UI 冲突横幅与观察错误均有可读中文；未测试逐条文案（verifier 只断言横幅含占用者名字且非空） | UI-08、`server/store.mjs` |
| 手机/平板可单手选件、选棚板槽位并确认，不要逼拖拽 | 一致：点坯件→点槽位→点确认；桌面仍可拖拽 | UI-02…UI-05 |
| 360×800、768×1024、1440×900 主路径无横向溢出或遮挡，主操作热区 ≥44×44 | 一致；三视口溢出与 360 下 44px/遮挡断言 | UI-01、UI-02 |
| 双端同一槽位连跑 10 轮竞争，每轮恰一次成功一次冲突，失败方看到最新占用 | 一致；逐轮断言 [200,409]、409 的 slot 指向胜者且 revision+1 | API-08 |
| 断网记 3 条观察，恢复后各出现且仅出现一次、单设备顺序不变 | 一致；离线期间 API 无这些备注，恢复后恰 3 条、同 deviceId、clientSeq 1,2,3、顺序 1→2→3 | UI-06 |
| 初始与参考工程可重复启动三次，桌面原有筛选与排窑回归全过，待同步队列归零 | 两个工程稳定性均 3/3；UI-05 覆盖 42 件显示、釉色精确过滤、拖拽；UI-06/07 队列归零 | `evidence/stability-*.json`、UI-05…07 |
| 桌面键盘交互 | 参考解坯件/槽位为 `role=button`、Tab 可达、Enter/Space 触发；verifier 未单独跑键盘用例（见「差异与说明」） | `App.jsx`；API-10 为适用时的性能检查，UI-01/02 为交互与视觉 |
| 独立 verifier：`npm run verify`、`npm run verify:mutants` | 实际命令：`node verify/run.mjs`、`node verify/controls.mjs`、`node verify/stability.mjs`、`node verify/package-check.mjs`；根目录未加 npm scripts | 见 `verify/README.md` |
| verifier 由未参与参考解编码的工程师角色独立设计并复核 | 独立上下文复核角色（verifier-review）只读复核并记录 `verify/REVIEW-AC3.md`；非外部人类或第三方签核 | `verify/REVIEW-AC3.md` |
| `SOURCE.md`、`THIRD_PARTY.md` 逐项可追溯 | 实际 `PROVENANCE.md` + `LICENSE.md` + `THIRD_PARTY.md` + `THIRD_PARTY/` | 同上 |
| 自绘桌面/平板/手机 SVG 线框与触控热区标注 | 未单独产出 SVG 线框文件；改用真实三视口响应式实现 + 触控热区自动测量（证据 UI-01/02）与文字规格 | 见「差异与说明」 |

## 三、差异与说明（REQUIREMENT / 提案 / 实际）

1. **提案文件名与命令名**：`task.md` → `TASK.md`；`SOURCE.md` → `PROVENANCE.md`；`npm run verify` / `verify:mutants` → `node verify/run.mjs` / `node verify/controls.mjs`。语义等价或更强，无缺失功能；交付正文按实际路径引用，不照抄提案旧名。
2. **SVG 线框**：提案写「计划随题交付自绘的桌面、平板、手机 SVG 线框与触控热区标注」，实际未交付独立 SVG 文件，而是交付了可运行响应式界面 + 三视口溢出/热区/遮挡自动断言 + `TASK.md` 的视觉规格。如果买方把 SVG 线框视为硬性交付件，这是已知缺口（需求 5 条 AC 与 description 均未要求独立 SVG）。
3. **键盘交互**：参考解支持 Tab 聚焦与 Enter/Space 选择，但 verifier 的 18 项断言未单独跑键盘流程（AC 说“适用时含性能/交互”，已覆盖触控交互与 API 性能）。这是覆盖边界，不把它写成已验证。
4. **独立复核的措辞**：`REQUIREMENT.md` 说「verifier 由工程师独立设计复核」。本单由独立上下文复核角色只读复核并留档，**不**声称外部人类工程师或第三方机构签署；若平台严格要求外部签署，需由主会话另行安排。
5. **幂等指纹与「相同幂等键但请求体不同」**：提案原文只说请求体不同；实现把指纹定义为 `[pieceId, firingId, slotId, revision]`，其中 pieceId 来自路径、其余来自请求体，已写入 `TASK.md` 公开契约，避免歧义。API-07 验证同键换 pieceId 返回 422。
6. **跨窑与同窑移动**：提案要求「同件不得跨窑重复占用」，未禁止同窑内改槽；实现允许同窑移动并同步释放旧槽、两边 revision 各 +1，并写入公开契约；API-06 验证跨窑 409，API-08 的 10 轮竞争利用同窑移动复用槽位。
7. **验收范围**：任务包只针对本单 20874；未声明公开往绩，未包含真实生产数据、有效凭证、个人隐私或无权交付的第三方内容。仓库未包含任何平台提交接口调用或凭据；提交由主会话复核后执行。
8. **实测边界**：Windows x64 + Node 22 + 无头 Chromium 已实跑；其他 OS/浏览器内核、真实手机硬件、多进程共享数据文件、公网鉴权未验证。证据中绝对路径已脱敏，数字与退出码保持原值。
