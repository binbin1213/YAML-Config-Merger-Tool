import { mergeConfigs } from './merge-engine';
describe('mergeConfigs',()=>{
 const template='proxy-groups:\n  - name: P\n    type: select\n    include-all: true\nrules: [MATCH]';
 const sub='proxies:\n  - name: HK\n    type: ss';
 const options={conflict:'error' as const,compatibility:false};
 it('merges static nodes',()=>expect(mergeConfigs(template,[sub],options).stats.nodes).toBe(1));
 it('blocks duplicate names',()=>expect(mergeConfigs(template,[sub,sub],options).yaml).toBe(''));
 it('rejects invalid roots',()=>expect(()=>mergeConfigs('null',[],options)).toThrow());
 it('preserves multiple providers',()=>expect(mergeConfigs(template,['proxy-providers: {a: {type: http}}','proxy-providers: {b: {type: http}}'],options).stats.providers).toBe(2));
 it('blocks missing references',()=>expect(mergeConfigs('proxy-groups: [{name: P, type: select, proxies: [missing]}]',[],options).yaml).toBe(''));
 it('blocks cycles',()=>expect(mergeConfigs('proxy-groups: [{name: P, type: select, proxies: [P]}]',[],options).yaml).toBe(''));
});