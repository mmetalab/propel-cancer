const lib=loadJson("refs"),liveCache=new Map();
const synonyms={"Lung cancer":["lung carcinoma","NSCLC","lung adenocarcinoma"],"Prostate cancer":["prostate carcinoma","prostatic neoplasms"],"Kidney cancer":["renal cell carcinoma"],"Ovarian cancer":["ovarian carcinoma"],"Pancreatic cancer":["pancreatic adenocarcinoma"],"Gastric cancer":["gastric carcinoma"],"Leukaemia":["leukemia"],"PARP1":["PARP-1"],"CKS1B":["CKS1"],"CDKN1A":["p21"]};
const forms=x=>[x,...(synonyms[x]||[])],refLink=id=>"https://pubmed.ncbi.nlm.nih.gov/"+id+"/";
function litQuery(a,b){return [a,b].filter(Boolean).map(x=>"("+forms(x).map(z=>'TITLE_ABS:"'+z.replaceAll('"',"")+'"').join(" OR ")+")").join(" AND ")}
function plainTitle(raw){const t=document.createElement("textarea");let v=String(raw||"");for(let i=0;i<2;i++){t.innerHTML=v.replaceAll("<","&lt;");v=t.value}return v.replace(/<\/?(?:sup|sub|i|b|em|strong|italic)(?:\s[^>]*)?>/gi,"")}

function citation(pid,[title,author,year,journal]){
 const meta=[author,journal,year].filter(Boolean).map(esc).join(" &middot; ");
 const href=' href="'+refLink(pid)+'" target="_blank" rel="noopener"';
 return '<article class="paper"><h4><a'+href+'>'+esc(plainTitle(title))+'</a></h4>'+
  '<small>'+meta+' &middot; <a'+href+'>PMID '+esc(pid)+'</a></small></article>';
}
let litJob=null;
function stopLiterature(){if(litJob){litJob.abort();litJob=null}$("literature").replaceChildren()}
async function fetchPapers(a,b,signal){
 const key=litQuery(a,b);if(liveCache.has(key))return liveCache.get(key);
 const url=new URL("https://www.ebi.ac.uk/europepmc/webservices/rest/search");url.search=new URLSearchParams({query:"SRC:MED AND "+key,format:"json",resultType:"core",pageSize:"3"});
 const req=AbortSignal.any([signal,AbortSignal.timeout(16000)]);const res=await fetch(url,{credentials:"omit",referrerPolicy:"no-referrer",signal:req});if(!res.ok)throw Error("Search failed");
 const data=await res.json();if(!Array.isArray(data.resultList?.result))throw Error("Invalid search response");
 const rows=data.resultList.result.filter(r=>/^\d+$/.test(r.pmid)&&!(/retract|erratum/i.test([r.title,...(r.pubTypeList?.pubType||[])].join(" ")))).map(r=>[r.pmid,[r.title,(r.authorString||"").split(",")[0],r.pubYear,r.journalInfo?.journal?.medlineAbbreviation||r.journalTitle]]);
 liveCache.set(key,rows);return rows;
}
function renderLiterature(r,id,c,pool=[]){
 stopLiterature();
 if(!r&&id[0]==="c")return;
 const groups=[];
 const rs=r?[r]:pool,add=(name,mark,pairs)=>groups.push({name,mark,pairs:d3.groups(pairs,v=>JSON.stringify(v)).map(([,v])=>({a:v[0][0],b:v[0][1],rows:[],msg:"Searching Europe PMC…",pending:true}))});
 if(rs.length||id[0]==="d")add("Cancer–drug pairs","bottle",rs.length?rs.map(q=>[q.c,q.dr]):[[c,symbol(id)]]);
 if(rs.length||id[0]!=="d")add("Cancer–protein pairs","activity",rs.length?rs.flatMap(q=>[[q.c,q.s],[q.c,q.t]]):[[c,symbol(id)]]);
 if(rs.length)add("Protein–drug pairs","target",rs.map(q=>[q.t,q.dr]));
 const job=litJob=new AbortController(),root=$("literature");root.hidden=false;
 root.innerHTML='<div class="lithead"><h2>Related literature</h2></div><div class="studiesrow">'+groups.map(g=>'<section class="studycol"><h3 class="studyrole">'+icon(g.mark)+esc(g.name)+'</h3><div class="paperlist" aria-live="polite"></div></section>').join("")+'</div>';
 const lists=root.querySelectorAll(".paperlist"),queue=[];
 function paint(i){
  if(job.signal.aborted)return;const seen=new Set();
  const blocks=groups[i].pairs.filter(p=>p.rows.length||p.pending).map(p=>{
   const fresh=p.rows.filter(([pid])=>{if(seen.has(pid))return false;seen.add(pid);return true});
   if(p.rows.length&&!fresh.length)return "";
   return '<div class="litpair"><div class="pairname">'+esc(p.a)+' · '+esc(p.b)+'</div>'+(fresh.length?fresh.map(([pid,row])=>citation(pid,row)).join(""):'<p class="litstatus">'+esc(p.msg)+'</p>')+'</div>';
  }).filter(Boolean);
  lists[i].innerHTML=blocks.slice(0,2).join("")+(blocks.length>2?'<details class="morepairs"><summary>'+ (blocks.length-2)+(blocks.length===3?' additional pair':' additional pairs')+'</summary>'+blocks.slice(2).join("")+'</details>':"")
  lists[i].parentElement.hidden=!blocks.length;
  root.hidden=lists.length>0&&[...lists].every(el=>el.parentElement.hidden);
 }
 groups.forEach((g,i)=>{for(const p of g.pairs){p.rows=[...new Set(lib.pairs[p.a+"|"+p.b]||[])].filter(k=>lib.papers[k]).map(k=>[String(k),lib.papers[k]]);
  p.savedOnly=rs.length>5&&p.b!==symbol(id);
  p.pending=!p.savedOnly&&!p.rows.length;
  if(p.pending)queue.push(async()=>{try{p.rows=await fetchPapers(p.a,p.b,job.signal);}catch{if(job.signal.aborted)return}p.pending=false;paint(i)})}paint(i)});
 async function run(){while(queue.length&&!job.signal.aborted)await queue.shift()()}
 const timer=setTimeout(()=>{run();run()},250);job.signal.addEventListener("abort",()=>clearTimeout(timer),{once:true});
}
