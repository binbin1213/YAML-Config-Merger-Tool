import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { mergeConfigs, MergeResult, Conflict } from '../core/merge-engine';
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
