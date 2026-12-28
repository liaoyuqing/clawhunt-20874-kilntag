# EVIDENCE · 实测证据索引

本目录所有日志、报告与摘要都来自本单在本机的真实运行（Windows x64、Node v22.22.2、npm 11.12.1、Playwright 1.66.1 + 无头 Chromium）。`.gitignore` 的 `*.log` 已被 `!evidence/**/*.log` 具名放行，所以 `evidence/` 下的 `.log` 都真实入库；`runs/`、`verify/out/` 等本机运行目录不入库。仓库根 `.gitattributes` 为 `* text=auto eol=lf`，所有文本入库与检出均为 LF。复制进仓库时**只**做了两件事：把本机绝对路径替换为 `<WORK>` / `<WORKPARENT>` / `<BASE>` / `<NODE_HOME>` / `<USERPROFILE>` 之类的标记，并去掉终端 ANSI 颜色码；退出码、计数、耗时、断言内容与哈希均未改动。原始产物在交付工作机的 `runs/` 目录（不入库）。

## 文件对照

| 证据 | 来源命令（真实运行） | 关键结果 |
| --- | --- | --- |
| `reference-report.json` | 对干净副本运行 `node verify/run.mjs --target <clean-copy> --label reference`（verifier 自己执行 `npm ci` 与 `npm run build`） | 18/18 通过，exit 0，runId `c9693e2b`，检查耗时合计 19,488ms |
| `logs/reference-install.log` `logs/reference-build.log` `logs/reference-verify.log` `logs/reference-summary.txt` | 同上 | `npm ci` exit 0；`vite build` exit 0；逐项 PASS |
| `initial-report.json` | 对冷拷贝 `runs/cold-initial/app` 运行 verifier（`--skip-install --skip-build`，因为此前已显式冷装/构建） | 4/18 通过、14 失败，exit 1（预期负基线） |
| `cold/initial/install.log` `cold/initial/build.log` `cold/initial/test.log` | 初始工程冷拷贝：`npm ci --cache <新建空目录> --no-audit --no-fund`；`npm run build`；`npm test` | exit 0 / exit 0 / exit 0（2 项旧基线通过） |
| `cold/initial/stability.json` | `node verify/stability.mjs --target runs/cold-initial/app --runs 3 --skip-build` | stable=true，三次状态哈希相同 |
| `cold/reference/install.log` `cold/reference/build.log` `cold/reference/test.log` | 参考解冷拷贝同样执行空缓存 `npm ci`、build、`npm test` | exit 0 / exit 0 / exit 0（5/5 通过） |
| `cold/reference/stability.json` | 同 stability 命令 | stable=true，三次状态哈希相同 |
| `cold/cache-entries.json` | 冷运行结束后列举两个新建缓存目录 | 每份缓存运行前为空，结束后含 `_cacache`、`_logs`、`_update-notifier-last-checked` |
| `stability-reference.json` `stability-initial.json` | 对 `reference/kilntag` 与 `workspace/kilntag` 各执行 `node verify/stability.mjs --runs 3` | 两个工程均 3/3 启动成功，规范化状态 SHA-256 均为 `494c922429219d95ea0a9b28a02f771a46974634d9f9004f337dc0a1d3523003` |
| `controls-summary.json` | 在**全新默认 Windows clone**（`core.autocrlf` 默认值）中运行 `node verify/controls.mjs --out runs/controls-r2`（见 `controls/controls.log`） | allExpectationsMet=true；4 负对照均按目标断言失败且 exit 1；正对照 18/18 exit 0 |
| `controls/<name>-report.json` `controls/<name>.log` | 同一对照运行中逐份生成的 verifier 报告与输出 | 见各报告的 `summary` 与 `checks[].error` |
| CRLF 检出副本对照 | 把全新默认 clone 的 154 个跟踪文本整体转为 CRLF（`styles.css` 含 241 个 CR 字节）后运行 `node verify/controls.mjs --out runs/controls-crlf` | 退出 0、allExpectationsMet=true，5 个对照结果与上表逐项相同（证实 `readLf` 锚点对 CRLF 稳健） |
| `package-check.json` | `node verify/package-check.mjs` | 28 项必备文件齐全、种子同哈希、锁文件直接依赖范围一致、ok=true |
| `third-party-inventory.json` | `node verify/build-third-party.mjs <WORK>` | 117 个包：65 个随附许可证原文、52 个以 package.json/npm 元数据声明（未安装的其他平台可选二进制）；许可证集合 MIT / Apache-2.0 / CC-BY-4.0 / ISC / BSD-3-Clause |
| `structure.txt` | `node verify/assemble-evidence.mjs <WORK>` 的仓库文件清点 | 文件清单与字节数（不含 `runs/`、`node_modules/`、`dist/`、`verify/out/` 与内部交接文件） |
| `checksums.sha256` | `node verify/make-checksums.mjs <WORK>`：只列 git 索引里真实入库的文件（`git ls-files`，153 条，排除清单自身），文本按 LF 归一后计算 SHA-256；17 个证据 `.log` 已由 `.gitignore` 的 `!evidence/**/*.log` 放行入库 | `node verify/check-checksums.mjs`（无参、任意工作目录、中文路径均可用）在全新默认 Windows clone 与 `core.autocrlf=false` clone 均实测 `checked=153 ok=153 missing=0 mismatch=0`、exit 0（文本先归一 CRLF→LF 再哈希） |

## 对照矩阵结果摘录（controls-summary.json）

| 对照 | 类型 | 退出码 | 通过/总数 | 失败检查 | 期望 |
| --- | --- | --- | --- | --- | --- |
| neg-no-mobile | 负 | 1 | 11/18 | UI-01, UI-02, UI-03, UI-04, UI-06, UI-07, UI-08 | 选中目标 UI-01/02/03/04 必须失败，实际全部失败 |
| neg-stale-write-wins | 负 | 1 | 15/18 | API-05, API-08, UI-08 | 目标 API-05/08、UI-08 全部失败 |
| neg-no-idempotency | 负 | 1 | 17/18 | API-07 | 目标 API-07 失败 |
| neg-no-offline-queue | 负 | 1 | 16/18 | UI-06, UI-07 | 目标 UI-06/07 全部失败 |
| pos-alt-correct | 正 | 0 | 18/18 | 无 | 全过 |

负对照在 UI 之外多抓到的条目也合理：`neg-no-mobile` 在 ≤800px 隐藏确认按钮并把热区缩到 30px，因此移动/平板点选与依赖确认按钮的离线、冲突测试也一起失败；`neg-stale-write-wins` 的占用槽会被覆盖，所以冲突横幅 UI-08 必然失败。

## 未纳入的产物

`runs/` 下的源码副本、`node_modules`、`dist`、Chromium 用户数据与 `verify/out/` 属于本机运行产物，未入库；`node_modules` 与构建输出不入库但由锁文件与上述冷安装日志证明可重建。`session-id.txt`、`REVIEW.md`、交付正文不在公开仓库内（已在 `.gitignore` 排除，且入队前移出工作目录）。
