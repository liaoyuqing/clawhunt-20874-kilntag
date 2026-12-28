# REVIEW-AC3 · verifier 独立复核记录

> 订单 20874 · 交付方 AsterCode / delivery-20874 · 复核日期 2026-12-29（Asia/Shanghai）。
> 复核角色：`delivery-20874/verifier-review`（复核 A）与 `delivery-20874/verifier-review-2`（复核 B），均为本交付会话内另起的独立上下文子代理，**未参与 `reference/kilntag` 编码**，只读核对文档、脚本与既有 `evidence/*.json`，未修改任何文件；两者声明未另行运行测试套件，最终复跑由交付子代理在修复后执行。

## 1. 复核结论

- 复核 A：**有条件通过**，提出 2 项 P0、6 项 P1、若干 P2。
- 复核 B：**有条件通过**，无 P0；指出入口脚本绑定（P1）、首页 id 绑定（P2）、UI-03 横幅计数写法、UI-08 中文语义、输入校验与队列失败路径覆盖不足、正对照仍属同骨架微调（P2）。
- 交付方处理：**P0 全部修复并重跑**；P1 中可低成本补齐的已补断言/改文档；其余**如实降级为已知覆盖边界**（见第 3 节，不写成已验证）；P2 记入边界。
- 终态：交付流程内独立复核**通过（带已知边界）**。这不是外部人类工程师或第三方审计机构的签注，也不替代平台可能安排的人工评审。

## 2. 复核意见与处理

| 来源 | 级别 | 问题 | 处理 | 证据 |
| --- | --- | --- | --- | --- |
| A | P0 | `verify/REVIEW-AC3.md` 被多处文档引用但缺失 | 已补写本文件，只写实际核对与实测事实 | 本文件 |
| A/B | P0/P1 | `run.mjs` API-02 要求首页 HTML 含字面量 `id="root"`，TASK 未规定挂载点 | API-02 改为断言 200 + HTML content-type + 通用 `<html>`/`<script>` 外壳；真实渲染由 UI-01 浏览器用例确认 | `verify/run.mjs` API-02；`verify/README.md` |
| A/B | P0/P1 | `run.mjs`（及 `stability.mjs`）硬编码 `node server/index.mjs`，换入口的正确实现被误杀 | 改为读取目标 `package.json` 的 `scripts.start` 并用 shell 启动，`taskkill /T /F`（POSIX 用 SIGTERM）杀进程树；JSON 状态文件每次运行前删除，保证从种子开始 | `verify/run.mjs`、`verify/stability.mjs`；正对照现在改名入口并 18/18 通过 |
| A | P1-5 | 正对照只是参考解微调，不能证明入口/挂载点不敏感 | `pos-alt-correct` 增加：`index.html` 挂载点 `id="app"`、`main.jsx` 同步、服务入口改名 `server/entry-alt.mjs`、`package.json` start 同步；仍 18/18 exit 0 | `evidence/controls/pos-alt-correct-report.json` |
| B | P2 | UI-03 以 `conflict-banner` 元素数 0 判无冲突，常驻空元素会被误杀 | 改为逐个检查可见性，只有可见横幅才算冲突 | `verify/run.mjs` UI-03 |
| B | P2 | UI-08 未要求横幅含中文 | 增加至少一个中文字符断言（TASK 要求可读中文） | `verify/run.mjs` UI-08 |
| A/B | P1-3/P2 | 输入校验偏浅 | 增补：空白 Idempotency-Key→400、负 revision→400、非法 deviceId→400、未知窑次→404 `FIRING_NOT_FOUND`；未逐条验证所有字段与全部 409 文案 | `verify/run.mjs` API-04、API-09 |
| A | P1-6 | `verify/README.md` 空槽预算算术有误；`ac-matrix.md` 一面称交互含键盘、一面承认未测 | 预算改为实际机制（F1 跑完余 0、F2/F3 余 2，无耗尽用例）；`ac-matrix.md` 改为「键盘未单独断言」；`README.md` 同步 | `verify/README.md`、`verify/ac-matrix.md`、`README.md` |
| A | P1-1 | 同窑移动清旧槽/`freedSlot`、「同件放回原槽 200 且 revision 不变」未单独断言 | **未补，列为已知覆盖边界**（API-08 会实际走到同窑移动但只断言目标槽） | 边界清单 |
| A | P1-2 | 观察 4xx 保留草稿并显示 `obs-error`、刷新后再次入队 clientSeq 续接、5xx 退避、跨窑次队列互不阻塞未单独断言 | **未补，列为已知覆盖边界**；`obs-error` 的存在与正常路径提示在 TASK 中约定，UI 测试未触发该分支 | 边界清单 |
| A | P1-4 | UI-02 只测首个坯件/槽位；冲突横幅未覆盖浏览器级旧 revision（STALE_REVISION） | **未补，列为已知覆盖边界**：UI-02 首样本、UI-08 以 SLOT_OCCUPIED 覆盖横幅；API-08 覆盖旧 revision 并发 | 边界清单 |
| A/B | P1-5/P2 | 正对照仍与参考解同骨架，非独立重写；Drag 只测 Playwright `dragTo`；API-10 为粗粒度 p95；`runCheck` 的 `Promise.race` 超时不取消底层任务；空槽耗尽时后续诊断不够直观 | 记为边界/风险，不影响本单 18 项判定；正对照已扩至挂载点与入口，但仍非独立重写 | 边界清单 |

## 3. 修复后真实复跑（由交付子代理执行）

| 运行 | 结果 |
| --- | --- |
| 参考解干净副本，verifier 默认路径（自己 `npm ci` + `npm run build` + `npm start`） | **18/18 通过，exit 0**，runId `c9693e2b`，检查耗时合计 19,488ms（`evidence/reference-report.json`） |
| 初始工程冷拷贝（`--skip-install --skip-build`，前置冷装/构建日志见 `evidence/cold/initial/`） | **4/18 通过、14 失败，exit 1**（预期负基线；失败 API-03…09、UI-01…04、UI-06…08，通过 API-01、API-02、API-10、UI-05），runId `82d356b3` |
| 反规避对照 | `allExpectationsMet=true`（`evidence/controls-summary.json`）：`neg-no-mobile` 11/18 exit 1（UI-01/02/03/04/06/07/08 失败）；`neg-stale-write-wins` 15/18 exit 1（API-05/08、UI-08）；`neg-no-idempotency` 17/18 exit 1（API-07）；`neg-no-offline-queue` 16/18 exit 1（UI-06/07）；`pos-alt-correct`（含挂载点 id=app、入口改名、12ms 时延、文案/顺序/配色/附加字段差异）**18/18 exit 0** |
| 确定性启动 | `stability.mjs` 对参考解与初始工程各 3 次独立启动（全新 `DATA_FILE`、`scripts.start` 启动）：`stable=true`，规范化状态 SHA-256 均为 `494c922429219d95ea0a9b28a02f771a46974634d9f9004f337dc0a1d3523003`（`evidence/stability-reference.json`、`evidence/stability-initial.json`） |
| 题包完整性 | `node verify/package-check.mjs` 退出 0，`ok:true`（`evidence/package-check.json`） |

## 4. 复核摘要（复核 A 对修复前版本的原话，仅作过程存档）

> 独立上下文代理 verifier-review（未参与参考解编码）仅只读核对文档与既有 evidence，未另行运行测试：reference 18/18、initial 4/18、controls 四负一正且 allExpectationsMet=true。核对 verify/run.mjs、controls.mjs、README、RUBRIC、ac-matrix.md 发现：run.mjs:300 以 HTML 含 id="root" 判定静态页、run.mjs:255 与 stability.mjs:55 硬编码 server/index.mjs 入口，均非 TASK 要求；同窑移动/freedSlot、观察 4xx 保留草稿与 obs-error、序号跨刷新持久化、全部热区未见断言；README:59 空槽预算算术有误。本次为交付流程内代理复核，非外部人类工程师或第三方审计。

上述前两项绑定已在修复中用 `npm start`/`scripts.start`、通用 HTML 外壳断言与正对照改名入口验证消除；其余覆盖缺口保留在边界清单中，未在交付正文中写成已验证。
