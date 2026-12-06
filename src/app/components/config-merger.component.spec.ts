import { TestBed } from '@angular/core/testing';
import { ConfigMergerComponent } from './config-merger.component';
describe('Studio workspace',()=>{
  beforeEach(async()=>{await TestBed.configureTestingModule({imports:[ConfigMergerComponent]}).compileComponents();});
  it('supports batch prefix and undo',()=>{
    const c=TestBed.createComponent(ConfigMergerComponent).componentInstance;
    c.subscriptions=['proxies: [{name: HK, type: ss}]'];c.merge();
    c.selected.add('HK');c.prefix='A-';c.batch('prefix');
    expect(c.result?.names).toEqual(['A-HK']);c.undoBatch();expect(c.result?.names).toEqual(['HK']);
  });
  it('restores a session snapshot',()=>{const c=TestBed.createComponent(ConfigMergerComponent).componentInstance;c.snapshotName='first';c.saveSnapshot();const old=c.template;c.template='changed';c.restoreSnapshot(0);expect(c.template).toBe(old);});
  it('renders workspace and merges a subscription',()=>{
    const fixture=TestBed.createComponent(ConfigMergerComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('配置工作台');
    const c=fixture.componentInstance;
    c.subscriptions=['proxies: [{name: HK, type: ss}]'];
    c.merge();fixture.detectChanges();
    expect(c.result?.stats.nodes).toBe(1);
    expect(c.result?.yaml).toContain('HK');
    c.invalidate();fixture.detectChanges();
    expect(c.result).toBeNull();
  });
});