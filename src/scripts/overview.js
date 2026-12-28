const ovAssociations=loadJson("ov-associations"),ovData=loadJson("ov-records");
const ovColors=["#dd4055","#1976c6"],ovModel=["#922040","#153c80"],ovBlue="#0968b7";
const ovIcon=k=>'<svg class="pt-icon" aria-hidden="true"><use href="#i-'+k+'"/></svg>';
const ovHash=(c,g)=>"#"+new URLSearchParams(g?{page:"overview",c,g}:{page:"overview",c});
const ovRoute=(c,id,others={})=>"#"+new URLSearchParams({focus:id,c,...others});
const ovProtein=g=>["s:","x:","p:"].map(k=>k+g).find(x=>registry.has(x));
const ovP=p=>p<.001?"&lt; 0.001":"= "+p.toFixed(3);
const ovNumber=n=>n.toLocaleString("en-US");
const ovNames=Object.keys(ovData).filter(c=>ovData[c].roc.length===2&&ovData[c].top.length>0);
const ovSearch=$("search").closest(".search"),ovTool=$("diseasePick").closest(".nettools");
const ovDefaults=["c:Lung cancer","s:PARP1","d:Theophylline"].filter(x=>registry.has(x));
let ovCancer,ovGene;
function placeSearch(p){
  if(p==="atlas")ovTool.insertBefore(ovSearch,ovTool.querySelector(".diseasepick"));
  else $("pt-header").append(ovSearch);
  $("ov-tip").hidden=true;
  if($("ov-zoom").open)$("ov-zoom").close();
}
function searchStarts(){
  if(ptView!=="atlas"||document.activeElement!==$("search")){$("matches").hidden=true;return}
  $("matches").innerHTML=ovDefaults.map(id=>'<button data-goto="'+esc(id)+'">'+entityIcon(id[0])+'<b>'+esc(symbol(id))+'</b><small>'+role(id[0])+'</small></button>').join("");
  $("matches").hidden=false;
}
$("search").addEventListener("focus",search);
$("search").addEventListener("click",search);
$("matches").onkeydown=e=>{
  const b=e.target;
  if(e.key==="Escape"){$("search").focus();$("matches").hidden=true}
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();(e.key==="ArrowUp"?b.previousElementSibling||$("search"):b.nextElementSibling||b).focus()}
};
ovSearch.addEventListener("focusout",e=>{if(!ovSearch.contains(e.relatedTarget))$("matches").hidden=true});
function atlasStart(){
  const collections=[["Cancer types",["c:Lung cancer","c:Pancreatic cancer","c:Ovarian cancer"]],["Proteins",["s:PARP1","s:HPGDS","s:ADA"]],["Candidate drugs",["d:Theophylline","d:Ibuprofen","d:Losartan"]]];
  return '<div class="ov-start"><h2>Explore the network</h2>'+
  collections.map(([title,ids])=>'<section><h3>'+title+'</h3>'+ids.filter(id=>registry.has(id)).map(id=>'<button data-goto="'+esc(id)+'">'+entityIcon(id[0])+esc(symbol(id))+ovIcon("next")+'</button>').join("")+'</section>').join("")+'</div>';
}
for(const event of ["pointerover","focusin","pointerout","focusout"]){
  $("detail").addEventListener(event,e=>{
    const button=e.target.closest(".ov-start [data-goto]");
    if(button&&!button.contains(e.relatedTarget))map.preview?.(event.endsWith("out")?null:button.dataset.goto);
  });
}
function rankedLinks(c){
  const d=ovData[c]; if(!d)return "";
  return '<section class="ov-ranked"><h3>Protein importance</h3>'+d.top.map(g=>'<a href="'+ovHash(c,g.g)+'">'+esc(g.g)+ovIcon("next")+'</a>').join("")+'</section>';
}
function diseaseSummary(c){
  const d=ovData[c];if(!d)return "";
  return '<div class="ov-summary"><div><span>Test ROC AUC</span><strong>'+d.roc[1].auc.toFixed(3)+'</strong><span>Baseline + proteins</span></div><a class="ov-link" href="'+ovHash(c)+'">Cancer overview '+ovIcon("arrow-right")+'</a></div>';
}
function ovTip(e,tip){
  const box=$("ov-tip");
  if(!e){box.hidden=true;return}
  const r=e.currentTarget.getBoundingClientRect();
  box.textContent=tip;box.hidden=false;
  const x=e.clientX<r.left+r.width/2?r.right-box.offsetWidth-6:r.left+6;
  box.style.left=Math.max(4,Math.min(x,innerWidth-box.offsetWidth-5))+"px";
  box.style.top=Math.max(4,Math.min(r.top+4,innerHeight-box.offsetHeight-5))+"px";
}
window.addEventListener("scroll",()=>ovTip(),{passive:true});
const ovSectors=Object.entries(ovAssociations).map(([name,{positive,inverse}])=>({
  name,positive,inverse,total:positive+inverse
})).sort((a,b)=>b.total-a.total);
function ovWheel(large){
  const dest=$(large?"ov-large":"ov-wheel");dest.replaceChildren();
  const svg=d3.select(dest).append("svg").attr("viewBox","-345 -289 690 578")
    .attr("role","group").attr("aria-label","Significant plasma proteins by cancer type");
  const step=2*Math.PI/ovSectors.length;
  const limit=700;
  const rad=d3.scaleLinear().domain([0,limit]).range([85,207]).clamp(true);
  const arc=d3.arc().padRadius(86).padAngle(.044);
  const blue="#096bd7",teal="#00a98e";
  const selected=ovSectors.find(d=>d.name===ovCancer);
  const center=svg.append("g").attr("text-anchor","middle").attr("pointer-events","none").attr("aria-hidden","true");
  const title=center.append("text").attr("fill","#102e45").attr("font-size",17);
  const total=center.append("text").attr("y",8).attr("fill","#0f314e").attr("font-size",31).attr("font-weight",600);
  center.append("text").attr("y",30).attr("fill","#314d62").attr("font-size",16).text("proteins");
  const parts=[blue,teal].map((color,i)=>{
    const g=center.append("g").attr("transform","translate("+(i?33:-33)+",52)");
    g.append("circle").attr("cx",-24).attr("cy",-6).attr("r",5).attr("fill",color);
    return g.append("text").attr("x",7).attr("font-size",17).attr("fill","#1b364c")
  });
  function detail(d){
    parts[0].attr("font-size",d.positive>=1000?14:17);
    const lines=d.name.length>13?d.name.split(/ (?=\S+$)/):[d.name];
    title.attr("font-size",d.name.length>18?15:17).selectAll("tspan").data(lines).join("tspan").attr("x",0)
      .attr("y",(_,i)=>-28-18*(lines.length-1-i)).text(v=>v);
    total.text(ovNumber(d.total));parts[0].text(ovNumber(d.positive));parts[1].text(ovNumber(d.inverse))
  }
  detail(selected);
  ovSectors.forEach((d,i)=>{
    const angle=(i+.5)*step,x=Math.sin(angle)*222;
    // Leave a second text line between the near-horizontal labels at each pole.
    const y=-Math.cos(angle)*(Math.abs(x)<55?260:241);
    const a=svg.append("a").attr("href",ovHash(d.name)).attr("data-cancer",d.name)
      .attr("aria-current",d===selected?"true":"false").attr("tabindex",0)
      .attr("aria-label",d.name+": "+ovNumber(d.total)+" proteins, "+d.positive+" risk and "+d.inverse+" protective associations");
    const segment=(r1,r2,fill)=>a.append("path").attr("d",arc({
      startAngle:i*step,endAngle:(i+1)*step,innerRadius:r1,outerRadius:r2
    })).attr("fill",fill);
    segment(rad(0),207,"#eef3f7").attr("class","ov-track");
    // Cap the total length, preserving each direction's share of the total.
    const end=rad(d.total);
    const split=rad(0)+(end-rad(0))*(d.total?d.positive/d.total:0);
    a.attr("data-count",d.total).attr("data-capped",d.total>=limit);
    segment(rad(0),split,blue);
    segment(split,end,teal);
    segment(211,215,blue).attr("class","ov-marker");
    const label=a.append("g").attr("transform","translate("+x+","+y+")").attr("text-anchor",x<0?"end":"start");
    const wrap=(Math.abs(x)>210&&d.name.length>11)||(Math.abs(x)>165&&d.name.length>14);
    const lines=wrap?d.name.split(/ (?=cancer$)/):[d.name];
    const y0=lines.length===1?-2:-13;
    const name=label.append("text").attr("class","ov-arc-label");
    lines.forEach((line,j)=>name.append("tspan").attr("x",0).attr("y",y0+21*j).text((j?" ":"")+line));
    label.append("text").attr("class","ov-total").attr("y",y0+21*lines.length).text(ovNumber(d.total));
    a.on("pointerenter focus",()=>detail(d)).on("pointerleave blur",()=>detail(selected))
      .on("click",()=>{if(large)$("ov-zoom").close()});
  });
}
$("ov-expand").onclick=()=>{ovTip();$("ov-zoom").showModal();ovWheel(true)};
$("ov-close").onclick=()=>$("ov-zoom").close();
$("ov-zoom").onclick=e=>{if(e.target===$("ov-zoom"))$("ov-zoom").close()};
function ovChart(id,series,options){
  const host=$(id),roc=id==="ov-roc",trend=id==="ov-trend";
  host.replaceChildren();
  const W=Math.round(host.clientWidth),H=Math.round(host.clientHeight);
  if(W<160||H<100)return;
  const m={t:roc?12:17,b:42,l:roc?51:62,r:13};
  const svg=d3.select(host).append("svg").attr("viewBox","0 0 "+W+" "+H).attr("role","img").attr("aria-label",options.y+" by "+options.x);
  const extents=series.flatMap(s=>s.points.flatMap(p=>[p[1],p[2],p[3]]).concat((s.bins||[]).flatMap(p=>[p[2],p[3]]))).filter(Number.isFinite);
  const [lo,hi]=d3.extent(extents),gap=(hi-lo)*.075;
  const x=d3.scaleLinear().domain(roc?[0,1]:trend?[14,0]:[0,14]).range([m.l,W-m.r]);
  const y=d3.scaleLinear().domain(roc?[0,1]:[trend?lo-gap:0,hi+gap]).nice(5).range([H-m.b,m.t]);
  const yTicks=y.ticks(H<210?4:5);
  // Size the gutter for the formatted tick labels before drawing the x axis.
  const tickWidth=d3.max(yTicks,v=>y.tickFormat()(v).length);
  m.l=Math.max(m.l,33+8*tickWidth);x.range([m.l,W-m.r]);

  const t=roc?[0,.2,.4,.6,.8,1]:trend?[12,8,4,0]:W<300?[0,4,8,12,14]:[0,2,4,6,8,10,12,14];
  const ax=(axis,position)=>svg.append("g").attr("class","ov-axis").attr("transform","translate("+position+")").call(axis.tickSize(4).tickSizeOuter(0).tickPadding(5));
  ax(d3.axisBottom(x).tickValues(t).tickFormat(roc?d3.format(".1f"):d3.format("d")),[0,H-m.b]);
  ax(d3.axisLeft(y).tickValues(yTicks),[m.l,0]);
  const text=(pos,title)=>svg.append("text").attr("class","ov-axis-name").attr("text-anchor","middle").attr("transform",pos).text(title);
  text("translate("+((W+m.l-m.r)/2)+","+(H-3)+")",options.x);
  text("translate(13,"+Math.max(id==="ov-inc"?82:0,(H-m.b+m.t)/2)+")rotate(-90)",options.y);
  if(roc)svg.append("line").attr("x1",x.range()[0]).attr("x2",x.range()[1]).attr("y1",y(0)).attr("y2",y(1)).attr("stroke","#a3b3c4").attr("stroke-dasharray","4,4");
  for(const s of series){
    const curve=s.stepped?d3.curveStepAfter:d3.curveLinear;
    if(s.points[0].length===4)svg.append("path").attr("d",d3.area().curve(curve).x(p=>x(p[0])).y0(p=>y(p[2])).y1(p=>y(p[3]))(s.points)).attr("fill",s.color).attr("opacity",trend ? .13 : .105);
    svg.append("path").attr("d",d3.line().curve(curve).x(p=>x(p[0])).y(p=>y(p[1]))(s.points)).attr("fill","none").attr("stroke",s.color).attr("stroke-width",roc?2.15:s.stepped?1.55:1.8).attr("stroke-dasharray",s.dash?"6 4":null).attr("stroke-linejoin","round");
    for(const [time,value,l,h,stars] of s.bins||[]){
      const a=svg.append("g").attr("transform","translate("+x(time)+",0)").attr("stroke",s.color);
      a.append("path").attr("d","M-3,"+y(h)+"h6m-3,0V"+y(l)+"m-3,0h6").attr("fill","none");
      a.append("circle").attr("r",3.1).attr("cy",y(value)).attr("fill","white").attr("stroke-width",1.5);
      if(stars)a.append("text").attr("text-anchor","middle").attr("y",y(h)-5).attr("stroke","none").attr("font-size","13px").text(stars)
    }
  }
  const cross=svg.append("path").attr("stroke","#6b8396").attr("stroke-dasharray","3,3").attr("opacity",0);
  svg.append("rect").attr("x",m.l).attr("y",m.t).attr("width",W-m.l-m.r).attr("height",H-m.b-m.t).attr("fill","transparent").on("pointermove",e=>{
    const a=x.invert(d3.pointer(e)[0]);
    const vals=series.map(s=>{const f=Math.min(s.points.length-1,Math.max(0,(trend?14-a:a)*(s.points.length-1)/(roc?1:14))),i=Math.floor(f),p=s.points[i];return s.stepped||!s.points[i+1]?p:[a,p[1]+(s.points[i+1][1]-p[1])*(f-i)]});
    cross.attr("d","M"+x(vals[0][0])+","+m.t+"V"+(H-m.b)).attr("opacity",.7);
    ovTip(e,(roc?"1 − specificity: "+vals[0][0].toFixed(3):vals[0][0].toFixed(1)+(trend?" years before index":" years"))+"\n"+series.map((s,i)=>s.label+": "+vals[i][1].toFixed(roc?3:2)+(roc||trend?"":"%")).join("\n"));
  }).on("pointerleave",()=>{ovTip();cross.attr("opacity",0)});
}
function plotOverview(){
  if(ptView!=="overview"||!ovGene)return;
  const d=ovData[ovCancer],g=ovGene;
  ovChart("ov-roc",d.roc.map((r,i)=>({color:i?ovBlue:"#70899c",label:i?"Baseline + proteins":"Baseline",points:r.y.map((p,j)=>[j/400,p])})),{x:"1 − specificity",y:"Sensitivity"});
  const incidence=g.km.map((arr,i)=>({label:i?"K–M low":"K–M high",color:ovColors[i],stepped:true,points:arr.map((p,j)=>[j/12,...p])}));
  if(g.aft)g.aft.forEach((arr,i)=>incidence.push({label:i?"AFT low":"AFT high",color:ovModel[i],dash:true,points:arr.map((p,j)=>[j/4,p])}));
  ovChart("ov-inc",incidence,{x:"Follow-up (years)",y:"Cumulative incidence (%)"});
  ovChart("ov-trend",g.fit.map((arr,i)=>({label:i?"Controls":"Cases",color:ovColors[i],points:arr.map((p,j)=>[14-j*14/(arr.length-1),...p]),bins:g.bins[i]})),{x:"Years before index date",y:"Protein level (SD)"})
}
const ovLegend=labels=>'<div class="ov-legend">'+labels.map((s,i)=>'<span style="--tone:'+ovColors[i]+'">'+esc(s)+'</span>').join("")+'</div>';
function drawOverview(q){
  const c=ovNames.includes(q.get("c"))?q.get("c"):ovNames.includes(ovCancer)?ovCancer:ovNames.includes("Lung cancer")?"Lung cancer":ovNames[0];
  const d=ovData[c];
  if(!d)return;
  const g=d.top.find(e=>e.g===q.get("g"))||d.top[0];
  const changed=c!==ovCancer;
  ovCancer=c;ovGene=g;

  document.querySelector('[data-nav="overview"]').href=ovHash(c,g.g);
  $("ov-tip").hidden=true;
  if(changed){
    $("ov-cancer").value=c;
    $("ov-open").href=ovRoute(c,"c:"+c);
    $("ov-sample").textContent="Test set: "+ovNumber(d.n)+" participants · "+ovNumber(d.cases)+" cases";
    $("ov-auc").innerHTML=d.roc.map((r,i)=>'<div style="--tone:'+(i?ovBlue:"#70899c")+'"><span>'+(i?"Baseline + proteins":"Baseline")+'</span><b>'+r.auc.toFixed(3)+'</b><span>('+r.lo.toFixed(3)+'–'+r.hi.toFixed(3)+')</span></div>').join("");
    $("ov-list").innerHTML=d.top.map(e=>'<a href="'+ovHash(c,e.g)+'" title="'+esc(e.g)+' · mean |SHAP| '+e.v.toPrecision(5)+'"><span>'+e.r+'</span><span>'+esc(e.g)+'</span><i><b style="width:'+(d.top[0].v===0?0:100*e.v/d.top[0].v)+'%"></b></i><span>'+e.v.toFixed(4)+'</span></a>').join("");
    ovWheel(false);
  }
  [...$("ov-list").children].forEach((a,i)=>a.setAttribute("aria-current",String(d.top[i]===g)));
  const id=ovProtein(g.g);
  $("ov-protein").innerHTML='<h2>'+ovIcon("protein")+esc(g.g)+'</h2><span>'+esc(c)+' · '+ovNumber(g.n)+' participants · '+ovNumber(g.events)+' cases</span>'+(id?'<a class="ov-link" href="'+ovRoute(c,id,{scope:"entity"})+'">Protein profile</a>':'');
  const models=g.aft?'<div class="ov-key ov-models"><span title="Kaplan–Meier">K–M</span><span>AFT</span></div>':"";
  const tests='Log-rank <i>P</i> '+ovP(g.lr)+(g.aft?' · AFT <i>P</i> '+ovP(g.ap):'');
  $("ov-traces").innerHTML='<section><div class="ov-row"><h3>'+(g.aft?'Cumulative incidence':'Kaplan–Meier cumulative incidence')+'</h3>'+models+'</div><div class="ov-meta">'+ovLegend(["High","Low"])+'<span id="ov-stat">'+tests+'</span></div><div class="ov-chart" id="ov-inc"></div></section>'+
  '<section><div class="ov-row"><h3>Prediagnostic trajectory</h3></div><div class="ov-meta">'+ovLegend(["Cases","Matched controls"])+'<span>Overall <i>P</i> '+ovP(g.p)+'</span></div><div class="ov-chart" id="ov-trend"></div></section>';
  plotOverview();
}
$("ov-cancer").innerHTML=ovNames.map(c=>'<option>'+esc(c)+'</option>').join("");
$("ov-cancer").onchange=e=>location.hash=ovHash(e.target.value);

let ovFrame;
new ResizeObserver(()=>{cancelAnimationFrame(ovFrame);ovFrame=requestAnimationFrame(plotOverview)}).observe($("ov-roc"));

window.addEventListener("hashchange",ptRoute);
document.fonts.load("400 14px Inter").then(ptRoute,ptRoute);

