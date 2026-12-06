import { load, dump, DEFAULT_SCHEMA } from 'js-yaml';
type Mapping = Record<string, unknown>;
export type Conflict = 'error' | 'template' | 'subscription';
export interface MergeOptions { conflict: Conflict; compatibility: boolean }
export interface Diagnostic { level: 'error' | 'warning'; message: string }
export interface MergeResult { yaml: string; diagnostics: Diagnostic[]; stats: { nodes: number; providers: number; groups: number; rules: number }; names: string[] }
function mapping(v: unknown, label: string): Mapping {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error(label + ' 必须是映射对象');
  return v as Mapping;
}
function list(v: unknown, label: string): unknown[] {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new Error(label + ' 必须是数组');
  return v;
}
function strings(v: unknown, label: string): string[] {
  return list(v, label).map(x => { if (typeof x !== 'string') throw new Error(label + ' 必须包含字符串'); return x; });
}
function named(v: unknown, label: string): Mapping[] {
  return list(v, label).map(x => {
    const m = mapping(x, label);
    if (typeof m['name'] !== 'string' || !m['name'].trim() || typeof m['type'] !== 'string') throw new Error(label + ' 缺少 name 或 type');
    return m;
  });
}
export function parse(text: string): Mapping {
  if (text.length > 2000000) throw new Error('单份配置超过 200 万字符');
  const root = mapping(load(text, { schema: DEFAULT_SCHEMA }), 'YAML');
  // Reject cyclic aliases and bound expanded size before serialization.
  let count = 0;
  const active = new Set<object>();
  function visit(v: unknown, depth: number): void {
    if (++count > 200000 || depth > 80) throw new Error('YAML 结构过于复杂');
    if (!v || typeof v !== 'object') return;
    if (active.has(v)) throw new Error('不支持循环 YAML 引用');
    active.add(v);
    for (const child of Object.values(v)) visit(child, depth + 1);
    active.delete(v);
  }
  visit(root, 0);
  return root;
}
export function mergeConfigs(template: string, subscriptions: string[], options: MergeOptions): MergeResult {
  if (subscriptions.length > 30 || template.length + subscriptions.reduce((n,s)=>n+s.length,0)>5000000) throw new Error('输入总量超限');
  const config = parse(template);
  const diagnostics: Diagnostic[] = [];
  const report = (level: Diagnostic['level'], message: string) => diagnostics.push({level, message});
  const nodes = new Map<string, Mapping>();
  const providers = new Map<string, Mapping>();
  function insert(target: Map<string, Mapping>, name: string, value: Mapping, kind: string): void {
    if (target.has(name)) {
      report(options.conflict === 'error' ? 'error' : 'warning', kind + ' 重名：' + name);
      if (options.conflict !== 'subscription') return;
    }
    target.set(name, value);
  }
  for (const source of [config, ...subscriptions.map(parse)]) {
    for (const p of named(source['proxies'], 'proxies')) insert(nodes, p['name'] as string, p, '节点');
    if (source['proxy-providers'] !== undefined) {
      for (const [name, value] of Object.entries(mapping(source['proxy-providers'], 'proxy-providers'))) insert(providers, name, mapping(value, name), 'Provider');
    }
  }
  const groups = named(config['proxy-groups'], 'proxy-groups').map(g => ({...g}));
  const builtins = new Set(['DIRECT','REJECT','REJECT-DROP','PASS','COMPATIBLE','GLOBAL']);
  const groupNames = new Set<string>();
  for (const g of groups) {
    const n = g['name'] as string;
    if (groupNames.has(n) || nodes.has(n) || builtins.has(n)) report('error', '策略组名称冲突：' + n);
    groupNames.add(n);
  }
  for (const n of nodes.keys()) if (builtins.has(n)) report('error', '节点使用保留名称：' + n);
  const edges = new Map<string,string[]>();
  for (const g of groups) {
    const n = g['name'] as string;
    let refs = strings(g['proxies'], n + '.proxies');
    let uses = strings(g['use'], n + '.use');
    if (options.compatibility) {
      if (g['include-all'] || g['include-all-providers']) uses = [...new Set([...uses,...providers.keys()])];
      if (g['include-all'] || g['include-all-proxies']) {
        // Do not execute arbitrary user regex on the browser main thread.
        if (g['filter'] || g['exclude-filter'] || g['exclude-type']) report('error', n + '：筛选条件无法安全静态展开，请使用原生模式');
        else refs = [...new Set([...refs,...nodes.keys()])];
      }
      if ((g['filter'] || g['exclude-filter'] || g['exclude-type']) && uses.length) report('error', n + '：动态 Provider 筛选无法静态转换');
      if (g['type'] === 'smart') {
        g['type'] = 'url-test'; g['url'] ??= 'https://www.gstatic.com/generate_204'; g['interval'] ??= 300;
        for (const key of ['policy-priority','uselightgbm','collectdata']) delete g[key];
      }
      for (const key of ['include-all','include-all-proxies','include-all-providers']) delete g[key];
      if (refs.length) g['proxies'] = refs;
      if (uses.length) g['use'] = uses;
    }
    for (const ref of refs) if (!nodes.has(ref) && !groupNames.has(ref) && !builtins.has(ref)) report('error', n + ' 引用不存在的节点或组：' + ref);
    for (const use of uses) if (!providers.has(use)) report('error', n + ' 引用不存在的 Provider：' + use);
    if (!refs.length && !uses.length && !g['include-all'] && !g['include-all-proxies'] && !g['include-all-providers']) report('warning', n + ' 没有可选节点');
    edges.set(n, refs.filter(r => groupNames.has(r)));
  }
  const visiting = new Set<string>(), visited = new Set<string>();
  function dfs(n: string): void {
    if (visiting.has(n)) { report('error', '策略组循环引用：' + n); return; }
    if (visited.has(n)) return;
    visiting.add(n); for (const r of edges.get(n) ?? []) dfs(r);
    visiting.delete(n); visited.add(n);
  }
  for (const n of groupNames) dfs(n);
  const rules = strings(config['rules'], 'rules');
  config['proxies'] = [...nodes.values()];
  config['proxy-groups'] = groups;
  if (providers.size || config['proxy-providers'] !== undefined) config['proxy-providers'] = Object.fromEntries(providers);
  if (!nodes.size && !providers.size) report('warning','没有导入代理节点或 Provider');
  report('warning','静态检查不等同于 Mihomo 内核校验；原始 YAML 注释不会保留');
  return { yaml: diagnostics.some(d => d.level === 'error') ? '' : dump(config,{lineWidth:-1,noRefs:true}), diagnostics, stats:{nodes:nodes.size,providers:providers.size,groups:groups.length,rules:rules.length}, names:[...nodes.keys()] };
}
