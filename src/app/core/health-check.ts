import {parse} from './merge-engine';
export function healthCheck(yaml:string):string[]{
 const r=parse(yaml), out:string[]=[], ports=new Set<number>();
 for(const k of ['port','socks-port','mixed-port','redir-port','tproxy-port']){
 const v=r[k];if(v===undefined||v===0)continue;
 if(typeof v!=='number'||!Number.isInteger(v)||v<1||v>65535){out.push(k+' 端口无效');continue;}
 if(ports.has(v))out.push(k+' 端口重复');ports.add(v);}
 if(r['allow-lan']===true)out.push('允许局域网访问，请检查认证及防火墙');
 if(typeof r['external-controller']==='string'&&/^(0\.0\.0\.0|\[::\]|:)/.test(r['external-controller'])&&!r['secret'])out.push('控制接口可能对外开放且没有 secret');
 const dns=r['dns'] as Record<string,unknown>|undefined;
 if(dns?.['enable']===true){
 if(!Array.isArray(dns['nameserver'])||!dns['nameserver'].length)out.push('DNS 未显式配置 nameserver');
 if(dns['enhanced-mode']==='fake-ip'&&typeof dns['fake-ip-range']==='string'&&!/^198\.(18|19)\./.test(dns['fake-ip-range']))out.push('Fake-IP 不在常用地址范围，请确认无冲突');
 if(r['ipv6']===false&&dns['ipv6']===true)out.push('全局 IPv6 与 DNS IPv6 设置不同');}
 const tun=r['tun'] as Record<string,unknown>|undefined;
 if(tun?.['enable']===true&&tun['auto-route']!==true)out.push('TUN 未启用自动路由，请确认手动路由');
 const names=new Set(['DIRECT','REJECT','REJECT-DROP','PASS','COMPATIBLE','GLOBAL']);
 for(const k of ['proxies','proxy-groups']){const a=r[k];if(Array.isArray(a))for(const p of a)if(typeof p?.name==='string')names.add(p.name);}
 const rules=r['rules'];if(Array.isArray(rules)){for(const rule of rules){if(typeof rule!=='string')continue;const p=rule.split(',');if(!['MATCH','DOMAIN','DOMAIN-SUFFIX','DOMAIN-KEYWORD','IP-CIDR','IP-CIDR6','GEOIP','GEOSITE','RULE-SET'].includes(p[0]))continue;const target=p[p.length-(p[p.length-1]==='no-resolve'?2:1)]?.trim();if(target&&!names.has(target))out.push('规则引用未知目标：'+target);}
 if(!rules.some(x=>typeof x==='string'&&x.startsWith('MATCH,')))out.push('未发现 MATCH 兜底规则');}
 return out;
}