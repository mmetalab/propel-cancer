const $=id=>document.getElementById(id),_jsonCache=new Map(),loadJson=id=>{if(_jsonCache.has(id))return _jsonCache.get(id);const raw=window.__PROPEL_DATA__?.[id]??$(id)?.textContent;const val=typeof raw==="string"?JSON.parse(raw):raw||{};_jsonCache.set(id,val);return val},db=loadJson("records"),vis=loadJson("visuals");
let _aft=null;const aft=new Proxy({},{get(_,c){if(!_aft)_aft=window.AFT_SCREEN||loadJson("aft-records");return _aft[c]}});
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num=x=>x.toLocaleString("en-US"),P=x=>x===0?"< 0.001":!Number.isFinite(x)?"—":x<.001?x.toExponential(2):x.toPrecision(3);
const chartP=x=>P(x).replace(/e-(\d+)$/,(_,power)=>" × 10⁻"+Array.from(power,d=>"⁰¹²³⁴⁵⁶⁷⁸⁹"[+d]).join(""));
const RED="#D93641",BLUE="#3D83B6",REDF="#E05A63",BLUEF="#6099C3",ink="#16191c";
const eligible=v=>v&&v.slice(0,3).every(n=>Number.isFinite(n)&&n>0)&&v[1]<=v[0]&&v[0]<=v[2];
const t=(x,y,s,anchor="start",cl="")=>`<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cl}">${esc(s)}</text>`;
const l=(x,y,x2,y2,col=ink,extra="")=>`<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${col}" ${extra}/>`;
const svg=(w,h,b,name)=>`<svg class="chart" viewBox="0 0 ${w} ${h}" aria-label="${esc(name)}" role="img"><title>${esc(name)}</title>${b}</svg>`;
// Keep the plot and the numeric columns separate. Use a table below the plot on phones.
function forest(rows,w=452,h=196,heading="Estimate (95% CI)"){
 rows=rows.filter(([,v])=>eligible(v));
 if(!rows.length)return "";
 const pen=document.createElement("canvas").getContext("2d");
 pen.font="12px Inter, Arial";
 const width=s=>Math.ceil(pen.measureText(s).width);
 const estimate=v=>v[0].toFixed(2)+" ("+v[1].toFixed(2)+"–"+v[2].toFixed(2)+")";
 const maxWidth=f=>Math.max(...rows.map(f));
 const modelWidth=maxWidth(([name])=>width(name))+17;
 const pWidth=Math.max(52,maxWidth(([,v])=>width(chartP(v[3])))+5);
 const estWidth=Math.max(width(heading)+10,maxWidth(([,v])=>width(estimate(v)))+10);
 const endX=w-5,estX=endX-pWidth-16-estWidth/2;
 const plotEnd=estX-estWidth/2-22;
 const compact=plotEnd-modelWidth<124;
 const left=compact?Math.min(modelWidth,w*.39):modelWidth,right=compact?w-16:plotEnd;
 const top=compact?5:28,bottom=h-29;
 const vals=rows.flatMap(([,v])=>v.slice(1,3)).concat([.99,1.01]);
 const [lo,hi]=d3.extent(vals.map(Math.log)),pad=(hi-lo)*.14;
 const x=d3.scaleLog().domain([Math.exp(lo-pad),Math.exp(hi+pad)]).range([left,right]);
 let b=compact?"":t(0,15,"Model","start","hd")+t(estX,15,heading,"middle","hd")+t(endX,15,"P value","end","hd");
 b+=l(x(1),top,x(1),bottom,"#58636d",'stroke-dasharray="3 3"');
 for(const [i,[name,v,col]] of rows.entries()){
  const y=top+(i+.5)*(bottom-top)/rows.length;
  b+=compact&&width(name)>left-5?t(0,y-5,"Indication-")+t(0,y+13,"adjusted"):t(0,y+4,name);
  b+=l(x(v[1]),y,x(v[2]),y,col,'class="interval"')+l(x(v[1]),y-3,x(v[1]),y+3,col)+l(x(v[2]),y-3,x(v[2]),y+3,col);
  b+='<circle cx="'+x(v[0])+'" cy="'+y+'" r="3.8" fill="'+col+'"/>';
  if(!compact)b+=t(estX,y+4,estimate(v),"middle","est")+t(endX,y+4,chartP(v[3]),"end","pval");
 }
 b+=l(left,bottom,right,bottom);
 const ticks=[1];
 for(const v of [.5,2,.25,4,.75,1.25,.9,1.1,.8,1.2,.1,5,.05,10,.01,20]){
  if(x(v)>left+1&&x(v)<right-1&&ticks.every(k=>Math.abs(x(v)-x(k))>33))ticks.push(v)
 }
 for(const v of ticks)b+=l(x(v),bottom,x(v),bottom+4)+t(x(v),bottom+19,v,"middle","tick");
 const chart=svg(w,h,b,"Ratio estimates and 95% confidence intervals");
 if(!compact)return chart;
 const values=rows.map(([name,v])=>'<tr><th scope="row">'+esc(name)+'</th><td>'+esc(estimate(v))+'</td><td>'+esc(chartP(v[3]))+'</td></tr>');
 return chart+'<table class="forest-values"><thead><tr><th>Model</th><th>'+esc(heading)+'</th><th>P value</th></tr></thead><tbody>'+values.join("")+'</tbody></table>';
}

function boxes(sets,w=452,h=196){
 const left=49,right=w-14,bot=h-27,top=30;const y=d3.scaleLinear().domain(d3.extent(sets.flatMap(s=>s.grp.flatMap(g=>[g.lo,g.hi,...g.out])))).nice(5).range([bot,top]);
 let b='<rect x="'+left+'" y="5" width="10" height="8" stroke="'+ink+'" fill="'+BLUEF+'"/>'+t(left+15,13,"Non-tumour")+'<rect x="'+(left+112)+'" y="5" width="10" height="8" stroke="'+ink+'" fill="'+REDF+'"/>'+t(left+127,13,"Tumour");
 b+=l(left,top,left,bot)+l(left,bot,right,bot)+'<text transform="translate(15,'+(top+bot)/2+') rotate(-90)" text-anchor="middle">nRPX</text>';
 let ticks=y.ticks(5);
 while(ticks.length>2 && Math.abs(y(ticks[0])-y(ticks[1]))<19)ticks=ticks.filter((_,i)=>i%2===0);
 for(const v of ticks)b+=l(left-4,y(v),left,y(v))+t(left-7,y(v)+3,v,"end","tick");
 const step=(right-left)/sets.length;
 sets.forEach((s,i)=>{const mid=left+(i+.5)*step;b+=t(mid,bot+19,s.sub,"middle","est");s.grp.forEach((g,j)=>{const x=mid+(j?1:-1)*step*.15,bw=Math.min(42,step*.18);
 b+=`<g><title>${esc(s.sub)} · ${j?"Tumour":"Non-tumour"} · n = ${g.n} · median ${g.m.toFixed(2)} nRPX</title>`+l(x,y(g.lo),x,y(g.hi))+l(x-5,y(g.lo),x+5,y(g.lo))+l(x-5,y(g.hi),x+5,y(g.hi));
 b+=`<rect x="${x-bw/2}" y="${y(g.q3)}" width="${bw}" height="${Math.max(.6,y(g.q1)-y(g.q3))}" fill="${j?REDF:BLUEF}" stroke="${ink}"/>`+l(x-bw/2,y(g.m),x+bw/2,y(g.m),ink,'class="interval"');
 for(const o of g.out)b+=`<circle cx="${x}" cy="${y(o)}" r="1.85" fill="${j?RED:BLUE}"/>`;b+="</g>"});});
 return svg(w,h,b,"CPTAC tissue protein abundance");
}
function events(r){
 const groups=[[r[0],r[10],r[11]],[r[1],r[12],r[13]]].filter(([,N,e])=>N>0&&Number.isFinite(e));
 return groups.length?'<div class="trial-counts"><span>Cancer events / participants</span><dl>'+groups.map(([n,N,e])=>'<div><dt>'+esc(n)+'</dt><dd>'+num(e)+' / '+num(N)+' ('+(100*e/N).toFixed(1)+'%)</dd></div>').join("")+'</dl></div>':""
}
