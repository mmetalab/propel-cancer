const symbol=id=>id.slice(2), uid=(k,g)=>k+":"+g, edgeKey=(a,b)=>JSON.stringify([a,b]);
function makeIndex(name,data){
 const nodes=new Map(),edges=new Map(),adj=new Map(),routes=[],root=uid("c",name);
 function node(id){if(!nodes.has(id)){nodes.set(id,{id,k:id[0],name:symbol(id)});adj.set(id,[])}return id}
 function link(a,b,type,meta){node(a);node(b);const key=edgeKey(a,b);
  if(!edges.has(key)){const e={key,a,b,type,score:null,rows:[]};edges.set(key,e);adj.get(a).push(e);adj.get(b).push(e)}
  const e=edges.get(key);if(type==="ppi")e.score=meta;if(type==="mapping")e.rows.push(meta);return e}
 const seeds=new Set([...Object.keys(data.ppi),...data.mapping.map(r=>r[0]),...data.chains.map(r=>r[0])]);
 node(root);for(const s of seeds)link(root,uid("s",s),"association");
 for(const [s,ns] of Object.entries(data.ppi))for(const [t,v] of ns)link(uid("s",s),uid("x",t),"ppi",v);
 const byPair=new Map();for(const ch of data.chains){byPair.set(JSON.stringify([ch[0],ch[1]]),ch)}
 const routeSeen=new Map();
 for(const row of data.mapping){const [s,,t,dr,route]=row,rawDirect=route.toLowerCase().includes("direct")&&!route.toLowerCase().includes("indirect"),sid=uid("s",s),tid=rawDirect?sid:uid("x",t),did=uid("d",dr);
  if(rawDirect&&s!==t)throw Error("Inconsistent direct mapping");
  link(tid,did,"mapping",row);
  const path=rawDirect?[root,sid,did]:[root,sid,tid,did],key=JSON.stringify(path),ch=byPair.get(JSON.stringify([s,dr]));
  if(!routeSeen.has(key)){const cand=!!ch&&ch[4].split("; ").includes(t);
   const r={s,t,dr,path,candidate:cand,chain:cand?ch:null,rows:[],key};routes.push(r);routeSeen.set(key,r)}routeSeen.get(key).rows.push(row)
 }
 const candidates=routes.filter(r=>r.candidate);
 const inCandidate=new Set(candidates.flatMap(r=>r.path.slice(1).map((v,i)=>edgeKey(r.path[i],v))));
 function other(e,id){return e.a===id?e.b:e.a}
 function measured(g){const id=uid("p",g);node(id);if(data.cox[g]?.[0]!=null&&!edges.has(edgeKey(root,id)))link(root,id,"cohort");return id}
 return {root,nodes,edges,adj,routes,candidates,inCandidate,other,measured};
}
