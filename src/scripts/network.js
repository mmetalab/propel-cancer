const color={c:"#913d82",s:"#246bb0",p:"#246bb0",x:"#168274",d:"#ba6218"};
const role=k=>({c:"Cancer type",s:"Seed protein",x:"PPI partner",d:"Drug",p:"Measured protein"}[k]);
const plural={c:"cancer types",s:"seed proteins",x:"PPI partners",d:"drugs"};
const roleIcon={c:"disease",s:"protein",p:"protein",x:"ppi",d:"drug"};
const icon=(name,kind="")=>'<svg aria-hidden="true" class="pict '+kind+'" viewBox="0 0 24 24"><use href="#i-'+name+'"/></svg>';
const entityIcon=k=>icon(roleIcon[k],k);
function mark(g,k,r,focused,selected){
 const size=r*2,group=g.append("g").attr("class","glyph").attr("color",color[k]);
 group.append("rect").attr("x",-size/2).attr("y",-size/2).attr("width",size).attr("height",size).attr("rx",focused?7:4).attr("fill",selected?color[k]:d3.interpolateRgb("#fff",color[k])(.10)).attr("stroke",selected?color[k]:d3.interpolateRgb("#fff",color[k])(.42)).attr("stroke-width",1);
 const z=size*.73;group.append("use").attr("color",selected?"#fff":color[k]).attr("href","#i-"+roleIcon[k]).attr("x",-z/2).attr("y",-z/2).attr("width",z).attr("height",z).attr("fill","none").attr("stroke",selected?"#fff":color[k]).attr("stroke-width",1.75).attr("stroke-linecap","round").attr("stroke-linejoin","round");return group
}
function routeGraph(rs,extra=[],root=null){
 const nodes=new Map(),edges=new Map(),add=id=>{if(!nodes.has(id))nodes.set(id,{id,k:id[0],degree:0,cs:new Map()});return nodes.get(id)};
 function link(a,b,r,metadata){const key=edgeKey(a,b);if(!edges.has(key)){edges.set(key,{a,b,key,rs:[],score:metadata?.score,type:metadata?.type});add(a).degree++;add(b).degree++}if(r)edges.get(key).rs.push(r)}
 for(const r of rs){for(const id of r.path){const cs=add(id).cs;cs.set(r.c,(cs.get(r.c)||0)+1)}r.path.slice(1).forEach((b,i)=>link(r.path[i],b,r,indices.get(r.c).edges.get(edgeKey(r.path[i],b))))}
 if(root)add(root);for(const e of extra)link(e.a,e.b,null,e);return {nodes,edges};
}
function arrangeGraph(graph,width,height){
 const nodes=[...graph.nodes.values()],links=[...graph.edges.values()].map(e=>({source:e.a,target:e.b})),worldW=width;
 // Settle real edges once; keep these coordinates while inspecting different routes.
 const sim=d3.forceSimulation(nodes).randomSource(d3.randomLcg(.4231)).force("link",d3.forceLink(links).id(n=>n.id).distance(e=>65+5*Math.min(12,e.source.degree+e.target.degree)).strength(.38))
 .force("charge",d3.forceManyBody().strength(-490)).force("space",d3.forceCollide(n=>16+Math.min(10,n.degree))).force("x",d3.forceX(0).strength(.035)).force("y",d3.forceY(0).strength(.12)).stop();
 sim.tick(330);
 const xx=d3.extent(nodes,n=>n.x),yy=d3.extent(nodes,n=>n.y);
 if(nodes.length<=8){const length=d3.median(links,e=>Math.hypot(e.source.x-e.target.x,e.source.y-e.target.y))||100;
  const scale=Math.min(100/length,(worldW-70)/Math.max(1,xx[1]-xx[0]),(height-70)/Math.max(1,yy[1]-yy[0]));
  for(const n of nodes){n.x=worldW/2+(n.x-d3.mean(xx))*scale;n.y=height/2+(n.y-d3.mean(yy))*scale}return worldW}
 const mx=Math.min(64,width*.065),xs=d3.scaleLinear().domain(xx).range([mx,worldW-mx]),ys=d3.scaleLinear().domain(yy).range([35,height-38]);
 // Blend force coordinates with rank spacing to prevent large hubs compressing the rest of the network.
 for(const axis of ["x","y"]){const scale=axis==="x"?xs:ys,[lo,hi]=scale.range(),sorted=nodes.slice().sort((a,b)=>a[axis]-b[axis]);sorted.forEach((n,i)=>{n[axis]=nodes.length<5?scale(n[axis]):.47*scale(n[axis])+.53*(lo+(hi-lo)*(i+.5)/nodes.length)})}
 return worldW;
}
function positionChain(graph,r,w,h){
 const nodes=r.path.map(k=>graph.nodes.get(k)),num=nodes.length,step=Math.min(num===3?130:115,(w-95)/(num-1)),bend=Math.min(45,step*.40);
 nodes.forEach((n,i)=>{n.x=w/2+(i-(num-1)/2)*step;n.y=h/2-8+(i%2?-.58:.58)*bend});
}
function prepareDrugLabels(graph,svg,w){
 const drugs=[...graph.nodes.values()].filter(n=>n.k==="d");
 if(!drugs.length)return 0;
 const probe=svg.append("text").attr("class","maplabel").attr("visibility","hidden"),width=text=>probe.text(text).node().getComputedTextLength();
 const budget=Math.min(245,Math.max(90,w*.41-29));
 for(const n of drugs){
  const lines=[""];for(const word of symbol(n.id).split(/\s+/)){
   const prev=lines.at(-1),next=prev?prev+" "+word:word;
   if(prev&&width(next)>budget)lines.push(word);else lines[lines.length-1]=next
  }
  n.labelRows=lines;n.labelWidth=Math.ceil(Math.max(...lines.map(width)));n.rowPitch=Math.max(26,17*lines.length+9);
 }
 probe.remove();return drugs.length<2?0:44+d3.sum(drugs,n=>n.rowPitch)
}
function positionBranches(graph,w,h){
 const lanes=["c","s","x","d"].map(k=>[...graph.nodes.values()].filter(n=>(n.k==="p"?"s":n.k)===k)).filter(l=>l.length);
 const parents=d3.group([...graph.edges.values()],e=>e.b),order=new Map(),name=(a,b)=>symbol(a.id).localeCompare(symbol(b.id));
 const measure=document.createElement("canvas").getContext("2d");measure.font="14px Inter, Arial";
 const last=lanes.at(-1),drugLane=last[0].k==="d";
 const reserve=drugLane?Math.max(...last.map(n=>n.labelWidth))+40:Math.min(w*.40,Math.max(...last.map(n=>measure.measureText(symbol(n.id)).width))+23);
 const first=lanes[0],many=first.length>1&&first[0].k==="c";
 const compact=many&&w<455&&lanes.length<=3&&lanes.slice(1).every(ns=>ns.length===1);
 const outside=many&&(w>=455||compact);
 const end=compact?w-24:w-reserve;
 const start=outside?Math.min(end*(compact?.72:.62),Math.ceil(Math.max(...first.map(n=>measure.measureText(symbol(n.id)).width)))+27):Math.min(65,w*.09);
 if(compact)last[0].endCaption=true;
 first.forEach(n=>n.labelLeft=outside);
 lanes.forEach((lane,i)=>{
  const rank=n=>d3.mean(parents.get(n.id)||[],e=>order.get(e.a))??0;lane.sort((a,b)=>rank(a)-rank(b)||name(a,b));
  const gap=Math.min(i===lanes.length-1?37:60,(h-62)/Math.max(1,lane.length-1));
  const offsets=[0];for(let j=1;j<lane.length;j++)offsets.push(offsets[j-1]+Math.max(gap,((lane[j].rowPitch||0)+(lane[j-1].rowPitch||0))/2));
  const span=offsets.at(-1),factor=span?Math.min(1,(h-62)/span):1;
  lane.forEach((n,j)=>{order.set(n.id,(j+.5)/lane.length);n.x=lanes.length===1?w/2:start+(end-start)*i/(lanes.length-1);n.y=h/2+(offsets[j]-span/2)*factor})
 })
}
class NetworkHeight{
 constructor(map){
  this.map=map;this.bar=$("mapDivider");this.sizes=new Map();
  this.plot=$("plot");this.split=this.plot.closest(".split");this.footer=this.split.querySelector(".netfoot");
  const bar=this.bar,resize=()=>{if(!this.frame)this.frame=requestAnimationFrame(()=>{this.frame=0;this.refresh()})};
  this.observer=new ResizeObserver(resize);
  for(const el of [document.querySelector("header"),document.querySelector(".nettools"),this.footer,document.querySelector(".result-body"),bar])this.observer.observe(el);
  this.boundsObserver=new ResizeObserver(()=>this.syncRange());this.boundsObserver.observe(this.split);
  window.addEventListener("resize",resize);
  bar.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0)return;
   this.map.finishMotion?.();
   this.drag={id:e.pointerId,y:e.clientY,h:this.baseline()};bar.setPointerCapture(e.pointerId);bar.classList.add("dragging");
  };
  bar.onpointermove=e=>{
   if(e.pointerId!==this.drag?.id)return;
   this.set(this.drag.h+e.clientY-this.drag.y);
  };
  bar.onlostpointercapture=()=>{this.drag=null;bar.classList.remove("dragging")};
  bar.ondblclick=()=>this.reset();
  bar.onkeydown=e=>{
   const step=e.shiftKey?80:24;
   const h=this.baseline(),n={ArrowUp:h-step,ArrowDown:h+step,Home:this.min,End:this.max}[e.key];
   if(n!==undefined){e.preventDefault();this.set(n)}else if(e.key==="Enter"){e.preventDefault();this.reset()}
  };
 }
 sideBySide(){return getComputedStyle(this.split).gridTemplateColumns.trim().split(/\s+/).length>1}
 chrome(){return this.footer.offsetHeight}
 sizeKey(){return this.key+(this.sideBySide()?"|row":"|stack")}
 baseline(){return this.sideBySide()?this.split.offsetHeight-this.chrome():this.plot.offsetHeight}
 syncRange(){
  if(!this.mode)return;
  const height=this.split.offsetHeight,other=height-this.baseline();
  this.bar.setAttribute("aria-valuemin",this.min+other);this.bar.setAttribute("aria-valuemax",Math.max(height,this.max+other));
  this.bar.setAttribute("aria-valuenow",height);this.bar.setAttribute("aria-valuetext",height+" pixels")
 }
 measure(){
  this.min=Math.max(this.mode==="overview"?230:160,this.mode==="branches"?this.drugFloor||0:0);this.max=Math.max(this.min,780,Math.round(innerHeight*1.65));
  const top=this.plot.getBoundingClientRect().top+scrollY;
  const room=innerHeight-top-this.bar.offsetHeight-this.chrome()-parseFloat(getComputedStyle(document.querySelector("main")).paddingBottom);
  const networkBase=this.mode==="branches"?Math.max(250,this.drugHeight||0,62+(this.laneSize-1)*26):this.mode==="chain"?210:250;
  const body=document.querySelector(".result-body"),table=body.querySelector(".chainlist table");
  // Size the two panes from content, not the previous stretched height of the table.
  const needed=table?table.offsetHeight+body.querySelector(".entityheading").offsetHeight+38:body.offsetHeight+24;
  const reading=this.sideBySide()?Math.min(Math.max(0,room),needed-this.chrome()):0;
  const auto=this.mode==="overview"||this.mode==="wide"?(!this.mobile||this.mode==="wide"?room:Math.min(room,innerHeight*.56)):Math.max(reading,networkBase);
  const bound=n=>Math.min(this.max,Math.max(this.min,Math.round(n)));
  const manual=this.sizes.get(this.sizeKey());this.current=bound(manual??auto);
  const fixed=this.sideBySide()&&manual!==undefined;
  this.split.toggleAttribute("data-work-height",fixed);
  if(fixed)this.split.style.setProperty("--work-height",this.current+this.chrome()+"px");
  else this.split.style.removeProperty("--work-height");
  this.syncRange();
  return this.current
 }
 enter(mode,width,laneSize=0){this.mode=mode;this.width=width;this.laneSize=laneSize;this.mobile=matchMedia("(max-width:820px)").matches;this.key=mode+(mode==="branches"?":"+laneSize:"")+(this.mobile?":small":":large");return this.measure()}
 refresh(){if(this.mode)this.map.resizeHeight?.(this.measure())}
 set(n){this.sizes.set(this.sizeKey(),Math.round(Math.min(this.max,Math.max(this.min,n))));this.refresh()}
 reset(){this.sizes.delete(this.sizeKey());this.refresh()}
}
class MapView{
 constructor(el){this.svg=d3.select(el);this.t=d3.zoomIdentity;this.saved=new Map();this.dim=null;this.zoom=d3.zoom().scaleExtent([.24,5])
  .filter(e=>e.type==="wheel"?(e.ctrlKey||e.metaKey):e.type==="touchstart"||(!e.button&&!e.target.closest(".vertex,.networkedge")))
  .on("zoom",e=>{this.t=e.transform;this.paint?.()});this.svg.call(this.zoom).on("dblclick.zoom",null);
  this.sizer=new NetworkHeight(this);
  new ResizeObserver(()=>{if(this.finishMotion||this.resizingColumns)return;const w=Math.round(el.getBoundingClientRect().width);if(w>0&&w!==this.width){this.width=w;this.dim=null;this.redraw?.()}}).observe(el);
 }
 captureNavigation(){
  const rect=this.svg.node().getBoundingClientRect(),points=new Map();
  if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
   this.svg.selectAll(".vertex").each(n=>{
    if(n.px>=0&&n.px<=rect.width&&n.py>=0&&n.py<=rect.height)points.set(n.id,[n.px,n.py])
   });
  }
  this.previousScene=points.size?{rect,points}:null;
  this.finishMotion?.()
 }
 transform(t,animate=true){const svg=this.svg.interrupt();if(animate&&!matchMedia("(prefers-reduced-motion: reduce)").matches)svg.transition().duration(280).call(this.zoom.transform,t);else svg.call(this.zoom.transform,t)}
 zoomBy(k){this.finishMotion?.();const anchor=this.focusPoint?.();this.svg.interrupt().transition().duration(170).call(this.zoom.scaleBy,k,anchor)}
 fit(){this.finishMotion?.();this.transform(this.home)}
 locate(){this.transform(this.goal||this.home)}
 autoArrange(){this.saved.clear();this.viewKey=null;this.redraw?.()}
 draw(id,chosen,extra,act,openEdge,inspected,branches=[],hub=false){
  this.finishMotion?.();
  const previous=this.previousScene;this.previousScene=null;
  const w=this.width=Math.max(275,Math.round(this.svg.node().getBoundingClientRect().width));
  const multi=hub||branches.length>1,graph=id?routeGraph(chosen?[chosen]:branches,hub?extra:chosen||multi?[]:extra,id):routeGraph(routes);
  this.svg.attr("data-lanes",multi?"true":null);
  this.sizer.drugHeight=multi?prepareDrugLabels(graph,this.svg,w):0;
  this.sizer.drugFloor=this.sizer.drugHeight?Math.ceil(62+.75*(this.sizer.drugHeight-44)):0;
  const laneSize=multi?Math.max(...d3.rollup([...graph.nodes.values()],ns=>ns.length,n=>n.k).values()):0;
  let h=this.sizer.enter(document.body.classList.contains("wide")?"wide":!id?"overview":multi?"branches":chosen?"chain":"neighbours",w,laneSize);
  const standalone=!!id&&!chosen,key=w+"|"+this.sizer.key;
  this.worldW=w;if(multi)positionBranches(graph,w,h);else if(chosen&&id)positionChain(graph,chosen,w,h);else arrangeGraph(graph,w,h);
  const ns=[...graph.nodes.values()],es=[...graph.edges.values()],active=new Set(chosen?.path||[id]),hot=new Set((chosen?.path||[]).slice(1).map((v,i)=>edgeKey(chosen.path[i],v)));
  document.querySelectorAll(".legend .pict").forEach(el=>{const k=el.classList.item(1);el.parentElement.hidden=!ns.some(n=>(n.k==="p"?"s":n.k)===k)});
  document.querySelector(".legend .ppikey").parentElement.hidden=!es.some(e=>e.type==="ppi");
  $("estimateKey").hidden=!es.some(e=>e.type==="cohort"||e.type==="tissue");
  if(inspected){active.add(inspected.a);active.add(inspected.b);hot.add(inspected.key)}
  const cacheprefix=key+":"+(standalone?state.c+"|"+id:chosen&&id?"route:"+chosen.i:"atlas");for(const n of ns){const p=this.saved.get(cacheprefix+n.id);if(p){n.x=p[0];n.y=ns.length<=8?p[1]+h/2:35+p[1]*(h-73)}}
  const g=this.svg;g.interrupt();g.selectAll("*").remove();g.attr("viewBox",`0 0 ${w} ${h}`).style("height",h+"px");
  const homeK=Math.min(1,w/this.worldW);this.home=d3.zoomIdentity.translate((w-this.worldW*homeK)/2,(h-h*homeK)/2).scale(homeK);
  this.goal=this.home;
  const last=this.viewKey;this.viewKey=[key,chosen?.i??"-",id?standalone?cacheprefix:"focus":"home",extra.length].join("/");
  const lineGroup=g.append("g"),pointGroup=g.append("g"),labelGroup=g.append("g").attr("pointer-events","none");
  const lines=lineGroup.selectAll("g").data(es.sort((a,b)=>Number(hot.has(a.key))-Number(hot.has(b.key)))).join("g").attr("class","networkedge").attr("data-hot",e=>hot.has(e.key)).on("click",(ev,e)=>{ev.stopPropagation();openEdge(e)});
  lines.append("path").attr("class","touchline");
  const auxiliary=e=>e.type==="cohort"||e.type==="tissue";
  lines.append("path").attr("class","stroke").attr("stroke",e=>e.type==="ppi"?"#318478":hot.has(e.key)||hub&&!auxiliary(e)?"#285471":"#7998aa").attr("stroke-opacity",e=>hot.has(e.key)?1:.83).attr("stroke-width",e=>hot.has(e.key)?1.45:1).attr("stroke-dasharray",e=>e.type==="ppi"?"4 3":auxiliary(e)?"1.5 2.5":null);
  lines.append("title").text(e=>symbol(e.a)+" · "+symbol(e.b)+(e.score?" | STRING "+e.score:auxiliary(e)?" | "+(e.type==="cohort"?"Plasma protein association":"Tissue abundance"):""));
  const verts=pointGroup.selectAll("g").data(ns).join("g").attr("class","vertex").attr("role","button").attr("tabindex",0).attr("data-id",n=>n.id).attr("aria-label",n=>role(n.k)+": "+symbol(n.id)+(n.id===state.id&&n.id[0]==="c"?", return to full network":""))
   .on("click",(e,n)=>{e.stopPropagation();act(n.id)}).on("keydown",(e,n)=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();act(n.id)}});
  verts.append("title").text(n=>role(n.k)+": "+symbol(n.id));verts.append("rect").attr("x",-10).attr("y",-10).attr("width",20).attr("height",20).attr("fill","transparent");
  verts.each(function(n){n.r=multi?(n.id===id?14:9):id?16:9;mark(d3.select(this),n.k,n.r,!!id,n.id===id)});
  let hover=null;this.preview=k=>{if(!id){hover=k;this.paint()}};verts.on("pointerenter focus",(_,n)=>{hover=n.id;this.paint()}).on("pointerleave blur",()=>{hover=null;this.paint()});
  verts.call(d3.drag().clickDistance(5).subject((e,n)=>({x:this.t.applyX(n.x),y:this.t.applyY(n.y)})).on("drag",(e,n)=>{n.x=this.t.invertX(e.x);n.y=this.t.invertY(e.y);this.saved.set(cacheprefix+n.id,[n.x,ns.length<=8?n.y-h/2:(n.y-35)/(h-73)]);this.paint()}));
  const labels=labelGroup.selectAll("text").data(ns).join("text").attr("class","maplabel").attr("data-label",n=>n.id).attr("pointer-events","auto").style("cursor","pointer").text(n=>symbol(n.id)).on("click",(_,n)=>act(n.id));
  labels.each(function(n){n.len=this.getComputedTextLength();n.label=this;if(n.labelRows){const el=d3.select(this);el.text("");n.spans=el.selectAll("tspan").data(n.labelRows).join("tspan").text(s=>s);n.len=n.labelWidth}});
  this.focusPoint=()=>{const n=graph.nodes.get(id);return n&&n.px>0&&n.px<w&&n.py>0&&n.py<h?[n.px,n.py]:[w/2,h/2]};
  const pop=g.append("g").attr("class","ppi-pop").attr("pointer-events","none").attr("display","none");pop.append("rect").attr("width",170).attr("height",42).attr("rx",3);pop.append("text").attr("class","pair").attr("x",9).attr("y",16);pop.append("text").attr("class","value").attr("x",9).attr("y",32);
  let pin=inspected?.score?inspected.key:null,preview=null;
  const updatePop=()=>{const e=graph.edges.get(preview||pin);pop.attr("display",e?.score?null:"none");if(!e?.score)return;const a=graph.nodes.get(e.a),b=graph.nodes.get(e.b);pop.attr("transform",`translate(${Math.min(w-171,Math.max(2,(a.px+b.px)/2))},${Math.min(h-44,Math.max(2,(a.py+b.py)/2-49))})`);pop.select(".pair").text(symbol(e.a)+" · "+symbol(e.b));pop.select(".value").text("STRING "+e.score+" / 1,000")};
  this.toggleScore=key=>{preview=null;pin=pin===key?null:key;updatePop()};
  lines.filter(e=>e.score).attr("tabindex",0).attr("role","button").attr("aria-label",e=>symbol(e.a)+" / "+symbol(e.b)+" STRING "+e.score).on("pointerenter focus",(_,e)=>{preview=e.key;updatePop()}).on("pointerleave blur",()=>{preview=null;updatePop()}).on("keydown",(ev,e)=>{if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();openEdge(e)}if(ev.key==="Escape"){pin=preview=null;updatePop()}});
  let progress=1,frameW=w,frameH=h;
  this.paint=()=>{const t=this.t,scale=Math.max(.84,Math.min(1.35,t.k**.30));
   verts.select(".glyph").attr("transform",scale===1?null:"scale("+scale+")");labels.style("font-size",scale===1?null:14*scale+"px");
   for(const n of ns){
    const x=t.applyX(n.x),y=t.applyY(n.y);
    n.px=progress<1?n.start[0]+progress*(x-n.start[0]):x;n.py=progress<1?n.start[1]+progress*(y-n.start[1]):y
   }
   
   const lit=hover&&(multi||!id)?new Set((id?branches:routes).filter(r=>r.path.includes(hover))):null;
   const near=!id&&lit?.size?new Set(Array.from(lit).flatMap(r=>r.path)):null;
   if(!id)verts.attr("opacity",n=>!near||near.has(n.id)?1:.18);
   
   lines.attr("data-em",e=>!lit?null:(e.a===hover||e.b===hover||e.rs.some(r=>lit.has(r)))?"on":"off");
   lines.selectAll("path").attr("d",e=>{const a=graph.nodes.get(e.a),b=graph.nodes.get(e.b),mid=(a.px+b.px)/2;return multi?`M${a.px},${a.py}C${mid},${a.py} ${mid},${b.py} ${b.px},${b.py}`:`M${a.px},${a.py}L${b.px},${b.py}`});
   verts.attr("transform",n=>`translate(${n.px},${n.py})`);
   const inFrame=n=>n.px>3&&n.px<frameW-3&&n.py>3&&n.py<frameH-3,visible=ns.filter(inFrame);
   const occupied=visible.filter(n=>!near||near.has(n.id)).map(n=>[n.px-n.r*1.5*scale-2,n.py-n.r*scale-2,n.px+n.r*1.5*scale+2,n.py+n.r*scale+2]);
   const rank=n=>n.labelRows?400:n.id===hover?300:near?.has(n.id)?230:active.has(n.id)?200:n.k==="c"?100+n.degree:n.degree;
   labels.attr("display","none");for(const n of visible.filter(n=>!near||near.has(n.id)).sort((a,b)=>rank(b)-rank(a)||a.id.localeCompare(b.id))){
    if(id&&chosen&&!active.has(n.id)&&!n.near&&n.id!==hover&&n.k!=="c"&&t.k<2.2)continue;
    const d=n.r*scale+5,L=n.len*scale,dx=n.px,dy=n.py;
    const edgeGap=Math.ceil(n.r*1.5*scale)+6,side=[[dx+edgeGap,dy+4],[dx-L-edgeGap,dy+4]],vertical=[[Math.max(3,dx-L/2),dy-d-1],[Math.max(3,dx-L/2),dy+d+11*scale]],options=n.endCaption?[[dx+18-L,dy-32],[dx+18-L,dy+38],...vertical]:n.labelLeft?[side[1],...vertical,side[0]]:((multi?n.k!=="d":active.has(n.id))?vertical.concat(side):side.concat(vertical)).concat([[dx+d+2,dy-d],[dx-L-d,dy+d+9]]);
    const lineH=17*scale,block=((n.labelRows?.length||1)-1)*lineH;
    for(const [tx,mid] of options){const ty=mid-block/2,box=[tx-2,ty-13*scale,tx+L+2,ty+block+5*scale];if(box[0]<1||box[1]<1||box[2]>frameW-1||box[3]>frameH-1||occupied.some(q=>box[0]<q[2]&&box[2]>q[0]&&box[1]<q[3]&&box[3]>q[1]))continue;
     d3.select(n.label).attr("x",tx).attr("y",ty).attr("display",null);n.spans?.attr("x",tx).attr("y",(_,i)=>ty+i*lineH);occupied.push(box);break}
   }updatePop()
  };
  // Keep the settled graph and its interactive elements while the boundary moves.
  this.resizeHeight=next=>{
   if(next===h)return;this.finishMotion?.();const previous=h;frameH=h=next;
   for(const n of ns)n.y=ns.length<=8?n.y+(h-previous)/2:35+(n.y-35)*(h-73)/(previous-73);
   g.attr("viewBox",`0 0 ${w} ${h}`).style("height",h+"px");this.paint()
  };
  const paths=chosen?[chosen]:branches,shared=previous&&id&&paths.length?ns.map(n=>n.id).filter(k=>previous.points.has(k)):[];
  if(shared.length){
   const dest=g.node().getBoundingClientRect(),dx=previous.rect.left-dest.left,dy=previous.rect.top-dest.top;
   // New endpoints branch from the nearest previously visible member of this chain.
   ns.forEach(n=>{
    const path=paths.find(r=>r.path.includes(n.id)&&r.path.some(k=>previous.points.has(k)))?.path||[],i=path.indexOf(n.id);
    const near=previous.points.has(n.id)?n.id:path.filter(k=>previous.points.has(k)).sort((a,b)=>Math.abs(path.indexOf(a)-i)-Math.abs(path.indexOf(b)-i))[0]||shared[0];
    const p=previous.points.get(near);n.start=[p[0]+dx,p[1]+dy];n.entering=!previous.points.has(n.id)
   });
   if(ns.some(n=>n.entering||Math.hypot(n.x-n.start[0],n.y-n.start[1])>1)){
    const split=g.node().closest(".split"),columns=getComputedStyle(split).gridTemplateColumns.split(" ").length>1;
    const enters=verts.filter(n=>n.entering),captions=labels.filter(n=>n.entering),newEdges=lines.filter(e=>graph.nodes.get(e.a).entering||graph.nodes.get(e.b).entering);
    let raf;document.body.classList.add("chain-moving");
    const frame=q=>{
     progress=d3.easeCubicInOut(q);frameW=w+(previous.rect.width-w)*(1-progress);frameH=h+(previous.rect.height-h)*(1-progress);
     if(columns)split.style.gridTemplateColumns=frameW+"px minmax(0,1fr)";
     g.style("width",frameW+"px").style("height",frameH+"px").attr("viewBox",`0 0 ${frameW} ${frameH}`);
     const fade=Math.min(1,Math.max(0,(q-.15)/.62));enters.attr("opacity",fade);captions.attr("opacity",fade);newEdges.attr("opacity",fade);
     this.paint()
    };
    this.finishMotion=()=>{
     cancelAnimationFrame(raf);this.finishMotion=null;progress=1;frameW=w;frameH=h;
     split.style.removeProperty("grid-template-columns");g.style("width",null).style("height",h+"px").attr("viewBox",`0 0 ${w} ${h}`);
     enters.attr("opacity",null);captions.attr("opacity",null);newEdges.attr("opacity",null);
     document.body.classList.remove("chain-moving");this.paint()
    };
    this.transform(this.goal,false);frame(0);
    const start=performance.now(),step=now=>{const q=Math.max(0,(now-start)/350);if(q>=1){this.finishMotion?.();return}frame(q);raf=requestAnimationFrame(step)};
    raf=requestAnimationFrame(step);return
   }
  }
  this.paint();if(last!==this.viewKey)this.transform(this.goal,false);
 }
}
