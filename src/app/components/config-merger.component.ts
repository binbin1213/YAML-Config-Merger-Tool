import { StudioYamlEditor } from './studio-yaml-editor.component';
import { healthCheck } from '../core/health-check';
import { lineDiff } from '../core/line-diff';
import { Component } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { rewriteGroupReferences } from '../core/group-references';
import { load, dump } from 'js-yaml';
import { mergeConfigs, MergeResult, Conflict, parse } from '../core/merge-engine';
@Component({
    selector: 'app-config-merger', imports: [FormsModule, StudioYamlEditor], templateUrl: './config-merger.component.html', styleUrls: ['./config-merger.component.css']
})
export class ConfigMergerComponent {
  template = 'mixed-port: 7890\nmode: rule\nproxies: []\nproxy-groups:\n  - name: PROXY\n    type: select\n    include-all: true\n    proxies: [DIRECT]\nrules:\n  - MATCH,PROXY\n';
  subscriptions = [''];
  conflict: Conflict = 'error';
  compatibility = false;
  result: MergeResult | null = null;
  error = '';
  section = 'workspace';
  activeFile = -1;
  search = '';
  revision = 0;
  theme = 'dark';
  protocol = '';
  selected = new Set<string>();
  prefix = '';
  nodeNotice = '';
  undoResult: MergeResult | null = null;
  nodeRows: {name:string;type:string}[] = [];
  builtins = [
    {name:'基础分流',description:'手动选择与国内直连',yaml:this.template},
    {name:'自动测速',description:'原生 url-test 自动选择',yaml:'mixed-port: 7890\nmode: rule\nproxy-groups:\n  - name: AUTO\n    type: url-test\n    include-all: true\n    url: https://www.gstatic.com/generate_204\n    interval: 300\nrules: [MATCH,AUTO]\n'.replace('rules: [MATCH,AUTO]','rules: ["MATCH,AUTO"]')},
    {name:'Smart 智能选择',description:'需要支持 smart 的 Mihomo 内核',yaml:'mixed-port: 7890\nmode: rule\nproxy-groups:\n  - name: SMART\n    type: smart\n    include-all: true\n    url: https://www.gstatic.com/generate_204\n    interval: 300\nrules: ["MATCH,SMART"]\n'}
  ];
  setTheme(value:string):void {this.theme=value;try{localStorage.setItem('studio.theme',value);}catch{}}
  get protocols():string[]{return [...new Set(this.nodeRows.map(n=>n.type))].sort();}
  get filteredNodes(){return this.nodeRows.filter(n=>(!this.protocol||n.type===this.protocol)&&n.name.toLowerCase().includes(this.search.toLowerCase()));}
  toggleNode(name:string,checked:boolean):void{if(checked)this.selected.add(name);else this.selected.delete(name);}
  selectVisible():void{for(const n of this.filteredNodes)this.selected.add(n.name);}
  refreshNodes():void{
    this.selected.clear();this.nodeRows=[];this.protocol='';
    if(this.result?.yaml){const p=parse(this.result.yaml)['proxies'];if(Array.isArray(p))this.nodeRows=p.map(n=>({name:n.name,type:n.type}));}
  }
  batch(action:'delete'|'prefix'):void{
    if(!this.result?.yaml||!this.selected.size)return;
    try{
      const root=parse(this.result.yaml);
      const nodes=root['proxies'] as Record<string,unknown>[];
      const names=new Map<string,string>();
      if(action==='prefix'){
        if(!this.prefix.trim())throw new Error('请输入前缀');
        for(const n of this.selected)names.set(n,this.prefix+n);
        for(const n of nodes)if(names.has(n['name'] as string))n['name']=names.get(n['name'] as string);
        rewriteGroupReferences(root,names);
      }else root['proxies']=nodes.filter(n=>!this.selected.has(n['name'] as string));
      const next=mergeConfigs(dump(root),[],{conflict:'error',compatibility:false});
      if(!next.yaml)throw new Error(next.diagnostics.filter(d=>d.level==='error').map(d=>d.message).join('；'));
      this.undoResult=this.result;this.result=next;this.findings=[];this.healthMessage='';this.refreshNodes();this.nodeNotice='已修改生成结果，原始输入未变更';
    }catch(e){this.nodeNotice=e instanceof Error?e.message:'批量操作失败';}
  }
  undoBatch():void{if(this.undoResult){this.result=this.undoResult;this.undoResult=null;this.findings=[];this.healthMessage='';this.refreshNodes();this.nodeNotice='已撤销上次操作';}}

  confirmLocalSave=false;
  templateName = '';
  savedTemplates: {name:string; yaml:string}[] = [];
  notice = '';
  groups: {name:string; type:string; proxies:string; use:string; includeAll:boolean; original:Record<string,unknown>}[] = [];
  groupError = '';
  groupIndex=0;
  candidateSearch='';
  candidatePage=0;
  snapshots:{name:string;template:string;subscriptions:string[];conflict:Conflict;compatibility:boolean}[]=[];
  snapshotName='';
  snapshotNotice='';
  get candidateFiltered(){return this.candidates.filter(n=>n.toLowerCase().includes(this.candidateSearch.toLowerCase()));}
  get candidateSlice(){return this.candidateFiltered.slice(this.candidatePage*30,this.candidatePage*30+30);}
  get graphNodes(){return this.groups.slice(0,40).map((g,i)=>({name:g.name,index:i,x:10+(i%3)*210,y:10+Math.floor(i/3)*70}));}
  get graphEdges(){const nodes=this.graphNodes;return nodes.flatMap(n=>this.groups[n.index].proxies.split('\n').map(s=>nodes.find(t=>t.name===s.trim())).filter(t=>t!==undefined).map(t=>({x1:n.x+95,y1:n.y+25,x2:t!.x+95,y2:t!.y+25})));}
  saveSnapshot():void{
    if(!this.snapshotName.trim()||this.snapshots.length>=10||this.template.length+this.subscriptions.reduce((n,s)=>n+s.length,0)>5000000){this.snapshotNotice='请输入名称，最多 10 份，每份最多 500 万字符';return;}
    this.snapshots.push({name:this.snapshotName.trim(),template:this.template,subscriptions:[...this.subscriptions],conflict:this.conflict,compatibility:this.compatibility});this.snapshotNotice='已保存会话快照';
  }
  restoreSnapshot(i:number):void{const s=this.snapshots[i];if(!s)return;this.template=s.template;this.subscriptions=[...s.subscriptions];this.conflict=s.conflict;this.compatibility=s.compatibility;this.invalidate();this.section='workspace';}
  private diffCache: {a:string;b:string;rows:ReturnType<typeof lineDiff>}|null=null;
  get lineDiff(){const a=this.template,b=this.result?.yaml||'';if(!b)return [];if(this.diffCache?.a!==a||this.diffCache?.b!==b)this.diffCache={a,b,rows:lineDiff(a,b)};return this.diffCache.rows;}

  regex='';
  regexMessage='';
  regexMatches:string[]=[];
  findings:string[]=[];
  healthMessage='';
  private regexWorker:Worker|null=null;
  get candidates():string[]{return [...new Set(['DIRECT','REJECT',...this.groups.map(g=>g.name),...this.nodeRows.map(n=>n.name)])].filter(Boolean);}
  appendCandidate(name:string):void{const g=this.groups[this.groupIndex];if(g&&name!==g.name)g.proxies=[...new Set([...g.proxies.split('\n').filter(Boolean),name])].join('\n');}
  smartValue(key:string):string{return String(this.groups[this.groupIndex]?.original[key]??'');}
  setSmart(key:string,value:string):void{const g=this.groups[this.groupIndex];if(!g)return;if(!value)delete g.original[key];else g.original[key]=key==='policy-priority'?value:value==='true';}
  runHealth():void{try{this.findings=healthCheck(this.result?.yaml||this.template);this.healthMessage=this.findings.length?'检查完成':'未发现已覆盖的风险项';}catch{this.findings=[];this.healthMessage='配置解析失败';}}
  previewRegex():void{
    if(this.regexWorker)return;
    this.regexMatches=[];this.regexMessage='';
    if(!this.regex||this.regex.length>256){this.regexMessage='请输入 1–256 字符的表达式';return;}
    const names=this.candidates.slice(0,2000).filter(n=>n.length<=512);
    const url=URL.createObjectURL(new Blob(["onmessage=e=>{try{const r=new RegExp(e.data.pattern);postMessage({matches:e.data.names.filter(n=>r.test(n))})}catch{postMessage({error:true})}}"],{type:'text/javascript'}));
    let worker:Worker;
    try{worker=new Worker(url);this.regexWorker=worker;}catch{URL.revokeObjectURL(url);this.regexMessage='浏览器不允许 Worker';return;}
    const finish=()=>{clearTimeout(timer);worker.terminate();this.regexWorker=null;URL.revokeObjectURL(url);};
    const timer=setTimeout(()=>{finish();this.regexMessage='表达式执行超时，已终止';},300);
    worker.onmessage=e=>{finish();this.regexMatches=e.data.matches??[];this.regexMessage=e.data.error?'表达式无效':'匹配 '+this.regexMatches.length+' 项（JavaScript 语法）';};
    worker.onerror=()=>{finish();this.regexMessage='预览执行失败';};
    worker.postMessage({pattern:this.regex,names});
  }

  constructor() {
    try{if(localStorage.getItem('studio.theme')==='light')this.theme='light';}catch{}
    try {
      const data: unknown = JSON.parse(localStorage.getItem('studio.templates.v2') || '[]');
      if (Array.isArray(data)) this.savedTemplates = data.filter(x=>x && typeof x.name==='string' && typeof x.yaml==='string').slice(0,30);
    } catch { this.notice = '本地模板读取失败'; }
  }
  saveTemplate(): void {
    if(!this.confirmLocalSave){this.notice='请先确认本地明文保存风险';return;}
    this.confirmLocalSave=false;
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
    this.section='groups';this.groupError='';this.groups=[];this.groupIndex=0;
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
  removeGroup(i:number):void{this.groups.splice(i,1);this.groupIndex=Math.max(0,Math.min(this.groupIndex,this.groups.length-1));this.candidatePage=0;}
  invalidate(): void { this.diffCache=null;this.findings=[];this.healthMessage=''; this.revision++; this.result = null; this.error = ''; this.undoResult=null; this.nodeNotice=''; this.refreshNodes(); }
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
    try { this.result = mergeConfigs(this.template,this.subscriptions.filter(s=>s.trim()),{conflict:this.conflict,compatibility:this.compatibility}); this.refreshNodes(); }
    catch { this.error = '配置解析或结构检查失败，请检查 YAML 格式、字段类型及大小。'; }
  }
  get visibleNames(): string[] { return (this.result?.names ?? []).filter(n=>n.toLowerCase().includes(this.search.toLowerCase())); }
  download(): void {
    if (!this.result?.yaml) return;
    const url = URL.createObjectURL(new Blob([this.result.yaml],{type:'text/yaml'}));
    const a = document.createElement('a'); a.href=url; a.download='mihomo-config.yaml'; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
}
