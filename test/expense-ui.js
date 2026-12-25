// Expenses (TA/DA) screen of the HR Console. Loaded after the main hr.html script and uses its helpers (S, call, msg, esc, fmt, P, gv, render, XlsxMini).
// All the arithmetic is done on the server; this file only shows it and sends the user's decisions.
const EXU={sub:'claims',month:(function(){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-1);return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2);})(),status:'',cfg:null,sel:'',editPol:null};
const exChip=s=>{const c={DRAFT:'y',SUBMITTED:'y',RETURNED:'y',REJECTED:'r',MGR_APPROVED:'b',VERIFIED:'b',PAID:'g',OPEN:'y',CANCELLED:'r'}[s]||'b';return '<span class="chip '+c+'">'+esc(({SUBMITTED:'Waiting: manager',MGR_APPROVED:'Waiting: accounts',VERIFIED:'Verified - to pay'}[s])||s)+'</span>';};
function exBody(h){const e=document.getElementById('exBody');if(e)e.innerHTML=h;}
function vExp(){
  const subs=[['claims','🧾 Claims']];
  if(P('exp.verify')||P('exp.view'))subs.push(['due','💳 To pay']);
  if(P('exp.advance')||P('exp.view'))subs.push(['adv','💼 Advances']);
  subs.push(['rep','📊 Reports']);
  if(P('exp.policy'))subs.push(['rules','⚙ Rates & rules']);
  if(!subs.some(s=>s[0]===EXU.sub))EXU.sub='claims';
  setTimeout(exLoad,0);
  return '<div class="row">'+subs.map(s=>'<button class="btn '+(EXU.sub===s[0]?'':'g')+' sm" data-e="sub" data-v="'+s[0]+'">'+s[1]+'</button>').join('')+'</div><div id="exBody"><div class="k">Loading…</div></div>';
}
async function exLoad(){
  if(!EXU.cfg){EXU.cfg=await call({action:'hrExpConfig'},false);if(!EXU.cfg)return;}
  if(EXU.sub==='claims')exClaims();else if(EXU.sub==='due')exDue();else if(EXU.sub==='adv')exAdv();else if(EXU.sub==='rep')exRep();else exRules();
}
const exEmpOpts=sel=>'<option value="">Choose…</option>'+((S.st&&S.st.employees)||[]).filter(e=>['Active','Notice'].indexOf(e.status)>=0).map(e=>'<option value="'+esc(e.empId)+'"'+(e.empId===sel?' selected':'')+'>'+esc(e.name)+' ('+esc(e.empId)+')</option>').join('');

/* ───────── to pay (Accounts) ───────── */
async function exDue(){
  const d=await call({action:'hrExpDue',upto:EXU.upto||''},false);if(!d)return;EXU.due=d;
  const w=d.waiting,canPay=P('exp.verify');
  let h='<div class="card"><div class="row"><b>Waiting before payment</b></div><div class="k">With managers: <b>'+w.manager+'</b> · With Accounts to verify: <b>'+w.accounts+'</b> (₹'+fmt(w.accountsAmount)+') · Approved to be paid with salary: <b>'+w.withSalary+'</b></div></div>';
  h+='<div class="card"><div class="row"><label class="k">Show claims due by<input id="du_upto" type="date" value="'+esc(EXU.upto||'')+'" style="max-width:170px"></label><button class="btn" data-e="duShow">Show</button><button class="btn g" data-e="duAll">Show all</button>'+(canPay?'<button class="btn g" data-e="duXlsx">Download Excel</button>':'')+'</div>';
  h+='<div class="k" style="margin:6px 0">Approved claims to pay separately · today is '+esc(d.today)+' · total <b>₹'+fmt(d.total)+'</b>'+(d.overdue?' · <span style="color:#ef4444"><b>'+d.overdue+' overdue</b></span>':'')+'</div>';
  h+='<table><tr>'+(canPay?'<th></th>':'')+'<th>Claim</th><th>Employee</th><th>Month</th><th>Pay by</th><th class="n">Amount</th>'+(d.canBank?'<th>Bank</th>':'')+'</tr>';
  h+=d.rows.length?d.rows.map(r=>'<tr>'+(canPay?'<td><input type="checkbox" class="du_pick" value="'+esc(r.claimId)+'" data-amt="'+r.net+'" style="width:auto"></td>':'')+'<td>'+esc(r.claimId)+'</td><td>'+esc(r.name)+'<div class="k">'+esc(r.empId)+'</div></td><td>'+esc(r.month)+'</td><td>'+(r.payDue?esc(r.payDue):'<span class="k">not set</span>')+(r.overdue?' <span style="color:#ef4444">overdue</span>':'')+'</td><td class="n">'+fmt(r.net)+'</td>'+(d.canBank?'<td>'+(r.noBank?'<span style="color:#f59e0b">bank details missing</span>':esc(r.bankName)+' ····'+esc(r.accountLast4)+'<div class="k">'+esc(r.ifsc)+'</div>')+'</td>':'')+'</tr>').join(''):'<tr><td colspan="7" class="k">Nothing is waiting to be paid.</td></tr>';
  h+='</table>';
  if(canPay&&d.rows.length)h+='<div class="row" style="margin-top:10px"><button class="btn g sm" data-e="duTick">Tick all</button><b id="du_sum" class="k">Nothing ticked</b></div>'+(EXU.duAsk?'<div class="card" style="margin-top:8px"><div class="k">Mark the ticked claims as paid together. Money must already have been sent.</div><div class="row"><select id="du_mode" style="max-width:150px"><option>UPI</option><option>NEFT</option><option>IMPS</option><option>CHEQUE</option><option>CASH</option></select><input id="du_date" type="date" value="'+esc(d.today)+'" style="max-width:160px"><input id="du_ref" placeholder="Bank reference (UTR / cheque no.)" style="max-width:260px"></div><div class="row" style="margin-top:6px"><button class="btn ok" data-e="duGo">Yes, mark paid</button><button class="btn g" data-e="duNo">Not yet</button></div></div>':'<button class="btn ok" data-e="duAsk" style="margin-top:8px">Mark ticked as paid…</button>');
  h+='</div>';exBody(h);
}
function exDueSum(){const p=[...document.querySelectorAll('.du_pick:checked')],t=p.reduce((a,x)=>a+Number(x.dataset.amt),0),el=document.getElementById('du_sum');if(el)el.textContent=p.length?p.length+' ticked · ₹'+fmt(t):'Nothing ticked';return p.map(x=>x.value);}

/* ───────── claims ───────── */
async function exClaims(){
  const d=await call({action:'hrExpClaims',month:EXU.month,status:EXU.status},false);if(!d)return;
  const sts=['','SUBMITTED','MGR_APPROVED','VERIFIED','PAID','RETURNED','REJECTED'];
  let h='<div class="card"><div class="row"><input id="ex_month" type="month" value="'+esc(EXU.month)+'" style="max-width:170px"><select id="ex_status" style="max-width:200px">'+sts.map(s=>'<option value="'+s+'"'+(s===EXU.status?' selected':'')+'>'+(s?s.replace('_',' ').toLowerCase():'All statuses')+'</option>').join('')+'</select><button class="btn" data-e="show">Show</button><button class="btn g" data-e="xlsx">Download Excel</button></div>';
  h+='<table><tr><th>Claim</th><th>Employee</th><th>Month</th><th>Status</th><th class="n">Claimed</th><th class="n">Approved</th><th class="n">Net</th><th></th></tr>';
  h+=d.claims.length?d.claims.map(c=>'<tr><td>'+esc(c.claimId)+'</td><td>'+esc(c.name)+'<div class="k">'+esc(c.empId)+'</div></td><td>'+esc(c.month)+'</td><td>'+exChip(c.status)+(c.channel?'<div class="k">'+esc(c.channel==='PAYROLL'?'with salary':'separate')+'</div>':'')+'</td><td class="n">'+fmt(c.claimed)+'</td><td class="n">'+fmt(c.approved)+'</td><td class="n">'+fmt(c.net)+'</td><td><button class="btn sm g" data-e="open" data-v="'+esc(c.claimId)+'">Open</button></td></tr>').join(''):'<tr><td colspan="8" class="k">No claims for this selection.</td></tr>';
  h+='</table></div><div id="exDet"></div>';exBody(h);
  if(EXU.sel)exDetail(EXU.sel);
}
async function exDetail(id){
  EXU.sel=id;const d=await call({action:'hrExpClaim',claimId:id},false);const box=document.getElementById('exDet');if(!d||!box)return;const c=d.claim;
  let h='<div class="card"><div class="row" style="justify-content:space-between"><div><b>'+esc(c.claimId)+' · '+esc(c.name)+'</b> <span class="k">'+esc(c.designation)+' · '+esc(c.month)+'</span></div><div>'+exChip(c.status)+' <button class="btn sm g" data-e="close">Close</button></div></div>';
  h+='<table><tr><th>Date</th><th>Type</th><th>Details</th><th>Bill</th><th class="n">Claimed</th><th class="n">Allowed</th></tr>'+c.entries.map(e=>'<tr><td>'+esc(e.date.slice(5))+'</td><td>'+esc(e.category)+'</td><td>'+(e.city?esc(e.city)+' ':'')+(e.qty?esc(e.qty)+' km '+esc(e.vehicle):'')+'<div class="k">'+esc(e.basis||'')+'</div></td><td>'+esc(e.billNo||'')+(e.billLink?' <a target="_blank" rel="noopener" href="'+esc(e.billLink)+'">photo</a>':'')+'</td><td class="n">'+fmt(e.claimed)+'</td><td class="n">'+fmt(e.allowed)+'</td></tr>').join('')+'</table>';
  h+='<div class="kpis"><div><div class="k">Allowed by rules</div><div class="v">'+fmt(c.allowed)+'</div></div><div><div class="k">Manager approved</div><div class="v">'+fmt(c.approved)+'</div></div><div><div class="k">Advance adjusted</div><div class="v">'+fmt(c.advanceAdj)+'</div></div><div><div class="k">Net payable</div><div class="v">'+fmt(c.net)+'</div></div></div>';
  h+='<div class="k">'+['mgrBy','verBy','paidBy'].filter(k=>c[k]).map(k=>({mgrBy:'manager',verBy:'verified',paidBy:'paid'}[k])+' by '+esc(c[k])).join(' · ')+(c.mgrNote?' · note: “'+esc(c.mgrNote)+'”':'')+(c.verNote?' · “'+esc(c.verNote)+'”':'')+(c.payRef?' · ref '+esc(c.payRef):'')+'</div>';
  if(c.link)h+='<div class="warn">This claim is inside payroll '+esc(c.link.month)+' ('+esc(c.link.status)+') and is managed there.</div>';
  const st=c.status,b=(a,t,cls)=>'<button class="btn '+(cls||'')+' sm" data-e="act" data-v="'+a+'">'+t+'</button>';
  let acts='';
  if(st==='SUBMITTED'&&P('exp.approve')&&!c.hasManager)acts+=b('mgrApprove','✔ Approve as manager','ok')+b('mgrReturn','↩ Return')+b('mgrReject','✖ Reject','r');
  if(st==='SUBMITTED'&&c.hasManager)acts+='<span class="k">Waiting for the reporting manager ('+esc(c.name)+' has one).</span>';
  if(st==='MGR_APPROVED'&&P('exp.verify')){
    acts+='<select id="ex_chan" style="max-width:260px"><option value="SEPARATE">Pay separately</option><option value="PAYROLL"'+(EXU.cfg.settings.channel==='PAYROLL'?' selected':'')+'>Pay with salary (separate line)</option></select>';
    if(d.claim.advanceOutstanding>0)acts+='<label class="k" style="display:flex;gap:6px;align-items:center"><input id="ex_adj" type="checkbox" checked style="width:auto"> Adjust open advance '+fmt(d.claim.advanceOutstanding)+'</label>';
    acts+=b('verify','✔ Verify bills','ok')+b('accReturn','↩ Return to employee')+b('accReject','✖ Reject','r');
  }
  if(st==='VERIFIED'&&P('exp.verify')&&c.channel==='SEPARATE'&&!c.link){
    acts+='<select id="ex_mode" style="max-width:130px">'+EXU.cfg.modes.map(m=>'<option>'+m+'</option>').join('')+'</select><input id="ex_pdate" type="date" value="'+new Date(Date.now()+330*60000).toISOString().slice(0,10)+'" style="max-width:160px"><input id="ex_ref" placeholder="Payment reference / UTR" style="max-width:220px">'+b('pay','💳 Record payment','ok')+b('accReturn','↩ Return');
  }
  if(st==='VERIFIED'&&c.channel==='PAYROLL')acts+='<span class="k">Waiting for the next payroll run. It is paid when the salary is fully paid.</span>';
  if(acts)h+='<div class="row" style="margin-top:8px"><input id="ex_note" placeholder="Note (needed to return or reject)" style="max-width:300px">'+acts+'</div>';
  h+='</div>';box.innerHTML=h;
}
/* ───────── advances ───────── */
async function exAdv(){
  const d=await call({action:'hrExpAdvances'},false);if(!d)return;
  let h='';
  if(P('exp.advance'))h+='<div class="card"><b>Give a travel advance</b><div class="row"><select id="ad_emp" style="max-width:240px">'+exEmpOpts('')+'</select><input id="ad_amt" type="number" min="0" placeholder="Amount ₹" style="max-width:130px"><input id="ad_date" type="date" value="'+new Date(Date.now()+330*60000).toISOString().slice(0,10)+'" style="max-width:160px"><input id="ad_why" placeholder="Reason" style="max-width:240px"><button class="btn ok" data-e="advsave">Save advance</button></div><div class="k">It is adjusted against the employee\'s next verified claim, oldest advance first.</div></div>';
  h+='<div class="card"><table><tr><th>Advance</th><th>Employee</th><th>Date</th><th>Reason</th><th class="n">Amount</th><th class="n">Adjusted</th><th class="n">Open</th><th>Status</th><th></th></tr>';
  h+=d.advances.length?d.advances.map(a=>'<tr><td>'+esc(a.advId)+'</td><td>'+esc(a.name)+'</td><td>'+esc(a.date)+'</td><td>'+esc(a.reason)+'</td><td class="n">'+fmt(a.amount)+'</td><td class="n">'+fmt(a.adjusted)+'</td><td class="n"><b>'+fmt(a.open)+'</b></td><td>'+exChip(a.status)+'</td><td>'+(P('exp.advance')&&a.status!=='CANCELLED'&&!a.adjusted?'<button class="btn sm r" data-e="advcancel" data-v="'+esc(a.advId)+'">Cancel</button>':'')+'</td></tr>').join(''):'<tr><td colspan="9" class="k">No advances yet.</td></tr>';
  exBody(h+'</table></div>');
}
/* ───────── reports ───────── */
async function exRep(){
  const d=await call({action:'hrExpReport',month:EXU.month},false);if(!d)return;
  let h='<div class="card"><div class="row"><input id="ex_month" type="month" value="'+esc(EXU.month)+'" style="max-width:170px"><button class="btn" data-e="show">Show</button><button class="btn g" data-e="xlsx">Download Excel</button></div>';
  h+='<b>By status</b><table><tr><th>Status</th><th class="n">Claims</th><th class="n">Amount</th></tr>'+(Object.keys(d.byStatus).map(k=>'<tr><td>'+exChip(k)+'</td><td class="n">'+d.byStatus[k].count+'</td><td class="n">'+fmt(d.byStatus[k].amount)+'</td></tr>').join('')||'<tr><td colspan="3" class="k">No claims.</td></tr>')+'</table>';
  h+='<b style="display:block;margin-top:10px">By employee</b><table><tr><th>Employee</th><th class="n">Claimed</th><th class="n">Allowed</th><th class="n">Approved</th><th class="n">Net</th><th class="n">Paid</th></tr>'+(d.byEmployee.map(r=>'<tr><td>'+esc(r.name)+'</td><td class="n">'+fmt(r.claimed)+'</td><td class="n">'+fmt(r.allowed)+'</td><td class="n">'+fmt(r.approved)+'</td><td class="n">'+fmt(r.net)+'</td><td class="n">'+fmt(r.paid)+'</td></tr>').join('')||'<tr><td colspan="6" class="k">No claims.</td></tr>')+'</table>';
  h+='<b style="display:block;margin-top:10px">Advances still open</b><table><tr><th>Employee</th><th class="n">Open</th></tr>'+(d.advancesOutstanding.map(r=>'<tr><td>'+esc(r.name)+'</td><td class="n">'+fmt(r.outstanding)+'</td></tr>').join('')||'<tr><td colspan="2" class="k">None.</td></tr>')+'</table></div>';
  exBody(h);
}
/* ───────── rates & rules (plain-text rates, no JSON) ───────── */
function exRulesText(r){
  r=r||{};const L=[],kv=o=>Object.keys(o||{}).map(k=>k+'='+o[k]).join(' ');
  if(r.da)L.push('DA '+kv(r.da));if(r.km)L.push('KM '+kv(r.km));
  Object.keys(r.limits||{}).forEach(c=>{const v=r.limits[c];L.push('LIMIT '+c+' '+(typeof v==='object'?kv(v):v));});
  if(r.fixed&&Object.keys(r.fixed).length)L.push('FIXED '+kv(r.fixed));
  if(r.maxKmDay)L.push('MAXKM '+r.maxKmDay);
  return L.join('\n');
}
function exParseRules(t){
  const r={da:{},km:{},limits:{},fixed:{}};const pairs=a=>{const o={};a.forEach(x=>{const m=x.split('=');if(m.length!==2||m[0]===''||isNaN(Number(m[1])))throw new Error('Cannot read "'+x+'" - write it like BIKE=4');o[m[0].toUpperCase()]=Number(m[1]);});return o;};
  String(t||'').split('\n').map(x=>x.trim()).filter(x=>x).forEach(line=>{
    const p=line.split(/\s+/),k=p[0].toUpperCase();
    if(k==='DA')r.da=pairs(p.slice(1));else if(k==='KM')r.km=pairs(p.slice(1));else if(k==='FIXED')r.fixed=pairs(p.slice(1));
    else if(k==='MAXKM'){if(isNaN(Number(p[1])))throw new Error('MAXKM needs a number');r.maxKmDay=Number(p[1]);}
    else if(k==='LIMIT'){const c=(p[1]||'').toUpperCase();if(!c)throw new Error('LIMIT needs a category, like LIMIT FOOD 600');
      if(p.length===3&&p[2].indexOf('=')<0){if(isNaN(Number(p[2])))throw new Error('Cannot read "'+p[2]+'"');r.limits[c]=Number(p[2]);}else r.limits[c]=pairs(p.slice(2));}
    else throw new Error('Unknown line "'+line+'" - start lines with DA, KM, LIMIT, FIXED or MAXKM');});
  return r;
}
async function exRules(){
  const d=EXU.cfg=await call({action:'hrExpConfig'},false);if(!d)return;const ed=EXU.editPol;
  let h='<div class="card"><b>Policies</b> <span class="k">- the first matching one is used: a policy naming the employee, then one naming the designation, then * (everyone)</span><table><tr><th>ID</th><th>Name</th><th>Designations</th><th>Employees</th><th>Active</th><th></th></tr>'
   +d.policies.map(p=>'<tr><td>'+esc(p.policyId)+'</td><td>'+esc(p.name)+'</td><td>'+esc(p.designations.join(', '))+'</td><td>'+esc(p.employees.join(', '))+'</td><td>'+(p.active?'Yes':'No')+'</td><td><button class="btn sm g" data-e="poledit" data-v="'+esc(p.policyId)+'">Edit</button></td></tr>').join('')+'</table>'
   +'<button class="btn sm" data-e="polnew" style="margin-top:6px">+ New policy</button></div>';
  if(ed){const p=ed.policyId?d.policies.find(x=>x.policyId===ed.policyId):{policyId:'',name:'',designations:['*'],employees:[],rules:{da:{A:500,B:400,C:300},km:{BIKE:4},limits:{},fixed:{}},active:true};
    h+='<div class="card"><b>'+(p.policyId?'Edit '+esc(p.policyId):'New policy')+'</b><div class="row"><input id="pl_name" placeholder="Policy name" value="'+esc(p.name)+'" style="max-width:260px"><input id="pl_des" placeholder="Designations (comma separated, * = everyone)" value="'+esc(p.designations.join(', '))+'" style="max-width:300px"><input id="pl_emp" placeholder="Employee IDs (optional)" value="'+esc(p.employees.join(', '))+'" style="max-width:240px"><label class="k"><input id="pl_act" type="checkbox" '+(p.active?'checked':'')+' style="width:auto"> Active</label></div>'
     +'<div class="k">Rates, one line each. DA by city class, KM by vehicle, LIMIT per day for bill-based categories, FIXED monthly allowance, MAXKM per day.</div><textarea id="pl_rules" rows="7" style="width:100%;font-family:monospace">'+esc(exRulesText(p.rules))+'</textarea>'
     +'<div class="k">Example:<br>DA A=500 B=400 C=300<br>KM BIKE=4 CAR=9<br>LIMIT HOTEL A=3000 B=2000 C=1500<br>LIMIT FOOD 600<br>FIXED CONV=2000<br>MAXKM 300</div><div class="row" style="margin-top:6px"><button class="btn ok" data-e="polsave" data-v="'+esc(p.policyId)+'">Save policy</button><button class="btn g" data-e="polno">Cancel</button></div></div>';}
  h+='<div class="card"><b>Expense categories</b><table><tr><th>Code</th><th>Name</th><th>Kind</th><th>Bill needed</th><th>Active</th></tr>'+d.categories.map(c=>'<tr><td>'+esc(c.code)+'</td><td>'+esc(c.name)+'</td><td>'+esc(c.kind)+'</td><td>'+(c.billRequired?'Yes':'No')+'</td><td>'+(c.active?'Yes':'No')+'</td></tr>').join('')+'</table>'
   +'<div class="row" style="margin-top:6px"><input id="ct_code" placeholder="Code e.g. TOLL" style="max-width:130px"><input id="ct_name" placeholder="Name" style="max-width:200px"><select id="ct_kind" style="max-width:150px">'+d.kinds.map(k=>'<option>'+k+'</option>').join('')+'</select><label class="k"><input id="ct_bill" type="checkbox" style="width:auto"> Bill always needed</label><button class="btn" data-e="catsave">Add / update</button></div><div class="k">Kinds: DA daily allowance by city class · KM travel by km · ACTUAL as per bill with a daily limit · FIXED monthly allowance · OTHER as per bill.</div></div>';
  h+='<div class="card"><b>City classes</b><div class="k">Cities not listed use class '+esc(d.settings.defaultClass)+'.</div><table><tr><th>City</th><th>Class</th></tr>'+d.cities.map(c=>'<tr><td>'+esc(c.city)+'</td><td>'+esc(c.cls)+'</td></tr>').join('')+'</table><div class="row" style="margin-top:6px"><input id="cy_city" placeholder="City" style="max-width:200px"><input id="cy_cls" placeholder="Class A/B/C" style="max-width:110px"><button class="btn" data-e="citysave">Add / update</button></div></div>';
  const S0=d.settings;h+='<div class="card"><b>Claim rules</b><div class="row"> <label class="k">Claims are paid by day (of the next month)<input id="st_pday" type="number" min="0" max="31" value="'+esc(S0.payDay||0)+'"></label><label class="k">Last day to send a claim, days after the period ends<input id="st_dead" type="number" value="'+esc(S0.deadlineDays)+'"></label><label class="k">Bill needed above ₹<input id="st_bill" type="number" value="'+esc(S0.billAbove)+'"></label><label class="k">Pay approved claims<select id="st_chan"><option value="BOTH"'+(S0.channel==='BOTH'?' selected':'')+'>Accounts chooses each time</option><option value="SEPARATE"'+(S0.channel==='SEPARATE'?' selected':'')+'>Always separately</option><option value="PAYROLL"'+(S0.channel==='PAYROLL'?' selected':'')+'>Always with salary</option></select></label><label class="k">City class when not listed<input id="st_cls" value="'+esc(S0.defaultClass)+'" style="max-width:80px"></label><button class="btn" data-e="setsave">Save rules</button></div></div>';
  exBody(h);
}
document.addEventListener('click',async e=>{const t=e.target.closest('[data-e]');if(!t)return;const x=t.dataset.e,v=t.dataset.v||'';
  const pm=()=>{const m=gv('ex_month');if(m)EXU.month=m;const s=document.getElementById('ex_status');if(s)EXU.status=s.value;};
  if(x==='sub'){EXU.sub=v;EXU.sel='';render();}
  else if(x==='show'){pm();EXU.sel='';exLoad();}
  else if(x==='duShow'){EXU.upto=gv('du_upto');EXU.duAsk=false;exDue();}
  else if(x==='duAll'){EXU.upto='';EXU.duAsk=false;exDue();}
  else if(x==='duTick'){const a=document.querySelectorAll('.du_pick'),all=[...a].every(c=>c.checked);a.forEach(c=>c.checked=!all);exDueSum();}
  else if(x==='duAsk'){if(!exDueSum().length){msg('Tick the claims first',true);return;}EXU.duKeep=exDueSum();EXU.duAsk=true;await exDue();(EXU.duKeep||[]).forEach(id=>{const c=[...document.querySelectorAll('.du_pick')].find(y=>y.value===id);if(c)c.checked=true;});exDueSum();}
  else if(x==='duNo'){EXU.duAsk=false;exDue();}
  else if(x==='duGo'){const ids=exDueSum();if(!ids.length){msg('Tick the claims first',true);return;}const d=await call({action:'hrExpPayBatch',claimIds:ids,mode:gv('du_mode'),payDate:gv('du_date'),ref:gv('du_ref')},true);if(d){EXU.duAsk=false;exDue();}}
  else if(x==='duXlsx'){const d=await call({action:'hrExpDueExport',upto:EXU.upto||''},false);if(!d)return;XlsxMini.downloadXlsx('expenses-to-pay.xlsx',[{name:'To pay',rows:[d.header].concat(d.rows)}]);msg('Downloaded expenses-to-pay.xlsx');}
  else if(x==='open'){exDetail(v);}
  else if(x==='close'){EXU.sel='';const b=document.getElementById('exDet');if(b)b.innerHTML='';}
  else if(x==='act'){const body={action:'hrExpAct',claimId:EXU.sel,act:v,note:gv('ex_note')};
    if(v==='verify'){body.channel=gv('ex_chan')||'SEPARATE';const a=document.getElementById('ex_adj');body.adjustAdvance=a?a.checked:false;}
    if(v==='pay'){body.mode=gv('ex_mode');body.payDate=gv('ex_pdate');body.ref=gv('ex_ref');}
    const d=await call(body,'Done');if(d){EXU.cfg=null;exLoad();}}
  else if(x==='advsave'){const d=await call({action:'hrExpAdvanceSave',empId:gv('ad_emp'),amount:gv('ad_amt'),date:gv('ad_date'),reason:gv('ad_why')},'Advance saved');if(d)exAdv();}
  else if(x==='advcancel'){const d=await call({action:'hrExpAdvanceCancel',advId:v},'Advance cancelled');if(d)exAdv();}
  else if(x==='polnew'){EXU.editPol={policyId:''};exRules();}
  else if(x==='poledit'){EXU.editPol={policyId:v};exRules();}
  else if(x==='polno'){EXU.editPol=null;exRules();}
  else if(x==='polsave'){let rules;try{rules=exParseRules(gv('pl_rules'));}catch(er){msg(er.message,true);return;}
    const d=await call({action:'hrExpPolicySave',policyId:v,name:gv('pl_name'),designations:gv('pl_des'),employees:gv('pl_emp'),active:document.getElementById('pl_act').checked,rules},'Policy saved');if(d){EXU.editPol=null;exRules();}}
  else if(x==='catsave'){const d=await call({action:'hrExpCatSave',code:gv('ct_code'),name:gv('ct_name'),kind:gv('ct_kind'),billRequired:document.getElementById('ct_bill').checked},'Saved');if(d)exRules();}
  else if(x==='citysave'){const d=await call({action:'hrExpCitySave',city:gv('cy_city'),cls:gv('cy_cls')},'Saved');if(d)exRules();}
  else if(x==='setsave'){for(const [k,i] of [['EXP_PAY_DAY','st_pday'],['EXP_DEADLINE_DAYS','st_dead'],['EXP_BILL_ABOVE','st_bill'],['EXP_PAY_CHANNEL','st_chan'],['EXP_DEFAULT_CLASS','st_cls']]){const d=await call({action:'hrExpSetting',key:k,value:gv(i)},false);if(!d)return;}msg('Rules saved');exRules();}
  else if(x==='xlsx'){pm();const d=await call({action:'hrExpExport',month:EXU.month},false);if(!d)return;
    XlsxMini.downloadXlsx('expenses-'+(d.month||'all')+'.xlsx',[{name:'Claims',rows:d.claims},{name:'Entries',rows:d.entries},{name:'Advances',rows:d.advances}]);msg('Downloaded expenses-'+(d.month||'all')+'.xlsx');}
});
document.addEventListener('change',e=>{if(e.target.classList&&e.target.classList.contains('du_pick'))exDueSum();});
