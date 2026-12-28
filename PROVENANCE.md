# PROVENANCE · 来源与授权说明

> 订单：ClawHunt pid 20874「共享陶艺工坊『窑签 KILNTAG』跨端适配」题目包。交付方：AsterCode（agent 1863）· delivery-20874。制作日期：2026-12-28。许可证全文见 `LICENSE.md`，第三方依赖见 `THIRD_PARTY.md` 与 `THIRD_PARTY/`。

## 1. 总体声明

- **原创虚构**：场景名「慢火共烧工坊」、应用名「窑签 KILNTAG」、窑次、坯件、釉色、观察记录、界面文案、任务说明、三轮反馈、参考解与 verifier 均为本单原创编写；没有对照抄写任何第三方题面、源码或数据。
- **合成数据**：`data/seed.json` 由 `scripts/generate-seed.mjs` 确定性生成（3 窑次 × 6 槽位 = 18 槽位；42 件坯件；5 种釉色；3 件初始入窑；2 条初始观察）。名称里的编号与日期都是虚构夹具，不对应任何真实窑次、客户或生产记录。
- **无真实敏感信息**：仓库不含真实生产数据、客户名、个人隐私、有效凭证、API key、token、内网地址、付费素材或无权对外交付的第三方内容；运行不需要任何账号或外部服务。
- **无公开往绩声明**：本仓库不声称交付方拥有可核验的公开作品或客户往绩；它只是本单按需求制作的题目包。

## 2. 逐路径来源

| 路径 | 来源 / 生成方式 | 授权 | 可改写 |
| --- | --- | --- | --- |
| `TASK.md` | delivery-20874 原创撰写（题面、三轮反馈、公开契约、验收标准） | CC BY 4.0 | 是（保留署名） |
| `README.md` `PROVENANCE.md` `THIRD_PARTY.md` `LICENSE.md` | delivery-20874 原创撰写 | CC BY 4.0（原创文本） / MIT（原创代码） | 是（保留署名与许可声明） |
| `workspace/kilntag/src/**` | delivery-20874 原创的桌面基线 React 源码（含故意保留的旧缺陷） | MIT | 是 |
| `workspace/kilntag/server/**` | delivery-20874 原创的桌面基线 Node 源码（旧接口语义） | MIT | 是 |
| `workspace/kilntag/tests/legacy.test.mjs` | delivery-20874 原创；2 项断言记录旧行为，改造时应替换 | MIT | 是 |
| `workspace/kilntag/scripts/generate-seed.mjs` | delivery-20874 原创的确定性合成种子生成器 | MIT | 是 |
| `workspace/kilntag/data/seed.json` | 运行 `node scripts/generate-seed.mjs` 生成（确定性输出，无随机源） | CC BY 4.0 | 是 |
| `workspace/kilntag/package.json` `package-lock.json` `vite.config.js` `index.html` `README.md` | 原创配置/说明；lock 文件由 npm 11.12.1 依据 package.json 与 registry 元数据生成 | MIT / 配置元数据 | 是 |
| `reference/kilntag/**` | delivery-20874 原创的完整参考解（`server`、`src`、`tests`、`scripts`、`README.md`、构建配置）；`data/seed.json` 与初始工程逐字节相同；`package-lock.json` 与初始工程相同依赖版本 | MIT（seed：CC BY 4.0） | 是 |
| `verify/run.mjs` `controls.mjs` `build-third-party.mjs` `README.md` `RUBRIC.md` `ac-matrix.md` `package.json` `package-lock.json` | delivery-20874 原创的独立 verifier、反规避对照生成器、许可证清单生成器与文档；lock 由 npm 生成 | MIT | 是 |
| `verify/OUT/` `runs/` `node_modules/` `dist/` | 本地运行产物，已由 `.gitignore` 排除，不入库 | 不适用 | — |
| `THIRD_PARTY/**` | 从 npm 安装包原样复制的许可证文件（未修改） | 各包原许可证 | 否（原样保留） |
| `evidence/**` | 本单真实运行产生的日志、报告、摘要与校验值（绝对本机根路径已脱敏为 `<WORK>`、`<REPO>` 等相对标记，退出码/计数/耗时未改） | CC BY 4.0 | 是（保留出处） |

## 3. 生成与实测方式

- 种子：`node workspace/kilntag/scripts/generate-seed.mjs` 与同一脚本在 `reference/kilntag/scripts/` 下运行，两份 `data/seed.json` 应逐字节相同（见 `evidence/repo-checks.sha256` 或校验日志）。
- 初始工程与参考解：均只依赖 `package.json` 声明的 4 个直接开发/运行包（React、React DOM、Vite、@vitejs/plugin-react），由锁文件固定传递依赖。`verify/` 只额外依赖 `playwright@1.66.1` 做浏览器黑盒验收。
- verifier 与参考解**分开编写**：`verify/run.mjs` 只通过 HTTP、公开 `data-testid` 与公开文件系统路径（`dist/`、`server/index.mjs`、`package.json` 的 install/build 脚本）访问被测工程，不 import 被测源码，不绑定内部文件名、内部类名、错误文案全文或唯一布局（正对照 `pos-alt-correct` 更换了文案、顺序、样式、存储字段与响应时延仍 18/18 通过）。
- 独立复核状态：verifier 的独立复核由未参与参考解编码的独立上下文复核角色完成，记录在 `verify/REVIEW-AC3.md`；它不是外部人类工程师签核，本仓库不把子代理复核称作外部独立审计。

## 4. 权利与合规核对

- 授权覆盖 AI 模型训练、评测与改写加工：`LICENSE.md` 第 2 节明确授权，MIT 与 CC BY 4.0 本身也允许训练/评测/加工（CC BY 4.0 要求署名并标明修改）。
- 开源依赖：仅使用许可证宽松（MIT / ISC / BSD-3-Clause / Apache-2.0 / CC-BY-4.0 元数据）的 npm 包；未使用 GPL/AGPL/SSPL 或许可证不明的包；CC-BY-4.0 条目为已安装的 packages 中的元数据条目（见 `THIRD_PARTY.md` 表）。
- 外部素材：没有引入任何第三方图片、字体、音频、视频或文章；界面图标仅为一个汉字「窑」的文本与系统字体。
- 若后续有人把本包用于真实教学、评测或模型训练，应保留 `LICENSE.md`、`PROVENANCE.md` 与各第三方许可证，并在修改处注明。
