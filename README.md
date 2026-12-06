# Mihomo Config Studio V2.0

[![Studio CI](https://github.com/binbin1213/YAML-Config-Merger-Tool/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/binbin1213/YAML-Config-Merger-Tool/actions/workflows/ci.yml)

**在浏览器本地合并、检查和整理 Mihomo YAML 配置。** 以基础模板为准，导入一份或多份订阅中的代理节点和 Proxy Providers，生成可下载的完整配置。

> 本仓库的 V2 工作台已合并到 `main`。网页界面不需要后端服务，也不会由应用主动将粘贴或导入的配置上传到服务器。下载后的配置仍需在你的目标 Mihomo 版本和运行环境中检查。

## 功能

| 模块 | 当前能力 |
| --- | --- |
| 配置工作台 | 文件资源管理器、模板与订阅切换、左右并排的 YAML 输入/生成结果、下载 YAML |
| YAML 编辑 | 本地打包的 **Prism.js** 语法高亮与行号；右侧生成结果只读；支持深浅主题。**不是 Monaco Editor**，不提供完整的语言服务器能力 |
| 多订阅合并 | 合并静态 `proxies` 与 `proxy-providers`；可选择拒绝重名、保留先导入项或由后导入项覆盖 |
| 节点浏览 | 按名称/协议筛选、选中节点、批量加前缀、删除、单步撤销；仅修改当前生成结果 |
| 配置校验 | 结构与引用检查、部分常见安全/兼容性提示；错误会阻止输出有效配置 |
| 策略组编辑 | 修改模板中的组、引用与部分 Smart 参数；查看组关系拓扑和候选节点；正则匹配预览 |
| 模板管理 | 内置示例模板、本地模板载入/删除；明确确认后才能存入浏览器本地存储 |
| 配置差异 | 逐行差异与顶层字段对照 |
| 配置历史 | 当前会话的手动快照与恢复；**刷新页面后消失** |

兼容转换是**可选**的，针对部分非通用策略组功能；不能保证所有 Mihomo 分支或扩展字段都可转换。默认建议保持目标内核支持的原生语法。

## 快速开始

1. 打开**配置工作台**，选中左侧 `config.yaml`，粘贴基础配置，或使用“导入文件”。
2. 点击“订阅 1”，粘贴一份 YAML 订阅；也可以通过“添加订阅”导入多份。
3. 选择重名策略。对不确定的输入，建议先保留默认的“拒绝冲突”。
4. 点击“合并配置”，查看右侧只读的 `merged.yaml` 与下方校验报告。
5. 确认没有阻断错误后，下载 `mihomo-config.yaml`，在实际运行 Mihomo 的设备上再次验证。

最小的基础模板示例：

```yaml
mixed-port: 7890
mode: rule
proxies: []
proxy-groups:
  - name: PROXY
    type: select
    include-all: true
    proxies:
      - DIRECT
rules:
  - MATCH,PROXY
```

订阅输入示例（**仅为演示，地址和凭证不能实际连接**）：

```yaml
proxies:
  - name: example-node
    type: ss
    server: 192.0.2.1
    port: 443
    cipher: aes-128-gcm
    password: example-only
```

合并时主要使用订阅中的 `proxies` 和 `proxy-providers`。基础模板中的 DNS、TUN、策略组、规则等配置将作为主体保留；**不要指望订阅中的规则自动覆盖模板规则**。合并后 YAML 会重新序列化，原始注释及排版不会原样保留。

## 本地开发

推荐 **Node.js 22** 与 npm（CI 使用 Node.js 22、Ubuntu 24.04）。项目依赖 Angular 21、TypeScript 5.9、js-yaml 4 与 Prism.js。

```bash
git clone https://github.com/binbin1213/YAML-Config-Merger-Tool.git
cd YAML-Config-Merger-Tool
npm ci
npm start
```

运行 `npm start` 后打开 Angular 开发服务器输出的地址，通常为 `http://localhost:4200`。

生产构建与类型检查：

```bash
npx tsc --noEmit -p tsconfig.app.json
npm run build:prod
```

静态构建目录：`dist/yaml-config-merger-tool/browser`。可用静态文件服务器预览：

```bash
python3 -m http.server 8080 --directory dist/yaml-config-merger-tool/browser
```

单元测试（需要已安装的 Chrome/Chromium）：

```bash
npm test -- --watch=false --browsers=ChromeHeadless
```

### 主要代码位置

- `src/app/components/config-merger.component.ts` / `.html` / `.css`：工作台及功能页面。
- `src/app/components/studio-yaml-editor.component.ts`：YAML 输入与只读高亮组件。
- `src/app/core/merge-engine.ts`：解析、合并、诊断及大小限制。
- `src/app/core/group-references.ts`：部分显式节点/组引用的重写。
- `src/app/core/health-check.ts`：附加静态健康检查。
- `tests/e2e.mjs`：生产构建的 Playwright 浏览器交互测试。
- `.github/workflows/ci.yml`：CI 与安全发布门禁。

## 验证和发布门禁

`Studio CI` 在 `main` 和开发分支的推送以及手动触发时运行，包含：

- `npm ci`、TypeScript 类型检查、Angular 生产构建及 ChromeHeadless 单元测试。
- 生产页面启动检查、Playwright 真实浏览器操作（合并、下载、节点修改/撤销、主题切换、移动宽度、编辑器高亮、页面顶部对齐）。
- 用固定版本 Mihomo（CI 当前使用 **v1.19.34**）对测试样例和浏览器生成的 YAML 执行 `mihomo -t`。
- `npm audit` 全量及仅生产依赖报告。**门禁要求：生产依赖漏洞数为 0，全部依赖的高危/严重漏洞数为 0**；中危开发依赖问题仍可能存在，须结合最新报告评估。
- 保存审计报告及构建产物；使用 npm、Angular、Playwright 与 Mihomo 下载缓存。

[查看 GitHub Actions](https://github.com/binbin1213/YAML-Config-Merger-Tool/actions)

这些检查验证的是 CI 样例及指定内核，**不代表你的真实节点、远程 Provider、网络环境或其他内核版本都能正常运行**。

## 安全与隐私

- 配置处理发生在当前浏览器内；网站本身无需上传订阅到应用后端。浏览器扩展、设备环境或第三方托管平台不在此保证范围内。
- **不要把带有订阅 Token、节点密码或控制器密钥的 YAML 上传到公开 Issue、PR、截图或日志。**
- 本地模板库使用浏览器 `localStorage`，**明文且未加密**，只有明确确认风险后才会保存。建议仅保存不含真实凭证的模板；清除站点数据会影响这些模板。
- 会话快照仅放在页面内存中，刷新后清空；导出的 YAML 文件由用户自行保管。
- 单份输入最多约 **200 万字符**（文件上传上限 **2 MB**），合计最多约 **500 万字符**、最多 **30 份订阅**；复杂 YAML 解析还有结构限制。超过限制时不能保证处理。
- 正则预览在浏览器 Worker 中限制执行时间及候选数量，语义与 Mihomo 内核未必完全一致。
- 重命名处理常见显式引用，但不能保证覆盖每一种扩展字段；Provider 动态生成的节点不支持静态节点批量编辑。
- 逐行差异最多比较 **每侧 1000 行**；策略组关系图最多显示 **40 组**。
- 静态校验和浏览器内的合并**不能替代**部署前的内核检查、配置备份及实际连接测试。

## 部署

项目是纯前端 Angular 应用，可部署到支持静态站点的托管平台。`vercel.json` 指定 `npm ci`、`npm run build:prod` 和 `dist/yaml-config-merger-tool/browser` 输出目录。部署环境及正式域名状态应以托管平台的实际记录为准；仓库 CI 通过不等于线上站点已验证。

## 历史与恢复

V2 通过 [PR #1](https://github.com/binbin1213/YAML-Config-Merger-Tool/pull/1) 合并至 `main`。在合并前，原始 `main` 已保留在独立分支：

- [`backup/main-before-v2-20261206`](https://github.com/binbin1213/YAML-Config-Merger-Tool/tree/backup/main-before-v2-20261206)
- 原始提交：`5663fa4272605f3467787e9edb8c31fddb9a1a87`

备份分支用于追溯或恢复旧版，不应直接在该备份分支上进行日常开发。历史版本可能曾包含敏感链接；如相关凭证仍有效，应在来源服务中轮换，Git 备份本身不会撤销泄露的凭证。
