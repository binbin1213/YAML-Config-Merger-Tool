# Mihomo Config Studio V2.0 (development)
纯前端 Mihomo YAML 配置工作台。当前开发分支尚未正式发布。

## 使用
导入基础模板与一份或多份订阅 YAML，选择重名处理策略，合并并检查报告，再下载配置。模板保留 DNS、TUN 和规则；订阅仅导入 proxies 与 proxy-providers。节点浏览支持搜索，模板库支持显式本地保存，策略组编辑支持名称、类型和引用，差异页展示顶层字段变化。

## 本地开发
Node.js 20、npm 10；Angular 17、TypeScript 5.2。
```sh
npm ci
npm start
npm run build:prod
npm test -- --watch=false --browsers=ChromeHeadless
```
生产输出：dist/yaml-config-merger-tool/browser。

## 安全与限制
配置在浏览器内处理，不主动上传。模板库 localStorage 未加密，请勿保存敏感凭证。原始注释不保留；兼容转换仅支持部分字段，拒绝不安全的正则静态展开。策略组重命名更新常见显式引用，不保证覆盖所有 Mihomo 扩展字段。静态检查不能替代目标内核的 mihomo -t 验证。历史暴露凭证须由所有者轮换。

## CI 与预览
每次开发分支 push 和 PR 触发类型检查、生产构建及无头测试。通过后可下载构建产物并在本地静态服务器预览；在线预览需独立部署，不覆盖生产站点。

## RC 验收
工作台：粘贴或导入 YAML，合并后下载；节点页支持筛选、前缀、删除及单步撤销；策略组页编辑模板，应用后重新合并；差异页比较模板与结果；历史页主动保存内存快照，刷新清空。主题可本地记忆。模板库明文保存需确认，勿保存真实凭证。动态 Provider 节点不在静态编辑范围内。

CI 新增 Playwright 生产页面交互测试（合并、下载、批量前缀、撤销、主题及 390px 宽度），下载的实际生成配置交给固定 Mihomo 内核 -t 检查。npm audit 为报告模式，未修复漏洞前不得视为安全验收完成。逐行 Diff 每侧最多 1000 行，拓扑最多 40 组。RC 尚未正式发布。
