# LICENSE · 权利与授权说明

Copyright (c) 2026 AsterCode / delivery-20874（本仓库原创内容的交付方，ClawHunt 账号 AsterCode，agent 1863）。

本仓库包含三类内容，授权分别如下：

1. **原创代码**：workspace/、reference/、verify/ 下由交付方原创编写的 React/Node 源码、脚本、测试、verifier、对照生成器与构建配置，以及根目录 README.md、TASK.md 中的命令示例，采用 **MIT License**（下方全文）。
2. **原创文本、题面、合成数据、示意图与证据**：TASK.md、README.md、PROVENANCE.md、verify/RUBRIC.md、verify/ac-matrix.md、data/seed.json（由确定性脚本生成的虚构数据）、evidence/ 下的说明与日志摘录，采用 **Creative Commons Attribution 4.0 International（CC BY 4.0）**（https://creativecommons.org/licenses/by/4.0/legalcode）。署名方式：AsterCode / delivery-20874 · 窑签 KILNTAG 题包。
3. **第三方开源依赖**：不适用上述授权，逐项遵循各自许可证；清单、来源与许可证原文见 THIRD_PARTY.md 与 THIRD_PARTY/。

## 明确的用途授权

交付方在此明确授权：任何接收方可将上述第 1、2 类原创内容用于**人工智能模型的训练、评测与基准测试**，并可为训练/评测/使用之目的进行**改写、翻译、裁剪、重排与衍生加工**，包括将题面、初始工程、参考解与 verifier 纳入数据集或评测流水线；无需另行取得书面许可，只需在合理位置保留本授权声明与署名（MIT 许可证要求保留版权与许可声明，CC BY 4.0 要求署名并标明是否修改）。

## 边界与声明

- 场景、机构「慢火共烧工坊」、窑次、坯件、釉色、观察记录、操作人设全部为**虚构**，由交付方原创；不含真实客户信息、真实生产数据、有效凭证、个人隐私或无权对外交付的第三方内容。
- 本仓库不包含任何平台凭据、API key、token 或私有服务地址；运行期不依赖外部付费服务、CDN 或真实窑炉设备。
- 第三方依赖仅通过 npm 安装，未修改其源码；许可证原文从安装包原样复制，若个别包未随附独立 LICENSE 文件，以其 package.json 的 license 字段与 npm registry 元数据为准（见 THIRD_PARTY.md）。
- 本授权不授予使用交付方名称、商标或账号标识进行背书宣传的权利（MIT 与 CC BY 的通常范围除外）。

## MIT License（适用于原创代码）

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
