import { Component, Input, Output, EventEmitter, ViewChild, ElementRef, AfterViewInit, OnChanges } from '@angular/core';
import Prism from 'prismjs';
import 'prismjs/components/prism-yaml';

@Component({
 selector:'studio-yaml-editor',
 template:`<div class="yaml-surface"><div class="gutter" aria-hidden="true" #gutter><pre>{{numbers}}</pre></div><div class="code-area"><pre #paint aria-hidden="true" [innerHTML]="highlighted"></pre><textarea #input [attr.aria-label]="label" [readOnly]="readonly" [value]="value" (input)="edit($event)" (scroll)="sync()" spellcheck="false" wrap="off"></textarea></div></div>`,
 styles:[`:host{display:block;flex:1;min-width:0}.yaml-surface{display:flex;height:55vh;min-height:260px;background:var(--field);overflow:hidden}.gutter{flex:0 0 42px;overflow:hidden;border-right:1px solid var(--line);color:var(--muted);text-align:right}.code-area{position:relative;flex:1;min-width:0;overflow:hidden}.yaml-surface pre,.yaml-surface textarea{box-sizing:border-box;font:12px/21px ui-monospace,SFMono-Regular,Consolas,monospace;letter-spacing:0;tab-size:2;white-space:pre;margin:0;padding:12px;border:0;border-radius:0;min-height:0;max-height:none;background:transparent}.gutter pre{padding:12px 8px}.code-area pre,.code-area textarea{position:absolute;inset:0;width:100%;height:100%;overflow:auto}.code-area pre{pointer-events:none;color:var(--text);scrollbar-width:none}.code-area textarea{color:transparent;caret-color:var(--text);resize:none;-webkit-text-fill-color:transparent}.code-area textarea::selection{background:#7770df55}.code-area textarea:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}.code-area pre ::ng-deep .token.key,.code-area pre ::ng-deep .token.atrule{color:var(--yaml-key,#9cbaff)}.code-area pre ::ng-deep .token.string,.code-area pre ::ng-deep .token.scalar{color:var(--yaml-string,#a8d6a0)}.code-area pre ::ng-deep .token.number,.code-area pre ::ng-deep .token.boolean,.code-area pre ::ng-deep .token.null{color:var(--yaml-number,#e8b786)}.code-area pre ::ng-deep .token.comment{color:var(--muted);font-style:normal}.code-area pre ::ng-deep .token.punctuation{color:var(--muted)}:host-context(.light){--yaml-key:#3858a0;--yaml-string:#246c43;--yaml-number:#994d16}@media(forced-colors:active){.code-area textarea{color:CanvasText;-webkit-text-fill-color:CanvasText;background:Canvas}.code-area pre{visibility:hidden}}`]
})
export class StudioYamlEditor implements OnChanges,AfterViewInit {
 @Input() value=''; @Input() label='YAML'; @Input() readonly=false;
 @Output() valueChange=new EventEmitter<string>();
 @ViewChild('input') input?:ElementRef<HTMLTextAreaElement>;
 @ViewChild('paint') paint?:ElementRef<HTMLElement>;
 @ViewChild('gutter') gutter?:ElementRef<HTMLElement>;
 highlighted=''; numbers='';
 ngOnChanges(){this.render();}
 ngAfterViewInit(){this.sync();}
 edit(event:Event){this.value=(event.target as HTMLTextAreaElement).value;this.render();this.valueChange.emit(this.value);this.sync();}
 render(){const s=this.value;const bounded=s.length<=200000 && s.split('\n').length<=10000;this.highlighted=(bounded?Prism.highlight(s,Prism.languages['yaml'],'yaml'):s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'))+'\n';this.numbers=Array.from({length:Math.min(10000,s.split('\n').length)},(_,i)=>String(i+1)).join('\n');}
 sync(){const a=this.input?.nativeElement,b=this.paint?.nativeElement,g=this.gutter?.nativeElement;if(a&&b&&g){b.scrollTop=a.scrollTop;b.scrollLeft=a.scrollLeft;g.scrollTop=a.scrollTop;}}
}
