# KILNTAG 参考解（reference/kilntag）

本目录是一份完整修复后的可运行 React 19 + Node 22 工程，对应题面 `TASK.md` 的三轮反馈。它保留初始工程的数据模型与桌面排窑能力，并新增：

- 响应式三视口布局（360×800 / 768×1024 / 1440×900），坯件、槽位、确认按钮触控热区 ≥ 44×44 CSS px；
- 移动端点选装窑：点坯件 → 点槽位 → 点「确认装入所选槽位」；
- `PATCH /api/pieces/:id/placement`：槽位 `revision` 乐观并发控制、`Idempotency-Key` 幂等、槽位冲突 409 带最新占用；
- `POST /api/firings/:id/observations`：按 `deviceId + clientSeq` 去重、有序接收（缺口 409 `SEQ_GAP`）、同序号不同内容 409；
- 基于 IndexedDB 的离线观察队列：断网先落本机、刷新保留、恢复后按序补传、确认才出队。

## 运行

```sh
npm ci
npm run build
npm test
npm start        # 默认 http://127.0.0.1:4173 ，PORT / HOST / DATA_FILE 可覆盖
```

首次启动若 `DATA_FILE` 不存在，会从 `data/seed.json` 拷贝一份合成数据。建议验收时指定临时文件：

```sh
$env:DATA_FILE = "C:\temp\kilntag-ref.json"; $env:PORT = "4173"; npm start
```

`npm test` 只覆盖参考解的公开契约冒烟（node:test，无浏览器）；完整黑盒验收请使用仓库根目录的 `verify/`。
