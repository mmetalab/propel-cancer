function ptRemember(){
  ptLastAtlas=location.hash||"#page=atlas";
  document.querySelector('[data-nav="atlas"]').href=ptLastAtlas;
}
function ptShow(page){
  if(ptView===page)return;
  if(ptView==="atlas"&&document.body.classList.contains("wide"))toggleWide();
  if(ptView==="atlas")stopLiterature();
  ptView=page;
  placeSearch(page);
  document.body.dataset.page=page;
  $("atlas-workbench").hidden=page!=="atlas";
  $("pt-pages").hidden=page==="atlas";
  document.querySelectorAll(".pt-page").forEach(el=>el.hidden=el.id!=="pt-"+page);
  document.querySelectorAll(".pt-nav a").forEach(a=>{
    if(a.dataset.nav===page)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");
  });
  $("matches").hidden=true;$("downloads").hidden=true;
  if(page!=="atlas")$("search").value="";
  document.title="PROPEL Cancer | "+ptTitles[page];
  window.scrollTo(0,0);
}
function ptRoute(){
  if(viewer.open)viewer.close();
  const q=new URLSearchParams(location.hash.slice(1)),p=q.get("page");
  const page=p==="docs"||p==="guide"?"about":ptViews.includes(p)?p:q.has("focus")||q.has("route")?"atlas":"home";
  ptShow(page);
  if(page==="home"){
    ptBrowse(q.get("browse"));
    if(!q.has("browse"))window.scrollTo(0,0);
  }
  if(page==="atlas"){
    map.width=$("map").getBoundingClientRect().width;
    navigate(readLocation(),false);
  }else if(page==="overview"){drawOverview(q)}else if(page==="about"){
    const chapters=[...document.querySelectorAll("[data-chapter]")];
    const topic=chapters.some(el=>el.dataset.chapter===q.get("topic"))?q.get("topic"):p==="guide"||p==="docs"?"walkthrough":"sources";
    chapters.forEach(el=>el.hidden=el.dataset.chapter!==topic);
    document.querySelectorAll("[data-topic]").forEach(a=>{
      if(a.dataset.topic===topic)a.setAttribute("aria-current","true");else a.removeAttribute("aria-current");
    });
  }
}
const ptTabs=[...document.querySelectorAll("[data-browse]")];
const ptNames={
  cancers:["Cancer types",""],
  proteins:["Plasma proteins","Filter by gene symbol"],
  chains:["Candidate chains","Filter by cancer, protein, target, drug or comparator"],
  drugs:["Candidate drugs","Filter by drug name"]
};
const matchedEstimate=t=>t[2].toFixed(2)+" ("+t[3].toFixed(2)+"–"+t[4].toFixed(2)+")";
const ptData={
  cancers:cancers,
  proteins:[...new Set(cancers.flatMap(c=>Object.keys(db[c].cox)))].sort(),
  chains:cancers.flatMap(c=>db[c].chains.map(([seed,drug,comp,rtype,targets,ev,dbs])=>{
    const direct=rtype.includes("Original"),ppi=rtype.includes("PPI");
    const mRow=db[c].mapping.find(m=>m[0]===seed&&m[3]===drug);
    const comps=comp.split("; ").map(s=>s.trim());
    const tRows=db[c].trials.filter(t=>t[0]===drug&&comps.includes(t[1])).sort((a,b)=>a[5]-b[5]);
    const tr=tRows[0];
    return {c,seed,drug,comp:tRows.map(t=>t[1]).join("; "),direct,ppi,routeLabel:(direct?"Direct ":"")+rtype,targets:targets.split("; "),ev:shortEv(ev),dbs:dbs.replaceAll("OpenTargets","Open Targets"),vaeP:mRow?.[6],hr:tr?matchedEstimate(tr):"—",allHR:tRows.map(t=>t[1]+": "+matchedEstimate(t)).join("\n")};
  })),
  drugs:[...new Set(cancers.flatMap(c=>db[c].chains.map(row=>row[1])))].sort()
};
let ptGroup,ptIndex=0,ptChainScope="all";
function inChainScope(row,key){
  if(key==="direct"||key==="ppi")return row[key];
  return key==="all"||row.c===key;
}
const ptChainFilters=[
  ["all","All"],["direct","Direct target"],["ppi","PPI-expanded"],
  ["Lung cancer","Lung"],["Pancreatic cancer","Pancreatic"],["Ovarian cancer","Ovarian"]
].map(([key,label])=>[key,label+" ("+ptData.chains.filter(row=>inChainScope(row,key)).length+")"]);
function renderChainPills(){
  const box=$("pt-chain-filters");
  if(!box)return;
  box.hidden=ptGroup!=="chains";
  if(box.hidden)return;
  box.innerHTML=ptChainFilters.map(([k,label])=>'<button type="button" class="pt-pill" data-cscope="'+esc(k)+'" aria-pressed="'+(ptChainScope===k)+'">'+esc(label)+'</button>').join("");
}
$("pt-chain-filters")?.addEventListener("click",e=>{
  const b=e.target.closest("[data-cscope]");
  if(!b)return;
  ptChainScope=b.dataset.cscope;
  renderChainPills();
  ptList(0);
});
function ptBrowse(name){
  const group=Object.hasOwn(ptNames,name)?name:"cancers";
  if(ptGroup===group)return;
  ptGroup=group;
  ptChainScope="all";
  $("pt-filter").value="";
  $("pt-filter-label").hidden=group==="cancers";
  $("pt-filter").placeholder=ptNames[group][1];
  $("pt-filter").setAttribute("aria-label",ptNames[group][1]||"Filter cancer types");
  $("pt-directory-title").textContent=ptNames[group][0];
  $("pt-directory").setAttribute("aria-labelledby","pt-tab-"+group);
  ptTabs.forEach(b=>{
    const active=b.dataset.browse===group;
    b.setAttribute("aria-selected",String(active));b.tabIndex=active?0:-1;
  });
  renderChainPills();
  ptList(0);
}
function ptEntity(id,c){
  const q=new URLSearchParams({focus:id});
  if(c)q.set("c",c);
  if(id[0]!=="c")q.set("scope","entity");
  return '<a href="#'+esc(q.toString())+'">'+esc(symbol(id))+'</a>';
}
function ptList(index){
  const term=$("pt-filter").value.trim().toLowerCase();
  const chains=ptGroup==="chains",limit=chains?10:32;
  const matches=ptData[ptGroup].filter(row=>{
    if(chains&&!inChainScope(row,ptChainScope))return false;
    return !term||(chains?[row.c,row.seed,row.drug,row.comp,row.routeLabel,row.ev,row.dbs,...row.targets]:[row]).some(x=>x.toLowerCase().includes(term));
  });
  ptIndex=Math.max(0,Math.min(index,Math.ceil(matches.length/limit)-1));
  const from=ptIndex*limit,rows=matches.slice(from,from+limit);
  const list=$("pt-entries");
  if(!matches.length)list.innerHTML='<p role="status">No matching records for &ldquo;'+esc(term)+'&rdquo;.</p>';
  else if(chains){
    list.innerHTML='<table class="pt-chains"><thead><tr><th>Cancer type</th><th>Seed protein</th><th>Drug target &amp; route</th><th>Candidate drug &amp; comparator</th><th class="num-col" title="Bonferroni-adjusted VAE in silico perturbation P value">VAE Bonf. <i>P</i></th><th class="num-col" title="Matched Cox HR for the first listed comparator (95% CI)">PSM HR (95% CI)</th></tr></thead><tbody>'+rows.map(({c,seed,drug,comp,targets,ev,dbs,vaeP,hr,allHR})=>{
      const targetLinks=targetCell(targets,t=>t===seed,t=>ptEntity((t===seed?"s:":"x:")+t,c));
      return "<tr><td>"+ptEntity("c:"+c,c)+"</td><td>"+ptEntity("s:"+seed,c)+(ev?'<small class="chain-sub">'+esc(ev)+'</small>':'')+"</td><td>"+targetLinks+(dbs?'<small class="chain-sub">'+esc(dbs)+'</small>':'')+"</td><td>"+ptEntity("d:"+drug,c)+(comp?'<small class="chain-sub">vs '+esc(comp)+'</small>':'')+"</td><td class=\"num-col\">"+(Number.isFinite(vaeP)?esc(chartP(vaeP)):"—")+"</td><td class=\"num-col\" title=\""+esc(allHR)+"\">"+esc(hr)+"</td></tr>";
    }).join("")+"</tbody></table>";
  }else{
    list.innerHTML='<div class="pt-grid">'+rows.map(name=>{
      const id=ptGroup==="cancers"?"c:"+name:ptGroup==="drugs"?"d:"+name:
        ["s:","x:","p:"].map(k=>k+name).find(k=>registry.has(k));
      return ptEntity(id,ptGroup==="cancers"?name:null);
    }).join("")+"</div>";
  }
  $("pt-pagination").hidden=matches.length<=limit;
  $("pt-prev").disabled=!ptIndex;
  $("pt-next").disabled=from+rows.length>=matches.length;
  $("pt-range").textContent=(from+1)+" to "+(from+rows.length)+" of "+matches.length.toLocaleString("en-US");
}
ptTabs.forEach((btn,i)=>{
  btn.onclick=()=>{if(ptGroup!==btn.dataset.browse)location.hash="page=home&browse="+btn.dataset.browse};
  btn.onkeydown=e=>{
    const index={Home:0,End:ptTabs.length-1,ArrowLeft:(i+ptTabs.length-1)%ptTabs.length,ArrowRight:(i+1)%ptTabs.length}[e.key];
    if(typeof index==="number"){e.preventDefault();ptTabs[index].focus();ptTabs[index].click()}
  };
});
$("pt-filter").oninput=()=>ptList(0);
$("pt-filter").onkeydown=e=>{if(e.key==="Enter"&&ptGroup!=="chains")$("pt-entries").querySelector("a")?.click()};
function ptPage(step){
  ptList(ptIndex+step);
  if($("pt-directory").getBoundingClientRect().top<0)$("pt-directory").scrollIntoView({block:"start"});
}
$("pt-prev").onclick=()=>ptPage(-1);
$("pt-next").onclick=()=>ptPage(1);
const viewer=$("pt-viewer"),viewport=$("pt-viewport"),largeFigure=$("pt-workflow").cloneNode(false);
largeFigure.removeAttribute("id");
largeFigure.draggable=false;
viewport.append(largeFigure);
let ptScale=1,ptDrag=null;
function ptZoom(scale){
  const w=viewport.clientWidth,h=viewport.clientHeight;
  const cx=(viewport.scrollLeft+w/2)/viewport.scrollWidth,cy=(viewport.scrollTop+h/2)/viewport.scrollHeight;
  ptScale=Math.max(1,Math.min(5,scale));
  const ratio=largeFigure.naturalWidth/largeFigure.naturalHeight;
  largeFigure.style.width=Math.floor(Math.min(w,h*ratio)*ptScale)+"px";
  viewport.scrollTo(cx*viewport.scrollWidth-w/2,cy*viewport.scrollHeight-h/2);
  viewport.classList.toggle("can-pan",ptScale>1);
  $("pt-zoom-out").disabled=ptScale===1;
  $("pt-zoom-in").disabled=ptScale===5;
}
$("pt-enlarge").onclick=$("pt-figure").onclick=()=>{
  viewer.showModal();
  ptZoom(1);
};
$("pt-dismiss").onclick=()=>viewer.close();
$("pt-zoom-out").onclick=()=>ptZoom(ptScale/1.5);
$("pt-zoom-in").onclick=()=>ptZoom(ptScale*1.5);
$("pt-fit").onclick=()=>ptZoom(1);
viewport.ondblclick=()=>ptZoom(ptScale>1?1:2);
viewport.onpointerdown=e=>{
  if(ptScale===1||e.pointerType==="touch"||e.button!==0)return;
  viewport.setPointerCapture(e.pointerId);
  ptDrag={x:e.clientX+viewport.scrollLeft,y:e.clientY+viewport.scrollTop};
};
viewport.onpointermove=e=>{if(ptDrag)viewport.scrollTo(ptDrag.x-e.clientX,ptDrag.y-e.clientY)};
viewport.onlostpointercapture=()=>ptDrag=null;
new ResizeObserver(()=>{if(viewer.open)ptZoom(ptScale)}).observe(viewport);
viewer.onclick=e=>{if(e.target===viewer)viewer.close()};
$("home").onclick=()=>{location.hash="page=home";window.scrollTo(0,0)};
const ptCompactSearch=matchMedia("(max-width:1150px)");
function ptSearchLabel(){$("search").placeholder=ptCompactSearch.matches?"Search":"Cancer type, gene symbol or drug"}
ptCompactSearch.addEventListener("change",ptSearchLabel);
ptSearchLabel();
