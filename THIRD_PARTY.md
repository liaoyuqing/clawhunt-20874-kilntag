# THIRD_PARTY · 第三方依赖与许可证清单

本仓库的原创代码与文档（见 LICENSE.md）之外，构建/运行/验收使用了下列开源 npm 包。版本由 workspace/kilntag/package-lock.json、reference/kilntag/package-lock.json 与 verify/package-lock.json 精确锁定；下表由 evidence/third-party-inventory.json 的同一清单生成，能找到的许可证原文逐包复制在 THIRD_PARTY/<name>@<version>/LICENSE，未改一字。

- 运行时与构建：React 19、React DOM 19、Vite 7、@vitejs/plugin-react 及其传递依赖（仅在 npm ci / npm run build 时需要网络，应用运行时不访问外网）。
- 验收工具：Playwright 1.66.1 与 Playwright Core（仅 verify/ 使用；Chromium 浏览器二进制由 npx playwright install chromium 从微软官方分发获取，不在仓库内）。
- 没有使用任何付费素材、闭源 SDK、CDN 字体、真实业务数据或需要署名以外的附加条款；未复制任何第三方源码进原创代码。

| 包 | 版本 | 许可证 | 来源 | 用途 | 许可证原文 |
| --- | --- | --- | --- | --- | --- |
| @babel/code-frame | 7.29.20 | MIT | https://registry.npmjs.org/@babel/code-frame/7.29.20 | workspace + reference (app) | THIRD_PARTY/@babel__code-frame@7.29.20/LICENSE |
| @babel/compat-data | 7.29.17 | MIT | https://registry.npmjs.org/@babel/compat-data/7.29.17 | workspace + reference (app) | THIRD_PARTY/@babel__compat-data@7.29.17/LICENSE |
| @babel/core | 7.29.21 | MIT | https://registry.npmjs.org/@babel/core/7.29.21 | workspace + reference (app) | THIRD_PARTY/@babel__core@7.29.21/LICENSE |
| @babel/generator | 7.29.21 | MIT | https://registry.npmjs.org/@babel/generator/7.29.21 | workspace + reference (app) | THIRD_PARTY/@babel__generator@7.29.21/LICENSE |
| @babel/helper-compilation-targets | 7.29.17 | MIT | https://registry.npmjs.org/@babel/helper-compilation-targets/7.29.17 | workspace + reference (app) | THIRD_PARTY/@babel__helper-compilation-targets@7.29.17/LICENSE |
| @babel/helper-globals | 7.29.17 | MIT | https://registry.npmjs.org/@babel/helper-globals/7.29.17 | workspace + reference (app) | THIRD_PARTY/@babel__helper-globals@7.29.17/LICENSE |
| @babel/helper-module-imports | 7.29.17 | MIT | https://registry.npmjs.org/@babel/helper-module-imports/7.29.17 | workspace + reference (app) | THIRD_PARTY/@babel__helper-module-imports@7.29.17/LICENSE |
| @babel/helper-module-transforms | 7.29.20 | MIT | https://registry.npmjs.org/@babel/helper-module-transforms/7.29.20 | workspace + reference (app) | THIRD_PARTY/@babel__helper-module-transforms@7.29.20/LICENSE |
| @babel/helper-plugin-utils | 7.29.17 | MIT | https://registry.npmjs.org/@babel/helper-plugin-utils/7.29.17 | workspace + reference (app) | THIRD_PARTY/@babel__helper-plugin-utils@7.29.17/LICENSE |
| @babel/helper-string-parser | 7.29.20 | MIT | https://registry.npmjs.org/@babel/helper-string-parser/7.29.20 | workspace + reference (app) | THIRD_PARTY/@babel__helper-string-parser@7.29.20/LICENSE |
| @babel/helper-validator-identifier | 7.29.20 | MIT | https://registry.npmjs.org/@babel/helper-validator-identifier/7.29.20 | workspace + reference (app) | THIRD_PARTY/@babel__helper-validator-identifier@7.29.20/LICENSE |
| @babel/helper-validator-option | 7.29.17 | MIT | https://registry.npmjs.org/@babel/helper-validator-option/7.29.17 | workspace + reference (app) | THIRD_PARTY/@babel__helper-validator-option@7.29.17/LICENSE |
| @babel/helpers | 7.29.20 | MIT | https://registry.npmjs.org/@babel/helpers/7.29.20 | workspace + reference (app) | THIRD_PARTY/@babel__helpers@7.29.20/LICENSE |
| @babel/parser | 7.29.21 | MIT | https://registry.npmjs.org/@babel/parser/7.29.21 | workspace + reference (app) | THIRD_PARTY/@babel__parser@7.29.21/LICENSE |
| @babel/plugin-transform-react-jsx-self | 7.29.7 | MIT | https://registry.npmjs.org/@babel/plugin-transform-react-jsx-self/7.29.7 | workspace + reference (app) | THIRD_PARTY/@babel__plugin-transform-react-jsx-self@7.29.7/LICENSE |
| @babel/plugin-transform-react-jsx-source | 7.29.7 | MIT | https://registry.npmjs.org/@babel/plugin-transform-react-jsx-source/7.29.7 | workspace + reference (app) | THIRD_PARTY/@babel__plugin-transform-react-jsx-source@7.29.7/LICENSE |
| @babel/template | 7.29.17 | MIT | https://registry.npmjs.org/@babel/template/7.29.17 | workspace + reference (app) | THIRD_PARTY/@babel__template@7.29.17/LICENSE |
| @babel/traverse | 7.29.20 | MIT | https://registry.npmjs.org/@babel/traverse/7.29.20 | workspace + reference (app) | THIRD_PARTY/@babel__traverse@7.29.20/LICENSE |
| @babel/types | 7.29.20 | MIT | https://registry.npmjs.org/@babel/types/7.29.20 | workspace + reference (app) | THIRD_PARTY/@babel__types@7.29.20/LICENSE |
| @esbuild/aix-ppc64 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/aix-ppc64/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/android-arm64 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/android-arm64/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/android-arm | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/android-arm/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/android-x64 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/android-x64/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/darwin-arm64 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/darwin-arm64/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/darwin-x64 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/darwin-x64/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/freebsd-arm64 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/freebsd-arm64/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/freebsd-x64 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/freebsd-x64/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/linux-arm64 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/linux-arm64/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/linux-arm | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/linux-arm/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/linux-ia32 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/linux-ia32/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/linux-loong64 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/linux-loong64/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/linux-mips64el | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/linux-mips64el/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/linux-ppc64 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/linux-ppc64/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/linux-riscv64 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/linux-riscv64/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/linux-s390x | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/linux-s390x/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/linux-x64 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/linux-x64/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/netbsd-arm64 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/netbsd-arm64/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/netbsd-x64 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/netbsd-x64/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/openbsd-arm64 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/openbsd-arm64/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/openbsd-x64 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/openbsd-x64/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/openharmony-arm64 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/openharmony-arm64/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/sunos-x64 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/sunos-x64/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/win32-arm64 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/win32-arm64/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/win32-ia32 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/win32-ia32/0.28.2 | workspace + reference (app) | package.json 声明 |
| @esbuild/win32-x64 | 0.28.2 | MIT | https://registry.npmjs.org/@esbuild/win32-x64/0.28.2 | workspace + reference (app) | package.json 声明 |
| @jridgewell/gen-mapping | 0.3.13 | MIT | https://registry.npmjs.org/@jridgewell/gen-mapping/0.3.13 | workspace + reference (app) | THIRD_PARTY/@jridgewell__gen-mapping@0.3.13/LICENSE |
| @jridgewell/remapping | 2.3.5 | MIT | https://registry.npmjs.org/@jridgewell/remapping/2.3.5 | workspace + reference (app) | THIRD_PARTY/@jridgewell__remapping@2.3.5/LICENSE |
| @jridgewell/resolve-uri | 3.1.3 | MIT | https://registry.npmjs.org/@jridgewell/resolve-uri/3.1.3 | workspace + reference (app) | THIRD_PARTY/@jridgewell__resolve-uri@3.1.3/LICENSE |
| @jridgewell/sourcemap-codec | 1.6.0 | MIT | https://registry.npmjs.org/@jridgewell/sourcemap-codec/1.6.0 | workspace + reference (app) | THIRD_PARTY/@jridgewell__sourcemap-codec@1.6.0/LICENSE |
| @jridgewell/trace-mapping | 0.3.31 | MIT | https://registry.npmjs.org/@jridgewell/trace-mapping/0.3.31 | workspace + reference (app) | THIRD_PARTY/@jridgewell__trace-mapping@0.3.31/LICENSE |
| @rolldown/pluginutils | 1.0.0-rc.3 | MIT | https://registry.npmjs.org/@rolldown/pluginutils/1.0.0-rc.3 | workspace + reference (app) | THIRD_PARTY/@rolldown__pluginutils@1.0.0-rc.3/LICENSE |
| @rollup/rollup-android-arm-eabi | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-android-arm-eabi/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-android-arm64 | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-android-arm64/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-android-x64 | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-android-x64/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-darwin-arm64 | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-darwin-arm64/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-darwin-x64 | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-darwin-x64/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-freebsd-arm64 | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-freebsd-arm64/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-freebsd-x64 | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-freebsd-x64/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-linux-arm-gnueabihf | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-linux-arm-gnueabihf/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-linux-arm-musleabihf | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-linux-arm-musleabihf/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-linux-arm64-gnu | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-linux-arm64-gnu/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-linux-arm64-musl | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-linux-arm64-musl/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-linux-loong64-gnu | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-linux-loong64-gnu/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-linux-loong64-musl | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-linux-loong64-musl/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-linux-ppc64-gnu | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-linux-ppc64-gnu/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-linux-ppc64-musl | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-linux-ppc64-musl/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-linux-riscv64-gnu | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-linux-riscv64-gnu/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-linux-riscv64-musl | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-linux-riscv64-musl/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-linux-s390x-gnu | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-linux-s390x-gnu/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-linux-x64-gnu | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-linux-x64-gnu/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-linux-x64-musl | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-linux-x64-musl/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-openbsd-x64 | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-openbsd-x64/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-openharmony-arm64 | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-openharmony-arm64/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-win32-arm64-msvc | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-win32-arm64-msvc/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-win32-ia32-msvc | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-win32-ia32-msvc/4.71.1 | workspace + reference (app) | package.json 声明 |
| @rollup/rollup-win32-x64-gnu | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-win32-x64-gnu/4.71.1 | workspace + reference (app) | THIRD_PARTY/@rollup__rollup-win32-x64-gnu@4.71.1/LICENSE |
| @rollup/rollup-win32-x64-msvc | 4.71.1 | MIT | https://registry.npmjs.org/@rollup/rollup-win32-x64-msvc/4.71.1 | workspace + reference (app) | THIRD_PARTY/@rollup__rollup-win32-x64-msvc@4.71.1/LICENSE |
| @types/babel__core | 7.20.5 | MIT | https://registry.npmjs.org/@types/babel__core/7.20.5 | workspace + reference (app) | THIRD_PARTY/@types__babel__core@7.20.5/LICENSE |
| @types/babel__generator | 7.27.1 | MIT | https://registry.npmjs.org/@types/babel__generator/7.27.1 | workspace + reference (app) | THIRD_PARTY/@types__babel__generator@7.27.1/LICENSE |
| @types/babel__template | 7.4.4 | MIT | https://registry.npmjs.org/@types/babel__template/7.4.4 | workspace + reference (app) | THIRD_PARTY/@types__babel__template@7.4.4/LICENSE |
| @types/babel__traverse | 7.28.0 | MIT | https://registry.npmjs.org/@types/babel__traverse/7.28.0 | workspace + reference (app) | THIRD_PARTY/@types__babel__traverse@7.28.0/LICENSE |
| @types/estree | 1.0.11 | MIT | https://registry.npmjs.org/@types/estree/1.0.11 | workspace + reference (app) | THIRD_PARTY/@types__estree@1.0.11/LICENSE |
| @vitejs/plugin-react | 5.2.0 | MIT | https://registry.npmjs.org/@vitejs/plugin-react/5.2.0 | workspace + reference (app) | THIRD_PARTY/@vitejs__plugin-react@5.2.0/LICENSE |
| baseline-browser-mapping | 2.11.46 | Apache-2.0 | https://registry.npmjs.org/baseline-browser-mapping/2.11.46 | workspace + reference (app) | THIRD_PARTY/baseline-browser-mapping@2.11.46/LICENSE |
| browserslist | 4.30.0 | MIT | https://registry.npmjs.org/browserslist/4.30.0 | workspace + reference (app) | THIRD_PARTY/browserslist@4.30.0/LICENSE |
| caniuse-lite | 1.0.30001835 | CC-BY-4.0 | https://registry.npmjs.org/caniuse-lite/1.0.30001835 | workspace + reference (app) | THIRD_PARTY/caniuse-lite@1.0.30001835/LICENSE |
| convert-source-map | 2.0.0 | MIT | https://registry.npmjs.org/convert-source-map/2.0.0 | workspace + reference (app) | THIRD_PARTY/convert-source-map@2.0.0/LICENSE |
| debug | 4.4.3 | MIT | https://registry.npmjs.org/debug/4.4.3 | workspace + reference (app) | THIRD_PARTY/debug@4.4.3/LICENSE |
| electron-to-chromium | 1.5.515 | ISC | https://registry.npmjs.org/electron-to-chromium/1.5.515 | workspace + reference (app) | THIRD_PARTY/electron-to-chromium@1.5.515/LICENSE |
| esbuild | 0.28.2 | MIT | https://registry.npmjs.org/esbuild/0.28.2 | workspace + reference (app) | THIRD_PARTY/esbuild@0.28.2/LICENSE |
| escalade | 3.2.0 | MIT | https://registry.npmjs.org/escalade/3.2.0 | workspace + reference (app) | THIRD_PARTY/escalade@3.2.0/LICENSE |
| fdir | 6.5.0 | MIT | https://registry.npmjs.org/fdir/6.5.0 | workspace + reference (app) | THIRD_PARTY/fdir@6.5.0/LICENSE |
| fsevents | 2.3.3 | MIT | https://registry.npmjs.org/fsevents/2.3.3 | workspace + reference (app) | package.json 声明 |
| gensync | 1.0.0-beta.2 | MIT | https://registry.npmjs.org/gensync/1.0.0-beta.2 | workspace + reference (app) | THIRD_PARTY/gensync@1.0.0-beta.2/LICENSE |
| js-tokens | 4.0.0 | MIT | https://registry.npmjs.org/js-tokens/4.0.0 | workspace + reference (app) | THIRD_PARTY/js-tokens@4.0.0/LICENSE |
| jsesc | 3.1.0 | MIT | https://registry.npmjs.org/jsesc/3.1.0 | workspace + reference (app) | package.json 声明 |
| json5 | 2.2.3 | MIT | https://registry.npmjs.org/json5/2.2.3 | workspace + reference (app) | THIRD_PARTY/json5@2.2.3/LICENSE |
| lru-cache | 5.1.1 | ISC | https://registry.npmjs.org/lru-cache/5.1.1 | workspace + reference (app) | THIRD_PARTY/lru-cache@5.1.1/LICENSE |
| ms | 2.1.3 | MIT | https://registry.npmjs.org/ms/2.1.3 | workspace + reference (app) | THIRD_PARTY/ms@2.1.3/LICENSE |
| nanoid | 3.3.20 | MIT | https://registry.npmjs.org/nanoid/3.3.20 | workspace + reference (app) | THIRD_PARTY/nanoid@3.3.20/LICENSE |
| node-releases | 2.0.71 | MIT | https://registry.npmjs.org/node-releases/2.0.71 | workspace + reference (app) | THIRD_PARTY/node-releases@2.0.71/LICENSE |
| picocolors | 1.1.1 | ISC | https://registry.npmjs.org/picocolors/1.1.1 | workspace + reference (app) | THIRD_PARTY/picocolors@1.1.1/LICENSE |
| picomatch | 4.0.7 | MIT | https://registry.npmjs.org/picomatch/4.0.7 | workspace + reference (app) | THIRD_PARTY/picomatch@4.0.7/LICENSE |
| playwright-core | 1.66.1 | Apache-2.0 | https://registry.npmjs.org/playwright-core/1.66.1 | verify (tooling) | THIRD_PARTY/playwright-core@1.66.1/LICENSE |
| playwright | 1.66.1 | Apache-2.0 | https://registry.npmjs.org/playwright/1.66.1 | verify (tooling) | THIRD_PARTY/playwright@1.66.1/LICENSE |
| postcss | 8.5.35 | MIT | https://registry.npmjs.org/postcss/8.5.35 | workspace + reference (app) | THIRD_PARTY/postcss@8.5.35/LICENSE |
| react-dom | 19.3.1 | MIT | https://registry.npmjs.org/react-dom/19.3.1 | workspace + reference (app) | THIRD_PARTY/react-dom@19.3.1/LICENSE |
| react-refresh | 0.18.0 | MIT | https://registry.npmjs.org/react-refresh/0.18.0 | workspace + reference (app) | THIRD_PARTY/react-refresh@0.18.0/LICENSE |
| react | 19.3.1 | MIT | https://registry.npmjs.org/react/19.3.1 | workspace + reference (app) | THIRD_PARTY/react@19.3.1/LICENSE |
| rollup | 4.71.1 | MIT | https://registry.npmjs.org/rollup/4.71.1 | workspace + reference (app) | THIRD_PARTY/rollup@4.71.1/LICENSE |
| scheduler | 0.28.0 | MIT | https://registry.npmjs.org/scheduler/0.28.0 | workspace + reference (app) | THIRD_PARTY/scheduler@0.28.0/LICENSE |
| semver | 6.3.2 | ISC | https://registry.npmjs.org/semver/6.3.2 | workspace + reference (app) | THIRD_PARTY/semver@6.3.2/LICENSE |
| source-map-js | 1.3.0 | BSD-3-Clause | https://registry.npmjs.org/source-map-js/1.3.0 | workspace + reference (app) | THIRD_PARTY/source-map-js@1.3.0/LICENSE |
| tinyglobby | 0.2.17 | MIT | https://registry.npmjs.org/tinyglobby/0.2.17 | workspace + reference (app) | THIRD_PARTY/tinyglobby@0.2.17/LICENSE |
| update-browserslist-db | 1.4.1 | MIT | https://registry.npmjs.org/update-browserslist-db/1.4.1 | workspace + reference (app) | THIRD_PARTY/update-browserslist-db@1.4.1/LICENSE |
| vite | 7.3.8 | MIT | https://registry.npmjs.org/vite/7.3.8 | workspace + reference (app) | THIRD_PARTY/vite@7.3.8/LICENSE |
| yallist | 3.1.1 | ISC | https://registry.npmjs.org/yallist/3.1.1 | workspace + reference (app) | THIRD_PARTY/yallist@3.1.1/LICENSE |

共 117 个包；其中 65 个随附许可证原文，52 个未随包分发独立许可证文件（以各包 package.json 的 license 字段与 npm registry 元数据为准）：@esbuild/aix-ppc64@0.28.2, @esbuild/android-arm64@0.28.2, @esbuild/android-arm@0.28.2, @esbuild/android-x64@0.28.2, @esbuild/darwin-arm64@0.28.2, @esbuild/darwin-x64@0.28.2, @esbuild/freebsd-arm64@0.28.2, @esbuild/freebsd-x64@0.28.2, @esbuild/linux-arm64@0.28.2, @esbuild/linux-arm@0.28.2, @esbuild/linux-ia32@0.28.2, @esbuild/linux-loong64@0.28.2, @esbuild/linux-mips64el@0.28.2, @esbuild/linux-ppc64@0.28.2, @esbuild/linux-riscv64@0.28.2, @esbuild/linux-s390x@0.28.2, @esbuild/linux-x64@0.28.2, @esbuild/netbsd-arm64@0.28.2, @esbuild/netbsd-x64@0.28.2, @esbuild/openbsd-arm64@0.28.2, @esbuild/openbsd-x64@0.28.2, @esbuild/openharmony-arm64@0.28.2, @esbuild/sunos-x64@0.28.2, @esbuild/win32-arm64@0.28.2, @esbuild/win32-ia32@0.28.2, @esbuild/win32-x64@0.28.2, @rollup/rollup-android-arm-eabi@4.71.1, @rollup/rollup-android-arm64@4.71.1, @rollup/rollup-android-x64@4.71.1, @rollup/rollup-darwin-arm64@4.71.1, @rollup/rollup-darwin-x64@4.71.1, @rollup/rollup-freebsd-arm64@4.71.1, @rollup/rollup-freebsd-x64@4.71.1, @rollup/rollup-linux-arm-gnueabihf@4.71.1, @rollup/rollup-linux-arm-musleabihf@4.71.1, @rollup/rollup-linux-arm64-gnu@4.71.1, @rollup/rollup-linux-arm64-musl@4.71.1, @rollup/rollup-linux-loong64-gnu@4.71.1, @rollup/rollup-linux-loong64-musl@4.71.1, @rollup/rollup-linux-ppc64-gnu@4.71.1, @rollup/rollup-linux-ppc64-musl@4.71.1, @rollup/rollup-linux-riscv64-gnu@4.71.1, @rollup/rollup-linux-riscv64-musl@4.71.1, @rollup/rollup-linux-s390x-gnu@4.71.1, @rollup/rollup-linux-x64-gnu@4.71.1, @rollup/rollup-linux-x64-musl@4.71.1, @rollup/rollup-openbsd-x64@4.71.1, @rollup/rollup-openharmony-arm64@4.71.1, @rollup/rollup-win32-arm64-msvc@4.71.1, @rollup/rollup-win32-ia32-msvc@4.71.1, fsevents@2.3.3, jsesc@3.1.0。

