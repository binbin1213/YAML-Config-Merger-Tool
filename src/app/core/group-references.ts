// Rewrite exact group references, never arbitrary substrings or credentials.
export function rewriteGroupReferences(root: Record<string,unknown>, names: Map<string,string>): void {
  const rename=(v:unknown):unknown=>typeof v==='string'?(names.get(v)??v):v;
  const groups=root['proxy-groups'];
  if(Array.isArray(groups)) for(const g of groups) if(Array.isArray(g.proxies)) g.proxies=g.proxies.map(rename);
  const rule=(v:unknown):unknown=>{
    if(typeof v!=='string')return v;
    // Find top-level comma boundaries; nested logical rule expressions contain commas.
    let depth=0; const cuts:number[]=[];
    for(let i=0;i<v.length;i++){if(v[i]==='(')depth++;else if(v[i]===')')depth--;else if(v[i]===','&&depth===0)cuts.push(i);}
    if(depth!==0||!cuts.length)return v;
    const end=v.endsWith(',no-resolve')?cuts[cuts.length-1]:v.length;
    const start=cuts.filter(i=>i<end).pop();
    if(start===undefined)return v;
    const target=v.slice(start+1,end).trim();
    return names.has(target)?v.slice(0,start+1)+names.get(target)+v.slice(end):v;
  };
  if(Array.isArray(root['rules']))root['rules']=root['rules'].map(rule);
  const sub=root['sub-rules'];if(sub&&typeof sub==='object'&&!Array.isArray(sub))for(const [k,v] of Object.entries(sub))if(Array.isArray(v))(sub as Record<string,unknown>)[k]=v.map(rule);
  for(const key of ['proxy-providers','rule-providers']){const p=root[key];if(p&&typeof p==='object')for(const v of Object.values(p))if(v&&typeof v==='object'&&Object.hasOwn(v,'proxy'))v.proxy=rename(v.proxy);}
  if(Array.isArray(root['proxies']))for(const p of root['proxies'])if(p&&typeof p==='object'&&Object.hasOwn(p,'dialer-proxy'))p['dialer-proxy']=rename(p['dialer-proxy']);
}
