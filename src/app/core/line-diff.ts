export function lineDiff(a:string,b:string):{kind:string;text:string}[]{
 const x=a.split('\n'),y=b.split('\n');if(x.length>1000||y.length>1000)return [];
 const dp=Array.from({length:x.length+1},()=>new Uint16Array(y.length+1));
 for(let i=x.length-1;i>=0;i--)for(let j=y.length-1;j>=0;j--)dp[i][j]=x[i]===y[j]?1+dp[i+1][j+1]:Math.max(dp[i+1][j],dp[i][j+1]);
 const out:{kind:string;text:string}[]=[];let i=0,j=0;
 while(i<x.length||j<y.length){if(i<x.length&&j<y.length&&x[i]===y[j]){out.push({kind:' ',text:x[i++]});j++;}else if(j===y.length||(i<x.length&&dp[i+1][j]>=dp[i][j+1]))out.push({kind:'-',text:x[i++]});else out.push({kind:'+',text:y[j++]});}return out;
}