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
