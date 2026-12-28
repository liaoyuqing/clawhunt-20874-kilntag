# RUBRIC · 窑签 KILNTAG 验收 rubric

> 本 rubric 与 `verify/run.mjs` 的 18 项检查一一对应；每项只有「是/否」，全部为是才通过（整体退出 0）。判定只依据公开 HTTP/UI 契约与真实进程、真实持久化结果，不读被测源码、不看截图主观分。

## A. 题包完整性（对应 AC1 / AC5，由仓库结构与单独复核判定）

| 编号 | 条目 | 判定 | 证据 |
| --- | --- | --- | --- |
| P-01 | 任务说明在 | `TASK.md` 存在且含三轮反馈、目标契约、验收标准 | `TASK.md`、`evidence/structure.txt` |
| P-02 | 初始 workspace 在 | `workspace/kilntag/` 有 package.json、锁文件、源码、种子与 README，可安装构建，`npm test` 通过旧基线 2 项 | `evidence/cold/initial/*` |
| P-03 | 参考解在 | `reference/kilntag/` 完整可运行，独立验收 18/18 | `evidence/reference-report.json` |
| P-04 | verifier 在 | `verify/` 有 run.mjs、controls.mjs、README、RUBRIC、独立复核记录 | `verify/`、`verify/REVIEW-AC3.md` |
| P-05 | 来源与授权在 | `PROVENANCE.md`、`LICENSE.md`、`THIRD_PARTY.md`、`THIRD_PARTY/` 齐全 | 同名文件、`evidence/third-party-inventory.json` |

## B. 功能与回归（AC3，`verify/run.mjs`）

| 编号 | 验收点 | 判定（是/否） | 来源 |
| --- | --- | --- | --- |
| API-01 | 状态数据契约（3/18/42/5、revision 字段） | 通过 API-01 | 种子与 `TASK.md §3.1` |
| API-02 | 同源健康检查与静态前端 | 通过 API-02 | AC2 / 第三轮 |
| API-03 | 装窑成功写槽位且 revision 恰 +1 | 通过 API-03 | 第二轮 |
| API-04 | 缺键/未知坯件/未知槽位/非法 revision 被拒且无写 | 通过 API-04 | 第二轮 / 边界 |
| API-05 | 占用槽：旧 revision 与最新 revision 均 409 且带最新占用 | 通过 API-05 | 第二轮「旧页面不能覆盖新占用」 |
| API-06 | 同件不得跨窑 | 通过 API-06 | 边界 |
| API-07 | 同键同体重试只写一次；同键异体 422 | 通过 API-07 | 第二轮「重点确认不能多出一件」 |
| API-08 | 10 轮并发抢同一槽位每轮恰 [200,409]，失败方看到胜者 | 通过 API-08 | 第二轮 |
| API-09 | 观察按设备有序、跳号 409、重放 200 不重复、同号异内容 409、校验 400 | 通过 API-09 | 第三轮 |
| API-10 | 状态接口 20 次轮询 p95 < 2000ms | 通过 API-10 | AC3「适用时含性能」 |
| UI-01 | 360/768/1440 三视口无横向溢出 | 通过 UI-01 | 第一轮 / 提案 rubric 视觉 |
| UI-02 | 360 下坯件/槽位/确认按钮 ≥44×44 且不遮挡 | 通过 UI-02 | 第一轮 / 提案 rubric 视觉 |
| UI-03 | 手机点选→确认完成装窑并持久化 | 通过 UI-03 | 第一轮 |
| UI-04 | 平板点选→确认完成装窑并持久化 | 通过 UI-04 | 第一轮 |
| UI-05 | 桌面保留 42 件显示、釉色精确筛选、拖拽装窑 | 通过 UI-05 | 第一轮「保留办公室排窑和筛选」 |
| UI-06 | 真断网 3 条观察入队可见、恢复后按序各一次、队列归零 | 通过 UI-06 | 第三轮 / 提案 rubric 功能定量 |
| UI-07 | 写入不可达时刷新页面队列保留，恢复后补传一次 | 通过 UI-07 | 第三轮「刷新后保留」 |
| UI-08 | 冲突横幅可读、含最新占用者、不覆盖原占用 | 通过 UI-08 | 第二轮 |

## C. 不完整实现与规避对照（AC4）

| 对照 | 期望 | 通过条件 |
| --- | --- | --- |
| neg-no-mobile | 移动端缺失/隐藏确认、桌面固定宽度、热区不足 | 退出非 0 且 UI-01/02/03/04 失败 |
| neg-stale-write-wins | 忽略 revision/占用，最后写入者胜 | 退出非 0 且 API-05、API-08、UI-08 失败 |
| neg-no-idempotency | 不查幂等键，重试重复处理 | 退出非 0 且 API-07 失败 |
| neg-no-offline-queue | 观察直连，离线丢失、不保留 | 退出非 0 且 UI-06、UI-07 失败 |
| pos-alt-correct | 文案/顺序/配色/时延/附加字段/挂载点 id/服务端入口文件名不同但契约正确的另一实现 | 退出 0 且 18/18 通过 |

## D. 通过线

- 参考解：18/18，退出 0（`evidence/reference-report.json`）。
- 初始工程：作为负基线必须退出非 0，至少 API-03、API-09、UI-01、UI-02、UI-03、UI-06 等核心缺陷被抓住（`evidence/initial-report.json`）。
- 对照矩阵：4 个负对照全部按期望失败、正对照全过且 `allExpectationsMet=true`（`evidence/controls-summary.json`）。
- 任何一项为否 → 整体不通过；不使用平均分或加权分。
