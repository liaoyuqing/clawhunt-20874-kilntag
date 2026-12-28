# 窑签 KILNTAG · 共享陶艺工坊跨端适配题包

> 原创虚构场景。ClawHunt pid 20874 交付物：一道完整的 **React + Node·跨端适配** 困难题，含任务说明、可独立启动的初始 workspace、完整参考解、独立黑盒 verifier、反规避对照矩阵、来源与授权说明。全部人物、窑次、坯件与观察数据均为合成；不含真实生产数据、有效凭证、个人隐私或无权交付的第三方内容。许可证见 `LICENSE.md`。

## 题包入口

| 路径 | 用途 |
| --- | --- |
| `TASK.md` | 被测试者的完整公开题面：三轮增量反馈、数据/HTTP 契约、`data-testid` 界面契约、离线队列要求、5 条验收标准与运行方式 |
| `workspace/kilntag/` | 初始工程：可 `npm ci` / `npm run build` / `npm start` 的桌面基线（3 窑次、18 槽位、42 坯件、5 釉色、3 件已入窑、2 条初始观察）；故意保留桌面固定宽度、纯拖拽、最后写入者覆盖、观察重复/不可离线等待改缺陷；`npm test` 2 项旧基线通过 |
| `reference/kilntag/` | 参考解：完整可运行的响应式 React 19 + Node 22 工程，实现点选装窑与确认、revision 冲突保护、Idempotency-Key 幂等、按设备序号的观察流与 IndexedDB 离线队列；`npm test` 5 项通过 |
| `verify/` | 独立黑盒 verifier（`run.mjs`，18 项检查）、反规避/正对照生成器（`controls.mjs`）、稳定性检查（`stability.mjs`）、题包完整性检查（`package-check.mjs`）、校验和生成/校验（`make-checksums.mjs` / `check-checksums.mjs`）、rubric 与复核记录 |
| `evidence/` | 本单真实运行的日志、报告、对照汇总、稳定性结果、许可证清单与文件校验值；说明见 `evidence/README.md` |
| `PROVENANCE.md` `LICENSE.md` `THIRD_PARTY.md` `THIRD_PARTY/` | 逐路径来源、授权（MIT + CC BY 4.0，明确允许 AI 训练/评测/改写）、117 个 npm 依赖的许可证清单与 65 份许可证原文 |

## 环境与设计

- 实测环境：Windows x64、Node v22.22.2、npm 11.12.1、pnpm 11.28.5（未使用）、Playwright 1.66.1 + 随包无头 Chromium。要求 Node ≥ 22；其他操作系统/浏览器未在本单证据中独立实跑。
- 应用零原生依赖：运行时与构建仅 React 19、React DOM 19、Vite 7、@vitejs/plugin-react，写入 `package-lock.json`（lockfileVersion 3）；Node 服务端只用内置 `node:http` / `node:fs`。种子由 `scripts/generate-seed.mjs` 确定性生成，两份 `data/seed.json` 的 SHA-256 均为 `74949dc8…1fe0a`。
- 数据模型：F1/F2/F3 三个窑次 × 2 棚板 × 3 槽位 = 18 槽位；P01–P42 共 42 件坯件，5 种釉色（月白釉、青灰釉、柿红釉、乌金釉、草木灰釉）；初始入窑 P01→F1-A1、P02→F2-A1、P03→F3-A1；F1 有 2 条初始观察（设备 `seed-device`，序号 1、2）。槽位有整数 `revision`，初始已占用为 1、空槽为 0。
- 参考解要点：`PATCH /api/pieces/:pieceId/placement` 在单进程内同步完成校验与写入，`Idempotency-Key` 以 `[pieceId, firingId, slotId, revision]` 为请求指纹（同键同体重放 200 `replayed:true`，同键异体 422，冲突 409 在 `slot` 中返回最新占用者与 revision，同窑次内移动会释放旧槽并各自 +1 revision）；`POST /api/firings/:firingId/observations` 按 `(firingId, deviceId)` 维护连续序号流（跳号 409 `SEQ_GAP` 带 `expectedNext`、同号同内容 200 重放、同号异内容 409 且保留原记录）。前端用 IndexedDB 持久化待同步队列与下一个 `clientSeq`，`localStorage` 持久化 `deviceId`，只发队首、确认后才出队，网络错误/5xx 指数退避（400ms 起、上限 5s），`online` 事件立即重试。CSS 移动优先，360×800 下坯件/槽位/确认按钮热区 ≥ 44×44，640/900/980px 断点保桌面双栏与拖拽。
- 文档与提案的命名差异：提案写的是 `task.md`，实际公开文件为根目录 `TASK.md`（内容等价）；其余 `workspace/`、`reference/`、`verify/` 均在根目录下，应用分别位于其 `kilntag/` 子目录。

## 从干净 clone 启动

```sh
# 初始工程（桌面基线）
cd workspace/kilntag
npm ci && npm run build && npm test && npm start     # 默认端口 4173；PORT / HOST / DATA_FILE 可覆盖

# 参考解
cd ../../reference/kilntag
npm ci && npm run build && npm test && npm start
```

首次启动若目标 `DATA_FILE` 不存在，会从 `data/seed.json` 复制一份合成状态；`data/runtime.json` 已在 `.gitignore` 中排除。

仓库根 `.gitattributes` 为 `* text=auto eol=lf`：文本入库与检出统一为 LF，默认 Windows clone（`core.autocrlf=true`）与 `core.autocrlf=false` clone 内容一致；`verify/controls.mjs` 的锚点读取时也先把 `\r\n` 归一为 `\n`，因此默认 Windows clone 可直接一键运行对照矩阵。`evidence/checksums.sha256` 只列 git 跟踪的入库文件（153 个，按 LF 归一后的 blob 计算），校验命令 `node verify/check-checksums.mjs`（无参即可，按脚本所在仓库根解析，支持中文路径与任意工作目录）在两种全新 clone 中都应输出 `checked=153 ok=153 missing=0 mismatch=0` 并退出 0。初始工程的 `npm test` 是 2 项旧基线（其中一项把旧缺陷写成断言，改造时替换）；参考解的 `npm test` 是 5 项公开契约冒烟，完整验收以 `verify/run.mjs` 为准。

## 独立黑盒验收

```sh
npm ci --dir verify                                    # 仅首次
npx --prefix verify playwright install chromium        # 仅首次（如本机无缓存）
node verify/run.mjs --target reference/kilntag --out <report-dir> --label reference
node verify/run.mjs --target workspace/kilntag --out <report-dir> --label initial
node verify/controls.mjs --out <controls-dir>          # 4 个负对照 + 1 个正对照，逐个构建并验收
```

`run.mjs` 只按公开契约操作：默认在目标目录执行 `npm ci` 与 `npm run build`，用随机端口和全新 `DATA_FILE` 启动，然后发真实 HTTP 请求并驱动真实无头 Chromium（黑盒）。18 项检查：API-01…API-10、UI-01…UI-08，逐项写 expected/actual/status/error/耗时；全部通过退出 0，否则退出 1。`RUBRIC.md` 逐条对应验收条款。

### 实测结果（全部为本机真实运行，见 `evidence/`）

| 运行 | 命令要点 | 结果 |
| --- | --- | --- |
| 参考解（默认完整路径：verifier 自己 `npm ci` + `npm run build`） | `node verify/run.mjs --target <clean-copy> --label reference` | **18/18 通过，exit 0**，检查耗时合计 19,488ms，runId `c9693e2b`；报告 `evidence/reference-report.json` |
| 初始工程（冷拷贝，空 npm 缓存 `npm ci` → build → test → verify） | `npm ci --cache <empty>` exit 0；build exit 0；`npm test` 2/2；verify **4/18，exit 1**（预期负基线，抓住 404 新接口缺失、移动端溢出、缺确认按钮、观察重复等 14 项） | `evidence/cold/initial/*`、`evidence/initial-report.json` |
| 参考解冷拷贝（空 npm 缓存） | `npm ci` exit 0；build exit 0；`npm test` 5/5；verify **18/18，exit 0**；三次独立启动状态哈希一致（`stable=true`） | `evidence/cold/reference/*`、`evidence/stability-reference.json` |
| 确定性启动 | `node verify/stability.mjs --runs 3` 对两个工程各启动 3 次（独立 `DATA_FILE`）：3/3 健康、首页 200 且为含 `<html>`/`<script>` 的 HTML 外壳，规范化 `/api/state` 的 SHA-256 三次均为 `494c9224…23003` | `evidence/stability-reference.json`、`evidence/stability-initial.json` |
| 反规避对照矩阵 | `node verify/controls.mjs` | **allExpectationsMet=true**：`neg-no-mobile` 11/18 exit 1（UI-01/02/03/04/06/07/08 失败）；`neg-stale-write-wins` 15/18 exit 1（API-05、API-08、UI-08 失败）；`neg-no-idempotency` 17/18 exit 1（API-07 失败）；`neg-no-offline-queue` 16/18 exit 1（UI-06、UI-07 失败）；`pos-alt-correct` **18/18 exit 0** | `evidence/controls-summary.json` 与 `evidence/controls/*` |
| 题包完整性 | `node verify/package-check.mjs` | 28 项必备文件齐全、种子两份同哈希、锁文件直接依赖一致、`ok:true` | `evidence/package-check.json` |
| 跨平台复现（第1轮打回修复） | 全新默认 Windows clone（`core.autocrlf=true`，`.gitattributes` 强制 LF）运行 `node verify/controls.mjs`；另把该 clone 的跟踪文本整体转成 CRLF 再运行一次 | 默认 clone：**exit 0、allExpectationsMet=true**（5 对照与上表逐项相同）；CRLF 副本：同样 exit 0、allExpectationsMet=true；默认 clone 与 `core.autocrlf=false` clone 的 `node verify/check-checksums.mjs` 均为 **checked=153 ok=153 missing=0 mismatch=0、exit 0** | `evidence/controls-summary.json`、`evidence/controls/controls.log`、`evidence/checksums.sha256` |

正对照 `pos-alt-correct` 在参考解基础上改了 12ms 响应时延、槽位冲突中文文案、`/api/state` 附加字段、窑次与坯件的渲染顺序、配色与移动端槽位列数，并把 DOM 挂载点改成 `id="app"`、服务入口改名为 `server/entry-alt.mjs`（`package.json` 的 `start` 同步改），仍 18/18 通过——verifier 只走 `npm start` 与公开契约，不绑定服务端文件名、挂载点 id、函数名、错误文案全文或唯一布局。负对照的都是完整可启动的工程副本，不是把测试改红。

**已知覆盖边界（如实记录，不当作已验证）**：① 同窑移动后旧槽释放、`freedSlot` 字段与「同件放回原槽 200 且 revision 不变」未单独断言（API-08 会走到同窑移动，但只断言目标槽）；② 观察 4xx 冲突保留草稿并显示 `obs-error`、刷新后再次入队时 clientSeq 续接、5xx 退避间隔、不同窑次队列互不阻塞未单独断言；③ 浏览器级「旧页面用旧 revision 确认触发 STALE_REVISION 横幅」未单测（并发语义由 API-08 覆盖，冲突横幅由 UI-08 以 SLOT_OCCUPIED 覆盖）；④ 键盘操作未单独跑用例；⑤ 只实跑无头 Chromium，未覆盖真实手机硬件、Firefox/Safari、多进程共享数据文件、长时间 soak、鉴权与公网部署。详见 `verify/README.md` 与 `verify/REVIEW-AC3.md`。

## 独立复核与边界

- verifier 由未参与参考解编码的独立上下文复核角色按 `TASK.md` 复核，记录在 `verify/REVIEW-AC3.md`；这是交付流程内的独立角色复核，**不是外部人类工程师或第三方审计机构的签核**。平台如要求外部签署，应由主会话另行安排。
- 验收只实跑 Windows x64 + Node 22 + 无头 Chromium；未覆盖 Firefox/Safari、真实手机触屏硬件、多进程写同一数据文件并发、长时间 soak、鉴权与公网部署（契约限定为本地/局域网练习环境、无鉴权）。
- 没有使用真实生产数据、有效凭证、个人隐私或无权交付的第三方内容；无公开往绩声明；没有用任何付费服务或 CDN。第三方许可见 `THIRD_PARTY.md` 与 `THIRD_PARTY/`。
