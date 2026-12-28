# 独立 verifier · KILNTAG 跨端适配题

`verify/run.mjs` 是一个黑盒验收器：它不 import 被测应用源码，只按 `TASK.md` 公开的 HTTP 契约、`data-testid` 契约、文件布局与 npm 脚本操作目标工程或浏览器。输出逐项 expected / actual / status / error / 耗时；全部通过退出 `0`，任一断言、安装、构建或服务启动失败退出 `1`。

## 运行

```sh
npm ci --dir verify                     # 仅首次；需要网络下载 playwright
npx --prefix verify playwright install chromium   # 仅首次；如本机已缓存 Chromium 可跳过
node verify/run.mjs --target reference/kilntag --out <report-dir> --label reference
node verify/run.mjs --target workspace/kilntag --out <report-dir> --label initial
node verify/controls.mjs --out <controls-dir>
```

- 默认每次对目标工程执行 `npm ci` 与 `npm run build`，再用随机空闲端口、全新临时 `DATA_FILE` 调目标工程自己的 `npm start`（不假定服务端入口文件名）；`--skip-install` / `--skip-build` 只用于对照矩阵复用已解析依赖（仍会构建并全新启动）。`stability.mjs` 同样走 `npm start`。`controls.mjs` 对每个对照使用完整源码副本 + 指向已安装依赖的 junction，逐份构建、逐份以全新数据文件验收。
- 运行环境实测：Windows x64、Node v22.22.2、npm 11.12.1、Playwright 1.66.1 + 随包 Chromium（无头）。依赖与 Chromium 首次安装需要网络；验收运行本身不需要任何外部服务、账号或密钥。
- `run.mjs` 也提供 `--help`。检查项在报告中按固定 ID 排序：`API-01..API-10`、`UI-01..UI-08`。

## 检查清单与判据

| ID | 检查 | 通过条件（二值） |
| --- | --- | --- |
| API-01 | `GET /api/state` 数据契约 | 3 窑次、18 槽位、42 坯件、5 釉色；槽位有整数 revision≥0 与 null/string pieceId；firings 暴露 shelves |
| API-02 | 健康检查与静态页面 | `GET /api/health` 200 且 `ok:true`；`GET /` 200、content-type 为 HTML 且返回含 `<html>` 与 `<script>` 的页面外壳（不检查挂载点 id；页面真实渲染由浏览器用例 UI-01 确认） |
| API-03 | 正常装窑 | PATCH 200；响应 slot.pieceId 为新坯件、revision=旧值+1；GET state 持久化一致 |
| API-04 | 输入校验 | 缺 Key→400 IDEMPOTENCY_KEY_REQUIRED；未知坯件/槽位→404 PIECE_NOT_FOUND/SLOT_NOT_FOUND；revision 非法→400 BAD_REQUEST；拒绝后全部槽位 revision 不变 |
| API-05 | 占用槽冲突 | 旧 revision→409 STALE_REVISION 且 body.slot 含当前占用者与最新 revision；最新 revision→409 SLOT_OCCUPIED 且 body.slot 含占用者；占用不变 |
| API-06 | 跨窑冲突 | 已在 F1 的坯件放入 F2 空槽→409 PIECE_IN_OTHER_FIRING；目标槽仍空、来源仍在 F1 |
| API-07 | 幂等键 | 同键同体 3 并发全部 200，恰 1 次 `replayed:false`、2 次 `replayed:true`，槽位只写一次（revision +1）；同键异体→422 IDEMPOTENCY_KEY_REUSED 且无写；迟到重放仍 200 replayed |
| API-08 | 10 轮并发抢槽 | 每轮两设备对同一空槽用同一 revision 并发 PATCH：状态集合恰为 {200,409}；409 code ∈ {STALE_REVISION, SLOT_OCCUPIED}；409 的 body.slot.pieceId=胜者、revision=原值+1；持久化槽位为胜者且 revision+1 |
| API-09 | 观察有序与去重 | 首条 seq=2→409 SEQ_GAP expectedNext=1；seq=1→201；同内容重放→200 replayed；同序号异内容→409 OBSERVATION_CONFLICT；seq=2→201；温度越界→400；另一设备 seq=1 独立 201；GET 得到 devA=[1,2] 且只一条、顺序与内容正确 |
| API-10 | 状态轮询性能 | 连续 20 次 GET /api/state 全部 200，p95 < 2000ms（宽松阈值，防明显退化的卡顿） |
| UI-01 | 三视口无横向溢出 | 360×800、768×1024、1440×900 下 document 与 body 的 scrollWidth ≤ innerWidth+1；无 pageerror |
| UI-02 | 移动端热区与可达 | 360×800 下首个坯件、首个槽位、确认按钮 boundingBox ≥44×44；滚动到视口后中心点 elementFromPoint 命中自身或后代 |
| UI-03 | 移动点选装窑 | 360×800 触控上下文：选窑次/釉色 → 点坯件 → 点空槽 → 点确认，≥15s 内 API state 中该槽位出现该坯件；无冲突横幅 |
| UI-04 | 平板点选装窑 | 768×1024 触控上下文：在 F2 重复点选流程并持久化 |
| UI-05 | 桌面回归 | 1440×900：`glaze-filter=all` 渲染全部 42 件；选择某釉色后可见集合恰为该釉色坯件；`dragTo` 拖拽空坯件到 F3 空槽后在 API state 持久化 |
| UI-06 | 真离线队列 | 移动上下文 `setOffline(true)` 后连续提交 3 条观察：`pending-count` 依次为 1/2/3，离线期间 API 无这些备注；恢复在线后 ≤25s `pending-count`=0，API 中恰 3 条、同 deviceId、clientSeq=1,2,3、备注顺序为 1→2→3 且无重复 |
| UI-07 | 刷新保留待同步 | 在线但拦截所有非 GET 的 `/api/` 请求：提交 1 条→pending=1；刷新页面后 pending 仍为 1；取消拦截后待同步归零，该备注在 API 中恰好出现一次 |
| UI-08 | 冲突可读且不覆盖 | 360×800：点未入窑坯件 → 点 F1 已占槽 → 点确认；`conflict-banner` 可见、文本非空且包含当前占用坯件名字或 id；API 中该槽位占用者不变 |

判定线：**18/18 全过才通过**（任一失败即整体失败）。每条只有 pass/fail，无部分分。`RUBRIC.md` 给出对应的验收条款与判定说明。

## 对照矩阵

`controls.mjs` 从冻结参考解生成 4 个不完整/规避实现与 1 个不同正确实现，逐个运行同一 verifier 并断言：

- `neg-no-mobile`：固定 1120px 最小宽 + ≤800px 隐藏确认按钮/缩小热区；必须被 UI-01、UI-02、UI-03、UI-04 抓住（整体退出非 0）。
- `neg-stale-write-wins`：去掉 revision 与占用校验（最后写入者胜）；必须被 API-05、API-08、UI-08 抓住。
- `neg-no-idempotency`：忽略幂等键查找，重试会被再次处理；必须被 API-07 抓住。
- `neg-no-offline-queue`：观察直接联网提交，失败不入库；必须被 UI-06、UI-07 抓住。
- `pos-alt-correct`：12ms 响应时延、错误文案改写、额外 state 字段、反转窑次/坯件渲染顺序、不同配色与移动端两列槽位；必须 18/18 通过并退出 0。

对照不修改被测源码之外的东西；副本、日志与逐项报告保留在传入的 `--out` 目录（仓库中由 `.gitignore` 排除），实测结果摘录在 `evidence/controls-summary.json`。

## 独立性与边界

- 设计只依据 `TASK.md` 与 `problem.json` 的 acceptance_criteria；未 import 参考解代码，未读取参考解的状态文件格式（只通过 HTTP 与 data-testid），服务启动走 `npm start`、页面只检查通用 HTML 外壳，因此也不假定服务端入口文件名或 DOM 挂载点 id。正对照 `pos-alt-correct` 把文案、渲染顺序、样式、响应时延、附加字段、挂载点（`id="app"`）与服务入口（`server/entry-alt.mjs`）都改掉后仍 18/18 通过。
- 每轮检查都使用同一服务的累计状态：种子每个窑次有 5 个空槽（共 15 个）与 39 件未入窑坯件。最坏情况下：F1 被 API-03 与 API-07 各消耗 1 个空槽、API-08 的 4 轮里 F1 的两件竞争坯件都首次入窑再消耗 2 个，剩 1 个；UI-03 再消耗最后 1 个，因此全部 18 项跑完时 F1 余 0 个空槽，F2 余 2 个、F3 余 2 个——没有任何用例依赖「还有第 16 个空槽」，也没有用例以空槽耗尽失败。API-08 在每窑的 3–4 轮里复用同一对坯件，后续轮次靠同窑移动释放旧槽。若候选实现消耗更多槽位（如一次成功写占多槽），那属于对契约的偏离，报告会以具体的空槽耗尽断言暴露。
- **已知覆盖边界（不写成已验证）**：① 同窑移动后旧槽释放、`freedSlot` 字段与「同件放回原槽 200 且 revision 不变」没有单独断言（API-08 会实际走到同窑移动，但只断言目标槽）；② 观察 4xx 冲突保留草稿并显示 `obs-error`、刷新后再次入队时 clientSeq 续接、5xx 退避间隔、不同窑次队列互不阻塞没有单独断言；③ 浏览器级「旧页面用旧 revision 确认触发 STALE_REVISION 横幅」没有单测（并发语义由 API-08 覆盖，冲突横幅由 UI-08 以 SLOT_OCCUPIED 覆盖）；④ 键盘操作未单独跑用例（参考解有 role=button 与 Enter/Space 处理）；⑤ 仅 Chromium；未覆盖真实移动设备硬件/触屏、多进程或多实例并发的文件锁、长时间 soak、鉴权与公网部署安全（契约明确为本地练习环境、无鉴权）。
- 独立复核由独立上下文复核角色完成，见 `REVIEW-AC3.md`；不是外部人类工程师审计。

## 行尾、校验与跨平台复现

- 仓库根 `.gitattributes` 为 `* text=auto eol=lf`（并对 `*.log` / `*.sha256` 显式 `eol=lf`）：文本入库与检出统一 LF，默认 Windows clone（`core.autocrlf=true`）与 `core.autocrlf=false` clone 得到的文本一致。
- `controls.mjs` 的 `replaceOnce` / `cutBetween` 先把读入文本与锚点的 `\r\n` 归一为 `\n` 再匹配与替换，因此即使工作树仍是 CRLF（人为改写或旧 clone）也能生成对照。
- `node verify/controls.mjs` 在**全新默认 Windows clone** 中可直接一次跑通：先 `npm ci --dir verify` 与 `npm ci --dir reference/kilntag`（`controls.mjs` 把参照依赖 junction 进对照副本），再运行；结果与 `evidence/controls-summary.json` 一致（见 `evidence/controls/controls.log`）。
- `evidence/checksums.sha256` 由 `node verify/make-checksums.mjs` 在 `git add -A` 之后生成：只列 git 索引中真实存在的文件（排除清单自身），按 LF 归一的 blob 内容计算 SHA-256。校验用 `node verify/check-checksums.mjs`（文本先归一 CRLF→LF、二进制原样哈希）；默认 clone 与 LF clone 都应输出 `checked=153 ok=153 missing=0 mismatch=0` 并退出 0。
- `make-checksums.mjs`、`check-checksums.mjs`、`assemble-evidence.mjs` 的仓库根都用 `fileURLToPath(import.meta.url)` 解析（与 `run.mjs` / `controls.mjs` / `package-check.mjs` 一致），不经过未解码的 URL pathname；因此三个脚本都可以**无参**从仓库根或任意工作目录运行，中文路径（如 `E:\…`）下也正常。`assemble-evidence.mjs` 的 `evidence/structure.txt` 只列 `git ls-files` 的入库文件（154 个，LF 归一字节数），不会收录 `runs/`、`clean/` 等本机目录。
- `evidence/` 下 `.log` 文件被 `.gitignore` 的 `!evidence/**/*.log` 放行入库；本机 `runs/`、`verify/out/` 不入库。
