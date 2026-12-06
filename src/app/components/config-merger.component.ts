import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { rewriteGroupReferences } from '../core/group-references';
import { load, dump } from 'js-yaml';
import { mergeConfigs, MergeResult, Conflict, parse } from '../core/merge-engine';
@Component({selector:'app-config-merger',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./config-merger.component.html',styleUrls:['./config-merger.component.css']})
export class ConfigMergerComponent {
  template = 'mixed-port: 7890\nmode: rule\nproxies: []\nproxy-groups:\n  - name: PROXY\n    type: select\n    include-all: true\n    proxies: [DIRECT]\nrules:\n  - MATCH,PROXY\n';
  subscriptions = [''];
  conflict: Conflict = 'error';
  compatibility = false;
  result: MergeResult | null = null;
  error = '';
  section = 'workspace';
  search = '';
  revision = 0;
  templateName = '';
  savedTemplates: {name:string; yaml:string}[] = [];
  notice = '';
  groups: {name:string; type:string; proxies:string; use:string; includeAll:boolean; original:Record<string,unknown>}[] = [];
  groupError = '';
  constructor() {
    try {
      const data: unknown = JSON.parse(localStorage.getItem('studio.templates.v2') || '[]');
      if (Array.isArray(data)) this.savedTemplates = data.filter(x=>x && typeof x.name==='string' && typeof x.yaml==='string').slice(0,30);
    } catch { this.notice = '本地模板读取失败'; }
  }
  saveTemplate(): void {
    const name=this.templateName.trim();
    if (!name || this.template.length>2000000) { this.notice='请输入模板名称，且模板不能超过 200 万字符'; return; }
    const next=[...this.savedTemplates.filter(t=>t.name!==name),{name,yaml:this.template}];
    if(next.length>30){this.notice='最多保存 30 个模板';return;}
    this.persist(next);
  }
  private persist(next: {name:string;yaml:string}[]): void {
    try { localStorage.setItem('studio.templates.v2',JSON.stringify(next)); this.savedTemplates=next; this.notice='本地模板已更新'; }
    catch { this.notice='本地存储失败，可能空间不足'; }
  }
  deleteTemplate(name:string):void { this.persist(this.savedTemplates.filter(t=>t.name!==name)); }
  useTemplate(yaml:string):void { this.template=yaml;this.invalidate();this.section='workspace'; }
  openGroups():void {
    this.section='groups';this.groupError='';this.groups=[];
    try {
      const root=parse(this.template);
      if(!root || typeof root!=='object' || Array.isArray(root)) throw new Error();
      const items=root['proxy-groups'] ?? [];
      if(!Array.isArray(items)) throw new Error();
      this.groups=items.map(g=>{
        if(!g || typeof g.name!=='string' || typeof g.type!=='string') throw new Error();
        return {name:g.name,type:g.type,proxies:(g.proxies??[]).join('\n'),use:(g.use??[]).join('\n'),includeAll:g['include-all']===true,original:g};
      });
    } catch { this.groupError='模板策略组格式无效，请先修复 YAML'; }
  }
  addGroup():void { this.groups.push({name:'',type:'select',proxies:'DIRECT',use:'',includeAll:false,original:{}}); }
  applyGroups():void {
    try {
      const root=parse(this.template);
      if(!root || typeof root!=='object' || Array.isArray(root)) throw new Error();
      const names=new Set<string>();
      root['proxy-groups']=this.groups.map(g=>{
        const name=g.name.trim(); if(!name || names.has(name) || !g.type.trim()) throw new Error();
        names.add(name);
        const out:Record<string,unknown>={...g.original,name,type:g.type.trim()};
        for(const [key,value] of [['proxies',g.proxies],['use',g.use]]) {
          const values=value.split('\n').map(s=>s.trim()).filter(Boolean);
          if(values.length) out[key]=[...new Set(values)]; else delete out[key];
        }
        if(g.includeAll) out['include-all']=true; else delete out['include-all'];
        return out;
      });
      const renames = new Map<string,string>();
      for(const g of this.groups) if(typeof g.original['name']==='string' && g.original['name']!==g.name.trim()) renames.set(g.original['name'],g.name.trim());
      rewriteGroupReferences(root,renames);
      this.template=dump(root,{lineWidth:-1});this.invalidate();this.section='workspace';
    } catch {this.groupError='无法应用：请检查名称、类型和重复组名';}
  }
  get diffRows(): {key:string;kind:string;before:string;after:string}[] {
    if(!this.result?.yaml)return [];
    try {
      const a=parse(this.template), b=load(this.result.yaml) as Record<string,unknown>;
      return [...new Set([...Object.keys(a),...Object.keys(b)])].map(key=>{
        const before=Object.hasOwn(a,key)?dump(a[key],{lineWidth:-1}):'';
        const after=Object.hasOwn(b,key)?dump(b[key],{lineWidth:-1}):'';
        return {key,kind:before===after?'未变更':!before?'新增':!after?'删除':'修改',before,after};
      }).filter(r=>r.kind!=='未变更');
    }catch{return [];}
  }
  invalidate(): void { this.revision++; this.result = null; this.error = ''; }
  add(): void { this.subscriptions.push(''); this.invalidate(); }
  remove(i: number): void { this.subscriptions.splice(i,1); this.invalidate(); }
  trackIndex(i: number): number { return i; }
  async upload(event: Event, index: number): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0]; if (!file) return;
    input.value = '';
    this.invalidate(); const revision = this.revision;
    try {
      if (file.size > 2000000) throw new Error('文件超过 2 MB');
      const text = await file.text();
      if (revision !== this.revision) return;
      if (index < 0) this.template = text; else this.subscriptions[index] = text;
    } catch { if (revision === this.revision) this.error = '无法读取配置文件或文件过大'; }
  }
  merge(): void {
    this.invalidate();
    try { this.result = mergeConfigs(this.template,this.subscriptions.filter(s=>s.trim()),{conflict:this.conflict,compatibility:this.compatibility}); }
    catch { this.error = '配置解析或结构检查失败，请检查 YAML 格式、字段类型及大小。'; }
  }
  get visibleNames(): string[] { return (this.result?.names ?? []).filter(n=>n.toLowerCase().includes(this.search.toLowerCase())); }
  download(): void {
    if (!this.result?.yaml) return;
    const url = URL.createObjectURL(new Blob([this.result.yaml],{type:'text/yaml'}));
    const a = document.createElement('a'); a.href=url; a.download='mihomo-config.yaml'; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
}
