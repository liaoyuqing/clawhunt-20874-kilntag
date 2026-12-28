# KILNTAG 初始工程（workspace/kilntag）

这是「窑签 KILNTAG」的桌面时代基线，可独立安装、构建、启动。它故意保留了待改造的旧行为，**不是目标形态**；目标契约、三轮反馈与验收范围见仓库根目录 `TASK.md`。

## 现状（保留的旧功能）

- 顶层可选窑次、按釉色筛选坯件；显示 3 窑次 / 18 槽位 / 42 件坯件（合成种子）。
- 桌面用 HTML5 拖拽把坯件放到槽位：`POST /api/firings/:firingId/slots/:slotId/assign`，最后写入者覆盖，旧槽位不释放，不做任何校验。
- 窑房观察表单直接 `POST /api/firings/:firingId/observations`，必须联网；每次提交都新增一条，无设备序号、无去重、无离线队列。
- CSS 以 1120px 最小宽度排版，没有响应式断点，坯件/槽位热区偏小，也没有移动端确认按钮。

## 运行

```sh
npm ci
npm run build
npm test        # 仅验证旧基线：2 项通过（其中一项把旧缺陷行为写成断言，改造时应替换）
npm start       # 默认 http://127.0.0.1:4173 ；PORT / HOST / DATA_FILE 可覆盖
```

首次启动会在 `DATA_FILE`（默认 `data/runtime.json`，已被 .gitignore 忽略）不存在时从 `data/seed.json` 拷贝一份合成数据。

## 待解决的缺口（详见 TASK.md）

1. 移动端/平板不可用：无响应式布局、无点选装窑与确认流程；
2. 并发装窑互相覆盖：无 revision 校验、无 `PATCH /api/pieces/:id/placement`、无 `Idempotency-Key`；
3. 观察记录联网才能记、会重复、没有设备序号与顺序保证、没有 IndexedDB 离线队列。

种子数据全部为虚构合成（见 `scripts/generate-seed.mjs` 与仓库根 `PROVENANCE.md`）。
