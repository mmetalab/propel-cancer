"use strict";
const cancers=Object.keys(db).sort(),indices=new Map(cancers.map(c=>[c,makeIndex(c,db[c])])),routes=[],byId=new Map(),registry=new Set();
const assoc=(map,id,r)=>{if(!map.has(id))map.set(id,[]);map.get(id).push(r)};
for(const [c,index] of indices){for(const id of index.nodes.keys())registry.add(id);
 for(const gene of Object.keys(db[c].cox))registry.add(uid("p",gene));
 for(const [j,r] of index.routes.entries()){r.c=c;r.i=db[c].publicRouteIds[j];routes.push(r);for(const id of r.path)assoc(byId,id,r)}}
const arrange=(a,b)=>Number(b.candidate)-Number(a.candidate)||Number(b.s==="PARP1"&&b.dr==="Theophylline")-Number(a.s==="PARP1"&&a.dr==="Theophylline")||a.c.localeCompare(b.c)||a.s.localeCompare(b.s)||a.dr.localeCompare(b.dr)||a.t.localeCompare(b.t);
routes.sort(arrange);for(const v of byId.values())v.sort(arrange);
const identified=new Set([...registry].filter(id=>["s","x"].includes(id[0])).map(symbol));const directory=[...registry].filter(id=>id[0]!=="p"||!identified.has(symbol(id)));
const byNum=new Map(routes.map(r=>[r.i,r])),map=new MapView($("map")),H=[];let state={id:null},current=null,currentPool=[],extra=[],recordSet=[],trialRows=[],currentIdx,selectedLine=null,expanded=false,detailMode=null;
const title=s=>'<h3>'+esc(s)+'</h3>',btn=(id,label=symbol(id))=>'<button class="entity" data-goto="'+esc(id)+'">'+entityIcon(id[0])+esc(label)+'</button>';
const pathButtons=r=>'<div class="path">'+r.path.map(id=>btn(id)).join('<span aria-hidden="true">›</span>')+'</div>';
const scientific=(name,body,right="")=>'<section class="result"><div class="sectionhead">'+title(name)+right+'</div>'+body+'</section>';
const subhead=(k,name)=>entityIcon(k)+'<h2>'+esc(name)+'</h2>';
const profiles=loadJson("profiles");
const drugClasses=new Map(Object.entries({
 "Angiotensin II receptor blocker":["Candesartan","Irbesartan","Losartan","Valsartan"],
 "Nonsteroidal anti-inflammatory drug":["Ibuprofen","Diclofenac","Indomethacin","Ketoprofen"],
 "Glucocorticoid":["Hydrocortisone","Beclomethasone Dipropionate","Fluticasone Propionate","Mometasone","Prednisolone","Prednisone"],
 "Calcium channel blocker":["Amlodipine","Nifedipine","Diltiazem"],"Selective serotonin reuptake inhibitor":["Fluoxetine","Paroxetine"],
 "Muscarinic receptor antagonist":["Solifenacin","Tolterodine"],"Methylxanthine bronchodilator":["Theophylline"],
 "Tricyclic antidepressant":["Amitriptyline"],"Benzodiazepine":["Diazepam"],"Analgesic and antipyretic":["Acetaminophen"],
 "Thiopurine immunosuppressant":["Azathioprine"],"Selective beta-1 blocker":["Bisoprolol"],"H2 receptor antagonist":["Ranitidine"],
 "Omega-3 fatty acid mixture":["Fish Oil"],"Peptide hormone":["Insulin"],"Amino sugar":["Glucosamine"]
}).flatMap(([c,names])=>names.map(n=>[n,c])));
const sourceLink=(url,label)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener">'+esc(label)+'</a>';
const shortEv=ev=>!ev?"":ev.includes("Dual")?"Dual (plasma + genetic)":ev.includes("Genetic")?"Genetic (MR/coloc)":"External plasma";
const routeTag=direct=>'<span class="pt-badge '+(direct?"direct":"ppi")+'">'+(direct?"Direct":"PPI")+'</span>';
function targetCell(rows,isDirect,link){
 return [true,false].map(direct=>{
  const links=rows.filter(row=>isDirect(row)===direct).map(link);
  return links.length?'<div class="chain-target-cell">'+routeTag(direct)+'<span>'+links.join(", ")+'</span></div>':"";
 }).join("");
}
function profile(id,c){
 const g=symbol(id),k=id[0];if(k==="c")return "";
 if(k==="d"){
  const v=vis.compounds[g]||{},p=profiles.drugs[g]||{},links=[];
  if(/^CHEMBL\d+$/.test(v.chembl))links.push(sourceLink("https://www.ebi.ac.uk/chembl/explore/compound/"+v.chembl,v.chembl));
  if(/^DB\d+$/.test(v.drugbank))links.push(sourceLink("https://go.drugbank.com/drugs/"+v.drugbank,v.drugbank));
  return '<section class="entity-profile drug-profile" aria-label="Drug profile"><div><p class="profile-name">'+esc(drugClasses.get(g)||p.category||p.name||g)+'</p><p class="profile-note">'+esc(p.note)+'</p><div class="profile-meta">'+links.join("")+'</div>'+
   (p.smiles?'<dl class="smiles"><dt>SMILES</dt><dd><code>'+esc(p.smiles)+'</code></dd></dl>':'')+'</div>'+
   (v.svg?'<img class="compound-drawing" alt="'+esc(g)+' molecular structure" src="'+esc(v.svg)+'">':'')+'</section>'
 }
 const p=profiles.proteins[g]||{},annotation=p.note||(p.activities?.length?"Annotated molecular functions: "+p.activities.join("; ")+".":"");
 const identity=p.acc?sourceLink("https://www.uniprot.org/uniprotkb/"+p.acc+"/entry","UniProt "+p.acc):"";
 return '<section class="entity-profile" aria-label="Protein profile"><p class="profile-name">'+esc(p.name||g)+(identity?' <span class="accession">'+identity+'</span>':'')+'</p>'+
  (annotation?'<p class="profile-note">'+esc(annotation)+'</p>':'')+(p.locations?.length?'<p class="profile-location">Cellular locations: '+esc(p.locations.join("; "))+'</p>':'')+'</section>'
}
function readLocation(){const v=new URLSearchParams(location.hash.slice(1)),id=v.get("focus"),c=v.get("c"),r=Number(v.get("route"));return {seed:v.get("seed"),via:v.get("via"),id:registry.has(id)?id:null,c:cancers.includes(c)?c:null,r:v.has("route")&&byNum.has(r)?r:null,hub:v.get("scope")==="entity",local:v.get("scope")==="disease",dir:["c","s","x","d"].includes(v.get("group"))?v.get("group"):null}}
function navigate(s,remember=true){if(remember)ptShow("atlas");if(remember)H.push({...state});state=s;detailMode=null;expanded=false;selectedLine=null;$("search").value="";$("matches").hidden=true;
 const q=new URLSearchParams();if(s.seed)q.set("seed",s.seed);if(s.via)q.set("via",s.via);if(s.id)q.set("focus",s.id);if(s.c)q.set("c",s.c);if(s.r!=null)q.set("route",s.r);if(s.dir)q.set("group",s.dir);if(s.local)q.set("scope","disease");$("plot").scrollTo(0,0);
 if(s.hub)q.set("scope","entity");
 if(remember)history.pushState({}, "",q.size?"#"+q:"#page=atlas");ptRemember();render();$("inspector").querySelector(".result-body").scrollTop=0}
const hubCache=new Map();
function entityNetwork(id){
 if(hubCache.has(id))return hubCache.get(id);
 const name=symbol(id),protein=id[0]!=="d",ids=protein?["s","x","p"].map(k=>uid(k,name)):[id];
 const paths=[...new Set(ids.flatMap(k=>byId.get(k)||[]))].sort(arrange);
 const cs=new Set(paths.map(r=>r.c)),extra=[],cohort=[];
 if(protein)for(const c of cancers){
  const hasPlasma=plasmaRows(c,name).length>0,hasTissue=!!vis.tissue[c]?.[name]?.length;
  if(hasPlasma||hasTissue){cs.add(c);cohort.push(c);
   if(!paths.some(r=>r.c===c&&r.path[1]===id))extra.push({a:uid("c",c),b:id,type:hasPlasma?"cohort":"tissue",c})
  }
  if(!paths.length){
   const idx=indices.get(c),ppi=(idx.adj.get(id)||[]).filter(e=>e.type==="ppi");
   if(ppi.length){cs.add(c);for(const e of ppi){extra.push({...e,c});const rootEdge=idx.edges.get(edgeKey(idx.root,e.a));if(rootEdge)extra.push({...rootEdge,c})}}
  }
 }
 const data={paths,extra,contexts:[...cs],cohort};hubCache.set(id,data);return data
}
function inspectHere(id){
 detailMode=id;chartPanel();$("inspector").querySelector(".result-body").scrollTop=0;
 document.querySelectorAll("#map .vertex").forEach(n=>n.classList.toggle("inspected",n.dataset.id===id));
}
function activate(id,fromMap=false){
 if(fromMap&&state.c&&state.id?.[0]==="s"&&id[0]==="x"&&!entityNetwork(id).paths.some(r=>r.s===symbol(state.id))){inspectHere(id);return}
 if(fromMap&&id===state.id){if(id[0]==="c"){navigate({id:null});return}if(detailMode){detailMode=null;chartPanel()}return}
 if(id[0]==="c"){navigate({id,c:symbol(id)});return}
 const hub=entityNetwork(id),c=fromMap&&hub.contexts.includes(state.c)?state.c:hub.contexts[0];
 navigate({id,c,hub:true})
}
function routeSelect(i,node){const r=byNum.get(+i);if(!r)return;activate(node&&r.path.includes(node)?node:r.path[1],true)}
function listing(k,ids){const options=ids||directory.filter(id=>id[0]===k).sort((a,b)=>(byId.get(b)?.length||0)-(byId.get(a)?.length||0)||a.localeCompare(b));
 return '<div class="dirlist">'+options.map(id=>btn(id)).join("")+'</div>'}
function paired(id){if(!id||!["s","x","p"].includes(id[0]))return [];const result=[];for(const [c,ind] of indices){if(ind.adj.get(id)?.some(e=>e.type==="ppi")||eligible(db[c].cox[symbol(id)])||vis.tissue[c]?.[symbol(id)])result.push(c)}return result}
function cover(){return atlasStart()}
function tissue(c,g){const sets=vis.tissue[c]?.[g];return sets?.length?scientific("Tissue protein abundance",'<div class="evidence-plot" data-plot="tissue"></div>','<a target="_blank" rel="noopener" href="'+esc(sets[0].src)+'">CPTAC</a>'):""}
function plasmaRows(c,g){const rows=[],a=aft[c]?.[g],co=db[c]?.cox[g];if(eligible(co))rows.push(["Cox HR",co,RED]);if(a?.[8]==="converged"&&eligible(a))rows.push(["AFT TR",a,BLUE]);return rows}
const significantTrial=t=>eligible(t.slice(2,6))&&t[2]<1&&Number.isFinite(t[5])&&t[5]>=0&&t[5]<.05;
function drawDrug(c,name){
 const list=(state.hub?cancers:[c]).flatMap(c=>(db[c]?.trials||[]).filter(t=>t[0]===name&&significantTrial(t)).map(t=>({c,t})))
  .sort((a,b)=>a.c.localeCompare(b.c)||a.t[1].localeCompare(b.t[1]));
 trialRows=list.map(x=>x.t);if(!list.length)return "";
 return '<div class="clinical-head">Active-comparator analyses <span>PSM &middot; nominal P &lt; 0.05</span></div><div class="clinical-list" '+(list.length>1?'data-scroll tabindex="0" role="region" aria-label="Active-comparator analyses with nominal PSM P below 0.05"':'')+'>'+list.map(({c,t:tr},i)=>'<section class="drug-result" data-cancer="'+esc(c)+'" data-comparator="'+esc(tr[1])+'" aria-label="'+esc(c+": "+name+" vs "+tr[1])+'">'+title(c+" · "+name+" vs "+tr[1])+'<div class="evidence-plot drug-forest" data-plot="drug" data-row="'+i+'"></div>'+events(tr)+'</section>').join("")+'</div>'
}
function diseaseResults(c,pool){
 if(!pool.length)return (extra.length?scientific("Proteins in the network",'<div class="dirlist">'+extra.map(e=>btn(e.b)).join("")+'</div>'):"")+rankedLinks(c);
 const link=(r,id)=>'<button data-route="'+r.i+'" data-node="'+esc(id)+'">'+esc(symbol(id))+'</button>';
 const rows=[...d3.group(pool,r=>JSON.stringify([r.s,r.dr])).values()].map(rs=>{
  const r=rs[0],ch=r.chain,vaeBonf=r.rows[0]?.[6];
  const targets=targetCell(rs,r=>r.s===r.t,q=>link(q,q.t===q.s?q.path[1]:q.path[2]));
  const ev=ch?shortEv(ch[5]):"",comp=ch?ch[2]:"",dbs=ch?ch[6].replaceAll("OpenTargets","Open Targets"):"";
  return '<tr><td>'+link(r,r.path[1])+(ev?'<small class="chain-sub">'+esc(ev)+'</small>':'')+'</td><td>'+targets+(dbs?'<small class="chain-sub">'+esc(dbs)+'</small>':'')+'</td><td>'+link(r,uid("d",r.dr))+(comp?'<small class="chain-sub">vs '+esc(comp)+'</small>':'')+'</td><td class="num-col">'+(Number.isFinite(vaeBonf)?esc(chartP(vaeBonf)):"—")+'</td></tr>';
 }).join("");
 return '<div class="chainlist" role="region" tabindex="0" aria-label="'+esc(c)+' candidate chains"><table><thead><tr><th>Seed protein</th><th>Drug target &amp; route</th><th>Candidate drug</th><th class="num-col" title="Bonferroni-adjusted VAE in silico perturbation P value">VAE <i>P</i></th></tr></thead><tbody>'+rows+'</tbody></table></div>'
}
function chainEvidence(id,c){
 const k=id[0],g=symbol(id);if(k==="c")return "";
 const rel=currentPool.filter(r=>r.c===c&&(r.s===g||r.t===g||r.dr===g));
 if(!rel.length)return "";
 const groups=[...d3.group(rel,r=>JSON.stringify([r.s,r.dr,r.s===r.t])).values()];
 const items=groups.map(rs=>{
  const r=rs[0],ch=r.chain,direct=r.s===r.t,vaeRaw=r.rows[0]?.[5],vaeBonf=r.rows[0]?.[6];
  const targets=rs.map(q=>btn(q.s===q.t?q.path[1]:q.path[2])).join(", ");
  const meta=[];
  if(Number.isFinite(vaeBonf))meta.push('<span><b>VAE perturbation:</b> Bonf. <i>P</i> '+(vaeBonf===0?'':'= ')+esc(chartP(vaeBonf))+(Number.isFinite(vaeRaw)?' (raw '+esc(chartP(vaeRaw))+')':'')+'</span>');
  if(ch?.[5])meta.push('<span><b>Prioritization:</b> '+esc(shortEv(ch[5]))+'</span>');
  if(ch?.[6])meta.push('<span><b>Target DB:</b> '+esc(ch[6].replaceAll("OpenTargets","Open Targets"))+'</span>');
  if(ch?.[2])meta.push('<span><b>Comparator:</b> '+esc(ch[2])+'</span>');
  return '<div class="chain-card"><div class="chain-card-path">'+btn(r.path[1])+'<span aria-hidden="true">›</span>'+(!direct?targets+'<span aria-hidden="true">›</span>':'')+btn(uid("d",r.dr))+routeTag(direct)+'</div><div class="chain-card-meta">'+meta.join(" &middot; ")+'</div></div>';
 }).join("");
 return scientific("Perturbation & target-chain provenance",'<div class="chain-cards">'+items+'</div>','<span>'+rel.length+(rel.length===1?' route':' routes')+' in '+esc(c)+'</span>');
}
function chartPanel(){const id=detailMode||state.id,c=state.c,r=detailMode?null:current,k=id[0],g=symbol(id);
 trialRows=[];let html='<div class="entityheading">'+subhead(k,g)+'</div>';
 if(k!=="c"&&k!=="d"&&ovData[c]?.top.some(e=>e.g===g))html=html.slice(0,-6)+'<a class="ov-link" href="'+ovHash(c,g)+'">Protein trajectories '+ovIcon("arrow-right")+'</a></div>';
 html+=profile(id,c);
 if(state.hub&&!detailMode&&k!=="d"){
  const options=entityNetwork(id).contexts;
  if(options.length)html+='<label class="result-context">Cancer type '+(options.length===1?esc(options[0]):'<select id="resultDisease">'+options.map(n=>'<option'+(n===c?' selected':'')+'>'+esc(n)+'</option>').join("")+'</select>')+'</label>'
 }
 if(k==="c"){html+=diseaseSummary(c)+diseaseResults(c,currentPool)}
 else if(k!=="d"){
  const panels=[plasmaRows(c,g).length?scientific("Plasma protein associations (per SD)",'<div class="evidence-plot" data-plot="plasma"></div>'):"",tissue(c,g)].filter(Boolean);
  if(panels.length)html+='<div class="pairedcharts" data-count="'+panels.length+'">'+panels.join("")+'</div>';
  html+=chainEvidence(id,c);
 }else{
  html+=chainEvidence(id,c);
 }
 $("detail").innerHTML=html;$("lower").innerHTML=k==="d"?drawDrug(c,g):"";
 if($("resultDisease"))$("resultDisease").onchange=e=>switchEvidence(e.target.value);
 sizeEvidence();renderLiterature(r,id,c,detailMode?[]:state.hub&&k!=="d"?currentPool.filter(q=>q.c===c):currentPool);
}
function switchEvidence(c){
 if(!state.hub||!entityNetwork(state.id).contexts.includes(c))return;
 state.c=c;currentIdx=indices.get(c);const q=new URLSearchParams(location.hash.slice(1));q.set("c",c);history.replaceState({},"","#"+q);ptRemember();
 chartPanel();$("resultDisease")?.focus({preventScroll:true})
}
function sizeEvidence(){
 const panel=$("inspector"),body=panel.querySelector(".result-body"),plots=[...body.querySelectorAll(".evidence-plot")];
 if(panel.hidden||!plots.length)return;
 const split=panel.parentElement,side=getComputedStyle(split).gridTemplateColumns.split(" ").length>1;
 const fit=split.hasAttribute("data-work-height")&&side,available=fit?parseFloat(split.style.getPropertyValue("--work-height"))||0:0;
 const widths=plots.map(e=>e.getBoundingClientRect().width),width=Math.min(...widths);if(width<1)return;
 const pair=plots[0].closest(".pairedcharts"),stacked=plots.length>1&&(!pair||getComputedStyle(pair).gridTemplateColumns.split(" ").length===1);
 const scrolling=!pair&&plots.length>1;
 const baseFont=parseFloat(getComputedStyle(body).getPropertyValue("--atlas-text"));
 if(!split.hasAttribute("data-sized"))body.dataset.nativeWidth=panel.clientWidth;
 if(!fit)body.dataset.nativeHeight=split.offsetHeight;
 const dw=split.hasAttribute("data-sized")?panel.clientWidth-Number(body.dataset.nativeWidth||panel.clientWidth):0;
 const dh=fit?available-Number(body.dataset.nativeHeight||available):0;
 const font=Math.min(17,Math.max(14,baseFont+dw*.004+dh*.004));
 body.style.setProperty("--evidence-font",font.toFixed(2)+"px");
 const heights=plots.map(e=>e.querySelector("svg")?.getBoundingClientRect().height||0),cs=getComputedStyle(panel);
 const overhead=body.getBoundingClientRect().height-(scrolling?body.querySelector(".clinical-list").clientHeight:stacked?d3.sum(heights):Math.max(...heights))+parseFloat(cs.paddingTop)+parseFloat(cs.paddingBottom);
 const perPlot=(available-overhead)/(stacked?plots.length:1);
 const c=state.c,g=symbol(detailMode||state.id);
 if(scrolling)body.querySelector(".clinical-list").style.setProperty("--list-height",fit?Math.max(224,Math.min(480,available-overhead))+"px":"clamp(228px,36vh,310px)");
 split.style.setProperty("--reading-floor",Math.ceil(overhead+(scrolling?224:150*(stacked?plots.length:1))+2)+"px");
 plots.forEach((el,i)=>{
  const kind=el.dataset.plot,w=widths[i],base=Math.max(174,Math.min(kind==="tissue"&&stacked?225:210,w*.42,innerHeight*.30));
  const h=Math.round(scrolling?Math.min(base,178):fit?Math.max(150,Math.min(perPlot,w*.75,385)):base);
  const viewW=Math.max(254,Math.round(w*12/font)),viewH=h*viewW/w;
  const key=[viewW,viewH,font.toFixed(2),w.toFixed(1)].join(":");if(el.dataset.geometry===key)return;
  el.dataset.geometry=key;el.style.setProperty("--chart-height",h+"px");el.style.setProperty("--chart-text",Math.min(12,font*viewW/w)+"px");
  const tr=trialRows[+el.dataset.row];
  el.innerHTML=kind==="tissue"?boxes(vis.tissue[c][g],viewW,viewH):forest(kind==="plasma"?plasmaRows(c,g):[["PSM",tr.slice(2,6),RED],["Indication-adjusted",tr.slice(6,10),BLUE]],viewW,viewH,kind==="drug"?"HR (95% CI)":"Estimate (95% CI)");
 })
}
const chartResize=new ResizeObserver(sizeEvidence);
for(const el of [$("inspector"),document.querySelector(".network"),$("inspector").querySelector(".result-body")])chartResize.observe(el);
function pickEdge(e){
 if(state.hub&&e.a[0]==="c"&&symbol(e.b)===symbol(state.id)){switchEvidence(symbol(e.a));return}
 if(state.hub&&e.type==="ppi"){map.toggleScore?.(e.key);return}
 if(state.hub&&e.type==="mapping"){activate(e.b,true);return}
 if(e.type==="ppi"&&!e.rs.length){if(e.score)map.toggleScore?.(e.key);return}
 const rr=e.rs.find(r=>r.c===state.c)||e.rs[0];
 if(e.type==="ppi"&&rr){navigate({id:e.b,c:rr.c,seed:symbol(e.a)});map.toggleScore?.(e.key);return}
 if(e.type==="mapping"&&rr){
  const seed=state.id?.[0]==="s"?symbol(state.id):state.seed;
  navigate({id:e.b,c:rr.c,seed:e.a[0]==="s"?symbol(e.a):seed,via:e.a[0]==="x"?symbol(e.a):null});return
 }
 if(!rr&&e.score){selectedLine=indices.get(state.c)?.edges.get(e.key)||e;focus();return}
 activate(e.b,true)
}
function showGlobal(){
 map.redraw=()=>map.draw(null,null,[],activate,pickEdge,null);map.redraw();stopLiterature();
 $("lower").innerHTML="";$("detail").innerHTML=cover();
 $("context").innerHTML=state.dir?'<div class="directory">'+title(plural[state.dir])+listing(state.dir)+'</div>':'';
 if(state.dir)$("context").scrollIntoView({block:"nearest"});recordSet=routes;
}
function focus(){
 const id=state.id,all=byId.get(id)||[],prefer=byNum.get(state.r);
 if(state.hub&&id[0]!=="c"){
  const hub=entityNetwork(id);if(!hub.contexts.includes(state.c))state.c=hub.contexts[0]||cancers[0];
  currentIdx=indices.get(state.c);currentPool=recordSet=hub.paths;extra=hub.extra;current=null;
  $("context").replaceChildren();document.body.dataset.branches=currentPool.length>1?"many":"none";chartPanel();
  map.redraw=()=>map.draw(id,null,extra,k=>activate(k,true),pickEdge,null,currentPool,true);map.redraw();return
 }
 if(id[0]==="c")state.c=symbol(id);else if(!state.c)state.c=prefer?.c||all[0]?.c||paired(id)[0]||cancers[0];
 const c=state.c;currentIdx=indices.get(c);const pool=all.filter(r=>r.c===c);currentPool=pool.filter(r=>(!state.seed||r.s===state.seed)&&(!state.via||r.t===state.via));
 current=id[0]==="c"?null:currentPool.length===1?currentPool[0]:id[0]==="d"&&currentPool.includes(prefer)?prefer:null;
 const branches=!current?currentPool:[];document.body.dataset.branches=branches.length>1?"many":"none";
 extra=[];if(!current&&!branches.length){
  if(id[0]==="p")currentIdx.measured(symbol(id));
  const source=currentIdx.adj.get(id)||[];const seeds=new Set(currentPool.map(r=>r.path[1]));extra=(id[0]==="c"&&seeds.size?source.filter(e=>seeds.has(e.b)):source).slice().sort((a,b)=>(b.score||0)-(a.score||0)).slice(0,id[0]==="c"&&seeds.size?undefined:expanded?40:8);
  const root=currentIdx.root,parents=id[0]==="x"?extra.filter(e=>e.type==="ppi").map(e=>e.a):[id];
  for(const s of parents){const edge=currentIdx.edges.get(edgeKey(root,s));if(edge&&!extra.includes(edge))extra.unshift(edge)}
  if(!extra.length&&eligible(db[c].cox[symbol(id)]))extra=[{a:root,b:id,type:"cohort"}]
 }
 $("context").innerHTML=!current&&!branches.length&&!currentPool.length&&extra.length>=8?'<div class="contextrow"><button id="expand">'+(expanded?"Fewer neighbours":"More neighbours")+'</button></div>':"";
 if($("expand"))$("expand").onclick=()=>{expanded=!expanded;focus()};recordSet=current?[current]:currentPool;chartPanel();
 map.redraw=()=>map.draw(id,current||(branches.length===1?branches[0]:null),extra,k=>activate(k,true),pickEdge,selectedLine,branches);map.redraw();
}
function render(){$("matches").hidden=true;$("downloads").hidden=true;current=null;currentPool=[];extra=[];
 map.captureNavigation();map.sizer.sizes.clear();const split=$("inspector").parentElement;
 split.removeAttribute("data-work-height");split.style.removeProperty("--work-height");split.style.removeProperty("--reading-floor");resetColumns();
 $("inspector").hidden=false;$("inspector").querySelector(".result-body").style.removeProperty("--evidence-font");delete document.body.dataset.branches;document.body.dataset.entity=state.id?.[0]||"all";
 if(state.id)focus();else showGlobal();$("diseasePick").value=state.id&&!state.hub?state.c:"";$("networkHome").hidden=!state.id;
}
function search(){const q=$("search").value.toLowerCase().trim();if(!q){searchStarts();return}
 const rank=id=>symbol(id).toLowerCase()===q?0:symbol(id).toLowerCase().startsWith(q)?1:2;
 const m=directory.filter(id=>symbol(id).toLowerCase().includes(q)).sort((a,b)=>rank(a)-rank(b)||(byId.get(b)?.length||0)-(byId.get(a)?.length||0)||a.localeCompare(b)).slice(0,18);
 if(!m.length&&q.length>=4){const variants=new Set(Array.from({length:q.length-1},(_,i)=>q.slice(0,i)+q[i+1]+q[i]+q.slice(i+2)));m.push(...directory.filter(id=>variants.has(symbol(id).toLowerCase())).slice(0,8))}
 $("matches").innerHTML=m.map(id=>'<button data-goto="'+esc(id)+'">'+entityIcon(id[0])+'<b>'+esc(symbol(id))+'</b><small>'+role(id[0])+'</small></button>').join("")||'<p>No matching records</p>';$("matches").hidden=false}
function save(type){let rows;if(type==="routes")rows=[["Disease","Seed protein","Mapped target","Drug","Route","VAE perturbation P","VAE Bonferroni P","Orthogonal evidence","Target databases","Active comparator","Final candidate"],...recordSet.map(r=>[r.c,r.s,r.t,r.dr,r.s===r.t?"Direct":"PPI-expanded",r.rows[0]?.[5]??"",r.rows[0]?.[6]??"",r.chain?.[5]??"",r.chain?.[6]??"",r.chain?.[2]??"",r.candidate?"Yes":"No"])];
 else if(type==="links"){const seen=new Set(),out=[];function add(c,a,b,score){const key=JSON.stringify([c,a,b]);if(!seen.has(key)){seen.add(key);out.push([c,symbol(a),role(a[0]),symbol(b),role(b[0]),score])}}for(const r of recordSet)r.path.slice(1).forEach((b,i)=>add(r.c,r.path[i],b,indices.get(r.c).edges.get(edgeKey(r.path[i],b))?.score));for(const e of extra)add(e.c||state.c,e.a,e.b,e.score);rows=[["Disease","Source","Role","Target","Role","STRING combined score"],...out]}
 else if(type==="models"){const protein=state.hub&&state.id[0]!=="d"?symbol(state.id):null;rows=[["Disease","Protein","Model","Estimate","Lower","Upper","P","BH FDR"]];for(const c of protein?entityNetwork(state.id).contexts:state.id?[state.c]:cancers)for(const g of protein?[protein]:Object.keys(db[c].cox)){const v=db[c].cox[g],a=aft[c]?.[g];if(eligible(v))rows.push([c,g,"Cox M3",...v.slice(0,5)]);if(a?.[8]==="converged"&&eligible(a))rows.push([c,g,"AFT M3",...a.slice(0,5)])}}
 else rows=[["Disease","Drug","Comparator","PSM HR","Lower","Upper","P","Indication-adjusted HR","Lower","Upper","P","Drug matches","Drug events","Comparator matches","Comparator events","Max absolute SMD","Drug users","Comparator users"],...(state.hub||!state.id?cancers:[state.c]).flatMap(c=>db[c].trials.filter(t=>significantTrial(t)&&(state.id?.[0]!=="d"||t[0]===symbol(state.id))).map(t=>[c,...t]))];
 const u=URL.createObjectURL(new Blob(["\ufeff"+rows.map(r=>r.map(v=>'"'+String(v??"").replaceAll('"','""')+'"').join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=u;a.download="PROPEL_"+type+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(u),500)
}
const overviewButton=document.createElement("button");overviewButton.id="networkHome";overviewButton.hidden=true;overviewButton.innerHTML=icon("network")+"Full network";overviewButton.title="Return to the full network";document.querySelector(".diseasepick").before(overviewButton);
const estimateKey=document.createElement("span");estimateKey.id="estimateKey";estimateKey.hidden=true;estimateKey.innerHTML='<i></i>Protein measurement';document.querySelector(".legend").append(estimateKey);
$("home").onclick=$("networkHome").onclick=()=>navigate({id:null});$("search").oninput=search;$("search").onkeydown=e=>{if(e.key==="Escape")$("matches").hidden=true;else if(e.key==="ArrowDown")$("matches").querySelector("button")?.focus();else if(e.key==="Enter"&&!$("matches").hidden)$("matches").querySelector("button")?.click()};
$("minus").onclick=()=>map.zoomBy(1/1.23);$("plus").onclick=()=>map.zoomBy(1.23);$("fit").onclick=()=>map.fit();
$("diseasePick").innerHTML='<option value="">All cancer types</option>'+cancers.map(c=>'<option>'+esc(c)+'</option>').join("");$("diseasePick").onchange=e=>e.target.value?activate(uid("c",e.target.value)):navigate({id:null});
$("repack").onclick=()=>map.autoArrange();
$("downloads").innerHTML=Object.entries({routes:"Drug–target mappings",links:"Network connections",models:"Protein association estimates",comparisons:"Active-comparator results"}).map(([k,v])=>'<button data-save="'+k+'">'+v+'</button>').join("");$("exportgraph").onclick=()=>$("downloads").hidden=!$("downloads").hidden;
document.addEventListener("click",e=>{const b=e.target.closest("button");if(!e.target.closest(".search"))$("matches").hidden=true;if(!e.target.closest(".download"))$("downloads").hidden=true;if(!b)return;
 if(b.dataset.comparison){const rr=byNum.get(+b.dataset.comparison);navigate({id:uid("d",rr.dr),c:rr.c,r:rr.i,local:true});[...$("lower").children].find(el=>el.dataset.comparator===b.dataset.comparator)?.scrollIntoView({block:"nearest"})}
 else if(b.dataset.goto)activate(b.dataset.goto);else if(b.hasAttribute("data-home"))navigate({id:null});else if(b.hasAttribute("data-route"))routeSelect(b.dataset.route,b.dataset.node);else if(b.dataset.save){save(b.dataset.save);$("downloads").hidden=true}});
const wide=document.createElement("button");wide.id="wide";wide.className="icon";wide.title="Expand network view";wide.setAttribute("aria-label","Expand network view");wide.innerHTML='<svg><use href="#i-maximize"/></svg>';$("exportgraph").before(wide);
function toggleWide(){const on=document.body.classList.toggle("wide");wide.setAttribute("aria-pressed",String(on));wide.title=on?"Restore layout":"Expand network view";wide.setAttribute("aria-label",wide.title);map.redraw?.()}
wide.onclick=toggleWide;document.addEventListener("keydown",e=>{if(e.key==="Escape"&&document.body.classList.contains("wide"))toggleWide()});
function enableColumnResize(){
 const bar=$("panelDivider"),split=bar.closest(".split"),net=split.querySelector(".network");
 const min=300,rightReserve=404;
 let drag=null,ratio=null;
 function apply(value){
  ratio=value;
  if(value===null){delete split.dataset.sized;split.style.removeProperty("--network-width");return}
  split.dataset.sized="";split.style.setProperty("--network-width",value*100+"%")
 }
 const setPixels=n=>{const w=split.clientWidth;apply(Math.max(min,Math.min(w-rightReserve,n))/w)};
 function sync(){
  if(!bar.getClientRects().length)return;
  const w=split.clientWidth,n=net.getBoundingClientRect().width,pct=x=>Math.round(100*x/w);
  bar.setAttribute("aria-valuemin",pct(min));bar.setAttribute("aria-valuemax",pct(w-rightReserve));bar.setAttribute("aria-valuenow",pct(n));
  bar.setAttribute("aria-valuetext",pct(n)+"% network width")
 }
 function reset(){map.finishMotion?.();apply(null);sync()}
 new ResizeObserver(sync).observe(net);
 bar.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;map.finishMotion?.();
  drag={id:e.pointerId,x:e.clientX,width:net.getBoundingClientRect().width};map.resizingColumns=true;
  bar.setPointerCapture(e.pointerId);bar.classList.add("dragging")
 };
 bar.onpointermove=e=>{if(drag?.id===e.pointerId)setPixels(drag.width+e.clientX-drag.x)};
 bar.onlostpointercapture=()=>{
  if(!drag)return;drag=null;map.resizingColumns=false;bar.classList.remove("dragging");sync();
  if(map.width!==Math.round(net.getBoundingClientRect().width))map.redraw?.()
 };
 bar.ondblclick=reset;
 bar.onkeydown=e=>{
  if(e.key==="Enter"){e.preventDefault();reset();return}
  const step=e.shiftKey?64:16,n=net.getBoundingClientRect().width;
  const width={ArrowLeft:n-step,ArrowRight:n+step,Home:min,End:split.clientWidth-rightReserve}[e.key];
  if(width!==undefined){e.preventDefault();map.finishMotion?.();setPixels(width);sync()}
 }
 return ()=>apply(null)
}
const resetColumns=enableColumnResize();
const ptViews=["home","overview","atlas","about"];
const ptTitles={home:document.getElementById("pt-home-title").textContent,atlas:"Evidence atlas",overview:"Cancer overview",about:"About"};
let ptView=null,ptLastAtlas="#page=atlas";
