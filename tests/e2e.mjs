import { chromium } from 'playwright';
const browser=await chromium.launch({headless:true});
try {
 const page=await browser.newPage({viewport:{width:1280,height:800},acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8080/');
 await page.getByRole('button',{name:'订阅 1',exact:true}).click();
 await page.getByRole('textbox',{name:'订阅 1'}).fill('proxies:\n  - name: TEST-SS\n    type: ss\n    server: 192.0.2.1\n    port: 443\n    cipher: aes-128-gcm\n    password: fixture-only\n');
 await page.getByRole('button',{name:'合并配置',exact:true}).click();
 await page.getByRole('textbox',{name:'生成结果'}).waitFor();
 if(!(await page.getByRole('textbox',{name:'生成结果'}).inputValue()).includes('TEST-SS'))throw Error('output missing');
 await page.locator('studio-yaml-editor .token.key').first().waitFor();
 if(!(await page.getByRole('textbox',{name:'生成结果'}).getAttribute('readonly')!==null))throw Error('output not readonly');
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'下载 YAML ↓'}).click();await (await download).saveAs('/tmp/studio-generated.yaml');
 await page.getByRole('button',{name:'◉ 节点浏览'}).click();
 await page.getByRole('textbox',{name:'搜索节点'}).fill('TEST-SS');
 await page.getByRole('button',{name:'选择筛选结果'}).click();
 await page.getByRole('textbox',{name:'名称前缀'}).fill('RC-');
 await page.getByRole('button',{name:'批量添加前缀'}).click();
 await page.getByRole('textbox',{name:'搜索节点'}).fill('RC-TEST-SS');
 await page.locator('.node').filter({hasText:'RC-TEST-SS'}).waitFor();
 await page.getByRole('button',{name:'撤销',exact:true}).click();
 await page.getByRole('textbox',{name:'搜索节点'}).fill('TEST-SS');
 await page.locator('.node').filter({has:page.getByText('TEST-SS',{exact:true})}).waitFor();
 if(await page.locator('.node').filter({hasText:'RC-TEST-SS'}).count())throw Error('undo failed');
 await page.getByRole('button',{name:'☀ 浅色'}).click();
 await page.locator('.studio.light').waitFor();
 for(const name of ['✓ 配置校验','▤ 模板管理','◇ 策略组编辑','⇄ 配置差异','◷ 配置历史','▦ 配置工作台']){
 await page.getByRole('button',{name,exact:true}).click();
 const top=await page.locator('main header').boundingBox();
 if(!top||Math.abs(top.y)>2)throw Error('header not top aligned: '+name);
 }
 await page.setViewportSize({width:390,height:844});
 if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2))throw Error('mobile horizontal overflow');
 if(errors.length)throw Error(errors.join('; '));
 console.log('Production browser interaction and mobile checks passed');
}finally{await browser.close();}
