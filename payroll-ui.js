// Payroll screen of the HR Console. Loaded after the main hr.html script and uses its helpers (S, call, msg, esc, fmt, P, gv, render, XlsxMini).
// All the arithmetic is done on the server; this file only shows it and sends the user's decisions.
const PY={sub:'run',month:(function(){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-1);return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2);})(),cfg:null,run:null,sel:'',line:null,loans:null,items:null,pays:null};
const pyMoney=n=>Number(n||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const pyChip=s=>{const c={DRAFT:'y',VERIFIED:'b',SUBMITTED:'b',APPROVED:'g',FROZEN:'g',ACTIVE:'g',PENDING:'y',REJECTED:'r',CLOSED:'b',PAID:'g','PART-PAID':'y',UNPAID:'r',SUPERSEDED:'r'}[s]||'b';return '<span class="chip '+c+'">'+esc(s)+'</span>';};
function pyBody(h){const e=document.getElementById('pyBody');if(e)e.innerHTML=h;}
function vPay(){
  const subs=[['run','🧮 Monthly run']];if(P('payroll.view')){subs.push(['loans','🏦 Loans & advances'],['items','➕ One-off items'],['pays','💳 Payments']);}if(P('payroll.approve'))subs.push(['set','⚙ Settings']);
  setTimeout(pyLoad,0);
  return '<div class="row">'+subs.map(s=>'<button class="btn '+(PY.sub===s[0]?'':'g')+' sm" data-p="sub" data-v="'+s[0]+'">'+s[1]+'</button>').join('')+'</div><div id="pyBody"><div class="k">Loading…</div></div>';
}
async function pyLoad(){
  if(!PY.cfg){PY.cfg=await call({action:'hrPayConfig'},false);if(!PY.cfg)return;}
  if(PY.sub==='run')pyRun();else if(PY.sub==='loans')pyLoans();else if(PY.sub==='items')pyItems();else if(PY.sub==='pays')pyPays();else pySet();
}
const pyEmpOpts=(sel)=>'<option value="">Choose…</option>'+((S.st&&S.st.employees)||[]).filter(e=>['Active','Notice'].indexOf(e.status)>=0).map(e=>'<option value="'+esc(e.empId)+'"'+(e.empId===sel?' selected':'')+'>'+esc(e.empId)+' · '+esc(e.name)+'</option>').join('');

/* ───────── monthly run ───────── */
async function pyRun(){
  const d=await call({action:'hrPayRun',month:PY.month},false);if(!d)return;PY.run=d;
  const r=d.run,st=r?r.status:'NONE',L=d.lines;
  const crit=L.reduce((s,l)=>s+l.exceptions.filter(x=>x.sev==='CRITICAL').length,0),warn=L.reduce((s,l)=>s+l.exceptions.filter(x=>x.sev==='WARN').length,0);
  let h='<div class="card"><div class="row"><input id="py_month" type="month" value="'+esc(PY.month)+'" style="max-width:170px"><button class="btn" data-p="show">Show</button>'
   +(P('payroll.run')&&st!=='FROZEN'?'<button class="btn ok" data-p="calc">'+(r?'Recalculate':'Calculate this month')+'</button>':'')
   +(r?'<button class="btn g" data-p="xlsx">Download Excel</button>':'')+'<span>'+(r?pyChip(st):'<span class="k">Not calculated yet</span>')+'</span></div>';
  if(r){
    h+='<div class="kpis"><div><div class="k">People</div><div class="v">'+r.employees+'</div></div><div><div class="k">Gross</div><div class="v">'+fmt(r.gross)+'</div></div><div><div class="k">Deductions</div><div class="v">'+fmt(r.deductions)+'</div></div>'
     +'<div><div class="k">Net pay</div><div class="v">'+fmt(r.net)+'</div></div><div><div class="k">Employer cost</div><div class="v">'+fmt(r.employer)+'</div></div>'
     +'<div><div class="k">Serious problems</div><div class="v" style="color:'+(crit?'#fca5a5':'#86efac')+'">'+crit+'</div></div><div><div class="k">Warnings</div><div class="v" style="color:'+(warn?'#fde047':'#86efac')+'">'+warn+'</div></div></div>';
    if(d.pendingItems)h+='<div class="warn">'+d.pendingItems+' one-off item(s) are waiting for approval and are not in these numbers yet.</div>';
    if(r.overrideNote)h+='<div class="k">Went ahead despite serious problems: “'+esc(r.overrideNote)+'”</div>';
    if(r.rejectNote)h+='<div class="k">Last sent back: “'+esc(r.rejectNote)+'”</div>';
    if(r.reopenNote)h+='<div class="k">Reopened: “'+esc(r.reopenNote)+'”</div>';
    h+='<div class="k">'+['verifiedBy','submittedBy','approvedBy','frozenBy'].filter(k=>r[k]).map(k=>k.replace('By','')+' by '+esc(r[k])).join(' · ')+'</div>';
    h+='<div class="row" style="margin-top:8px">';
    const b=(a,t,cls)=>'<button class="btn '+(cls||'')+' sm" data-p="wf" data-v="'+a+'">'+t+'</button>';
    if(st==='DRAFT'&&P('payroll.run'))h+=b('verify','1. Verify');
    if(st==='VERIFIED'&&P('payroll.run'))h+=b('submit','2. Submit for approval');
    if(st==='SUBMITTED'&&P('payroll.approve'))h+=b('approve','3. Approve','ok');
    if(st==='APPROVED'&&P('payroll.approve'))h+=b('freeze','4. Freeze month','ok');
    if(['VERIFIED','SUBMITTED','APPROVED'].indexOf(st)>=0&&P('payroll.approve'))h+=b('reject','Send back to draft','g');
    if(st==='FROZEN'&&P('payroll.approve'))h+=b('reopen','Reopen (needs a reason)','r');
    h+='</div>';
    if(P('payroll.run')||P('payroll.approve'))h+='<div class="g2"><div><label>Reason (needed to send back or reopen)</label><input id="py_note"></div>'+(crit&&(st==='DRAFT'||st==='APPROVED')?'<div><label>Serious problems exist - written reason to go ahead anyway</label><input id="py_over" placeholder="Only if you accept the risk"></div>':'')+'</div>';
    h+='<div class="k" style="margin-top:6px">After changing leave, attendance, loans or one-off items, press Recalculate. A frozen month is a permanent record - to fix it, reopen with a reason.</div>';
  }
  h+='</div>';
  if(r){
    h+='<div class="card"><div class="tw"><table><tr><th>ID</th><th>Name</th><th class="n">Paid days</th><th class="n">LOP days</th><th class="n">Gross</th><th class="n">Deductions</th><th class="n">Net pay</th><th>Checks</th><th>Payment</th></tr>'
     +L.map(l=>{const c=l.exceptions.filter(x=>x.sev==='CRITICAL').length,w=l.exceptions.filter(x=>x.sev==='WARN').length;
       const ps=st!=='FROZEN'?'':(l.paid<=0?pyChip('UNPAID'):(l.paid+0.005>=l.net?pyChip('PAID'):pyChip('PART-PAID')));
       return '<tr class="cl" data-p="open" data-v="'+esc(l.empId)+'"><td>'+esc(l.empId)+'</td><td>'+esc(l.name)+'</td><td class="n">'+fmt(l.paidDays)+'</td><td class="n">'+fmt(l.lopDays)+'</td><td class="n">'+fmt(l.gross)+'</td><td class="n">'+fmt(l.deductions)+'</td><td class="n"><b>'+fmt(l.net)+'</b></td>'
       +'<td>'+(c?'<span class="chip r">'+c+' serious</span> ':'')+(w?'<span class="chip y">'+w+' warn</span>':'')+(!c&&!w?'<span class="chip g">ok</span>':'')+'</td><td>'+ps+'</td></tr>';}).join('')
     +'</table></div></div>';
  }
  pyBody(h);
  if(PY.sel&&r&&L.some(l=>l.empId===PY.sel))pyDetail(PY.sel);
}
async function pyDetail(id){
  PY.sel=id;const d=await call({action:'hrPayLine',month:PY.month,empId:id},false);if(!d)return;const l=d.line,x=l.data,st=PY.run.run.status,fr=st==='FROZEN';
  let h='<div class="card" id="pyDet"><div class="row"><h2 style="margin:0">'+esc(l.name)+' · '+esc(l.empId)+'</h2><button class="btn g sm" data-p="close">Close</button>'+(fr?'<button class="btn sm" data-p="slip" data-v="'+esc(id)+'">View payslip</button>':'')+'</div>'
   +'<div class="k">'+esc(l.designation)+' · '+esc(l.department)+' · day basis '+esc(x.basis)+' · salary structure '+esc(x.structure||'none')+'</div>'
   +'<div class="kpis"><div><div class="k">Working days in month</div><div class="v">'+fmt(l.workingDays)+'</div></div><div><div class="k">Paid working days</div><div class="v">'+fmt(l.paidDays)+'</div></div><div><div class="k">Loss of pay days</div><div class="v">'+fmt(l.lopDays)+'</div></div>'
   +'<div><div class="k">Present / paid leave</div><div class="v">'+fmt(x.att.summary.present)+' / '+fmt(x.att.summary.paidLeave)+'</div></div></div>';
  if(x.exceptions.length)h+='<h3>Checks</h3>'+x.exceptions.map(e=>'<div class="'+(e.sev==='CRITICAL'?'':'k')+'" style="'+(e.sev==='CRITICAL'?'color:#fca5a5;font-size:12.5px':'')+'">'+(e.sev==='CRITICAL'?'⛔ ':e.sev==='WARN'?'⚠ ':'ℹ ')+esc(e.msg)+'</div>').join('');
  h+='<h3>Pay</h3><div class="tw"><table><tr><th>Item</th><th class="n">Full month</th><th class="n">This month</th></tr>'
   +x.lines.map(c=>'<tr><td>'+esc(c.name)+(c.flag?' <span class="k">('+(c.flag==='INCENTIVE'?'no approved incentive this month':'manual - use a one-off item')+')</span>':'')+'</td><td class="n">'+fmt(c.full)+'</td><td class="n">'+fmt(c.amount)+'</td></tr>').join('')
   +(x.incentives||[]).map(i=>'<tr><td class="k">&nbsp;&nbsp;↳ incentive '+esc(i.code)+' · '+esc(i.period)+' <span class="k">('+esc(i.status.toLowerCase())+')</span></td><td></td><td class="n k">'+fmt(i.amount)+'</td></tr>').join('')
   +x.items.map(i=>'<tr><td>'+esc(i.name)+' <span class="k">('+esc(i.itemId)+')</span></td><td></td><td class="n">'+(i.kind==='ADD'?'+':'−')+fmt(i.amount)+'</td></tr>').join('')
   +x.loans.map(i=>'<tr><td>'+esc(i.type==='ADVANCE'?'Advance':'Loan')+' recovery '+esc(i.loanId)+' <span class="k">(balance before '+fmt(i.balance)+(i.override?', '+esc(i.override.toLowerCase()):'')+')</span></td><td></td><td class="n">−'+fmt(i.amount)+'</td></tr>').join('')
   +'<tr><td><b>Gross</b></td><td></td><td class="n"><b>'+fmt(l.gross)+'</b></td></tr><tr><td><b>Deductions</b></td><td></td><td class="n"><b>'+fmt(l.deductions)+'</b></td></tr><tr><td><b>Net pay</b></td><td></td><td class="n"><b>'+fmt(l.net)+'</b></td></tr></table></div>';
  const days=x.lop.days;
  if(days.length){
    h+='<h3>Absent days ('+days.length+') - HR decides which are loss of pay</h3>';
    if(!fr&&P('payroll.run'))h+='<div class="row"><button class="btn sm" data-p="lopall" data-v="LOP">Mark all open days as loss of pay</button><button class="btn g sm" data-p="lopall" data-v="PAID">Mark all open days as paid</button></div>';
    h+='<div class="tw"><table><tr><th>Date</th><th>Status</th><th></th></tr>'+days.map(a=>'<tr><td>'+esc(a.date)+(a.weight<1?' ('+a.weight+')':'')+'</td><td>'+(a.status==='OPEN'?'<span class="chip y">open - paid unless marked</span>':'<span class="chip '+(a.status.indexOf('LOP')===0?'r':'g')+'">'+esc(a.status)+'</span>')+'</td><td>'
      +(!fr&&P('payroll.run')?'<button class="btn sm" data-p="lop" data-v="'+esc(a.date)+'|LOP">Loss of pay</button> <button class="btn g sm" data-p="lop" data-v="'+esc(a.date)+'|PAID">Paid</button> <button class="btn g sm" data-p="lop" data-v="'+esc(a.date)+'|CLEAR">Clear</button>':'')+'</td></tr>').join('')+'</table></div>';
  }
  if(fr){
    const paid=d.payments.reduce((s,p)=>s+p.amount,0),bal=Math.round((l.net-paid)*100)/100;
    h+='<h3>Payment</h3><div class="k">Net '+fmt(l.net)+' · paid '+fmt(paid)+' · balance <b>'+fmt(bal)+'</b></div>';
    if(d.payments.length)h+='<div class="tw"><table><tr><th>Date</th><th>Mode</th><th>Reference</th><th class="n">Amount</th><th>By</th></tr>'+d.payments.map(p=>'<tr><td>'+esc(p.date)+'</td><td>'+esc(p.mode)+'</td><td>'+esc(p.ref)+'</td><td class="n">'+fmt(p.amount)+'</td><td>'+esc(p.by)+'</td></tr>').join('')+'</table></div>';
    if(P('payroll.pay')&&bal>0)h+='<div class="g2"><div><label>Amount</label><input id="pm_amt" type="number" step="0.01" value="'+bal+'"></div><div><label>Date</label><input id="pm_date" type="date" value="'+new Date().toISOString().slice(0,10)+'"></div>'
      +'<div><label>Paid by</label><select id="pm_mode">'+PY.cfg.modes.map(m=>'<option>'+m+'</option>').join('')+'</select></div><div><label>Bank reference (UTR / cheque no.)</label><input id="pm_ref"></div><div><label>Remarks</label><input id="pm_rem"></div></div><button class="btn ok" data-p="pay" data-v="'+esc(id)+'">Record payment</button>';
  }
  h+='</div>';
  const e=document.getElementById('pyDetBox')||(function(){const b=document.createElement('div');b.id='pyDetBox';document.getElementById('pyBody').appendChild(b);return b;})();e.innerHTML=h;e.scrollIntoView({behavior:'smooth'});
}

/* ───────── loans ───────── */
async function pyLoans(){
  const d=await call({action:'hrLoanList'},false);if(!d)return;PY.loans=d.loans;
  let h='';
  if(P('loan.edit'))h+='<div class="card"><h2>New loan or advance</h2><div class="g2"><div><label>Employee</label><select id="ln_emp">'+pyEmpOpts('')+'</select></div><div><label>Type</label><select id="ln_type"><option value="ADVANCE">Salary advance</option><option value="LOAN">Loan</option></select></div>'
    +'<div><label>Amount given</label><input id="ln_amt" type="number" min="0"></div><div><label>Monthly instalment</label><input id="ln_inst" type="number" min="0"></div><div><label>Recovery starts in month</label><input id="ln_start" type="month" value="'+esc(PY.month)+'"></div><div><label>Reason</label><input id="ln_reason"></div></div>'
    +'<button class="btn ok" data-p="lnsave">Save - goes for approval</button></div>';
  h+='<div class="card"><h2>Loans and advances</h2><div class="tw"><table><tr><th>ID</th><th>Employee</th><th>Type</th><th class="n">Given</th><th class="n">Instalment</th><th>From</th><th class="n">Recovered</th><th class="n">Balance</th><th>Status</th><th>Reason</th><th></th></tr>'
   +(d.loans.length?d.loans.map(l=>'<tr><td>'+esc(l.loanId)+'</td><td>'+esc(l.empId)+'</td><td>'+esc(l.type)+'</td><td class="n">'+fmt(l.principal)+'</td><td class="n">'+fmt(l.instalment)+'</td><td>'+esc(l.startMonth)+'</td><td class="n">'+fmt(l.recovered)+'</td><td class="n"><b>'+fmt(l.balance)+'</b></td><td>'+pyChip(l.status)+'</td><td>'+esc(l.reason)+'</td><td>'
     +(l.status==='PENDING'&&P('payroll.approve')?'<button class="btn ok sm" data-p="lndec" data-v="'+esc(l.loanId)+'|approve">Approve</button> <button class="btn r sm" data-p="lndec" data-v="'+esc(l.loanId)+'|reject">Reject</button>':'')
     +(l.status==='ACTIVE'&&P('loan.edit')?'<button class="btn g sm" data-p="lnadj" data-v="'+esc(l.loanId)+'|SKIP">Skip a month</button> <button class="btn g sm" data-p="lnadj" data-v="'+esc(l.loanId)+'|CHANGE">Change a month</button>':'')+'</td></tr>').join(''):'<tr><td colspan="11" class="k">None yet</td></tr>')
   +'</table></div><div class="g2" style="margin-top:8px"><div><label>For skip / change / reject: month</label><input id="ln_adjm" type="month" value="'+esc(PY.month)+'"></div><div><label>New instalment (change only)</label><input id="ln_adja" type="number"></div><div><label>Reason</label><input id="ln_adjr"></div></div></div>';
  pyBody(h);
}

/* ───────── one-off items ───────── */
async function pyItems(){
  const d=await call({action:'hrPayItemList',month:PY.month},false);if(!d)return;
  let h='<div class="card"><div class="row"><label style="margin:0">Month</label><input id="py_month" type="month" value="'+esc(PY.month)+'" style="max-width:170px"><button class="btn" data-p="show">Show</button></div></div>';
  if(P('payroll.run'))h+='<div class="card"><h2>New one-off item for '+esc(PY.month)+'</h2><div class="g2"><div><label>Employee</label><select id="it_emp">'+pyEmpOpts('')+'</select></div><div><label>Kind</label><select id="it_kind"><option value="ADD">Addition (bonus, reimbursement…)</option><option value="DEDUCT">Deduction (fine, damage…)</option></select></div>'
    +'<div><label>Name on payslip</label><input id="it_name"></div><div><label>Amount</label><input id="it_amt" type="number" min="0"></div><div><label>Reason</label><input id="it_reason"></div></div><button class="btn ok" data-p="itsave">Save - goes for approval</button></div>';
  h+='<div class="card"><h2>Items in '+esc(PY.month)+'</h2><div class="tw"><table><tr><th>ID</th><th>Employee</th><th>Kind</th><th>Name</th><th class="n">Amount</th><th>Reason</th><th>Status</th><th>Applied</th><th></th></tr>'
   +(d.items.length?d.items.map(i=>'<tr><td>'+esc(i.itemId)+'</td><td>'+esc(i.empId)+'</td><td>'+(i.kind==='ADD'?'Addition':'Deduction')+'</td><td>'+esc(i.name)+'</td><td class="n">'+fmt(i.amount)+'</td><td>'+esc(i.reason)+'</td><td>'+pyChip(i.status)+'</td><td>'+esc(i.applied)+'</td><td>'
     +(i.status==='PENDING'&&P('payroll.approve')?'<button class="btn ok sm" data-p="itdec" data-v="'+esc(i.itemId)+'|approve">Approve</button> <button class="btn r sm" data-p="itdec" data-v="'+esc(i.itemId)+'|reject">Reject</button>':'')+'</td></tr>').join(''):'<tr><td colspan="9" class="k">None for this month</td></tr>')
   +'</table></div><div class="g2" style="margin-top:8px"><div><label>Reason (needed to reject)</label><input id="it_note"></div></div></div>';
  pyBody(h);
}

/* ───────── payments list ───────── */
async function pyPays(){
  const d=await call({action:'hrPayPaymentList',month:PY.month},false);if(!d)return;
  let h='<div class="card"><div class="row"><label style="margin:0">Month</label><input id="py_month" type="month" value="'+esc(PY.month)+'" style="max-width:170px"><button class="btn" data-p="show">Show</button></div>'
   +'<div class="k">Payments are recorded against each person in the Monthly run, after the month is frozen. This is the list of what has been recorded.</div></div>'
   +'<div class="card"><div class="tw"><table><tr><th>ID</th><th>Employee</th><th>Date</th><th>Mode</th><th>Reference</th><th class="n">Amount</th><th>Recorded by</th><th>Remarks</th></tr>'
   +(d.payments.length?d.payments.map(p=>'<tr><td>'+esc(p.payId)+'</td><td>'+esc(p.empId)+'</td><td>'+esc(p.date)+'</td><td>'+esc(p.mode)+'</td><td>'+esc(p.ref)+'</td><td class="n">'+fmt(p.amount)+'</td><td>'+esc(p.by)+'</td><td>'+esc(p.remarks)+'</td></tr>').join(''):'<tr><td colspan="8" class="k">No payments recorded for this month</td></tr>')
   +'</table></div><div class="k" style="margin-top:6px">Total recorded: <b>'+fmt(d.payments.reduce((s,p)=>s+p.amount,0))+'</b></div></div>';
  pyBody(h);
}

/* ───────── settings ───────── */
function pySet(){
  const s=PY.cfg.settings,sel=(id,opts,cur)=>'<select id="'+id+'">'+opts.map(o=>'<option'+(o===cur?' selected':'')+'>'+o+'</option>').join('')+'</select>';
  pyBody('<div class="card"><h2>Payroll rules</h2><div class="k">These are settings, not software. After changing one, Recalculate the month.</div><div class="g2">'
   +'<div><label>Salary cycle starts on day</label><input id="ps_cyc" type="number" min="1" max="28" value="'+esc(s.cycleStart||1)+'"><div class="k">1 = calendar month. 21 = the 21st to the 20th, named after the month it ends in (21 Nov - 20 Dec = December). Attendance, leave and payroll all follow it.</div></div>'
   +'<div><label>Salary is paid by day</label><input id="ps_sday" type="number" min="0" max="31" value="'+esc(s.salaryDay||0)+'"><div class="k">0 = not set. 25 = a month\'s salary is due by the 25th of that month.</div></div>'
   +'<div style="grid-column:1/-1"><label>Different cycle for some people (optional)</label><input id="ps_cov" value="'+esc(s.cycleOverrides||'{}')+'"><div class="k">Example: {"E001":{"start":1,"salaryDay":30,"expDay":15}} - start = cycle start day, salaryDay = salary pay day, expDay = expense pay day. Only list what is different.</div></div>'
   +'<div><label>How a day\'s pay is worked out</label>'+sel('ps_basis',PY.cfg.bases,s.basis)+'<div class="k">WORKING = salary ÷ days that are not Sundays or holidays · CALENDAR = ÷ days in the month · FIXED = ÷ the fixed number below</div></div>'
   +'<div><label>Fixed days (used only by FIXED)</label><input id="ps_fixed" type="number" value="'+esc(s.fixedDays)+'"></div>'
   +'<div><label>Absent days</label>'+sel('ps_rule',PY.cfg.rules,s.rule)+'<div class="k">LIST_ONLY = never deducted until HR marks them · AUTO = every absent day deducted · ALLOWANCE = first few days free</div></div>'
   +'<div><label>Free absent days a month (ALLOWANCE only)</label><input id="ps_allow" type="number" value="'+esc(s.allow)+'"></div>'
   +'<div><label>Incentives</label>'+sel('ps_incm',['PAYROLL','SEPARATE'],s.incMode)+'<div class="k">PAYROLL = approved incentive is added to the salary and marked Paid when the salary is fully paid · SEPARATE = paid outside payroll</div></div>'
   +'<div><label>Which incentive results are taken</label>'+sel('ps_incs',['APPROVED,PAYABLE','APPROVED','PAYABLE'],s.incStatuses)+'<div class="k">Only results whose period has ended by the payroll month, and only once</div></div>'
   +'<div><label>A different person must approve what was submitted</label>'+sel('ps_sep',['N','Y'],s.separateApprover?'Y':'N')+'</div>'
   +'<div><label>Company name on payslips</label><input id="ps_co" value="'+esc(s.companyName)+'"></div><div><label>Company address on payslips</label><input id="ps_ad" value="'+esc(s.companyAddress)+'"></div>'
   +'<div><label>Day basis for particular people (JSON)</label><input id="ps_ov" value="'+esc(JSON.stringify(s.overrides))+'"><div class="k">Example: {"E001":"CALENDAR"}</div></div></div>'
   +'<button class="btn ok" data-p="psave" style="margin-top:8px">Save settings</button></div>');
}

/* ───────── clicks ───────── */
document.addEventListener('click',async e=>{const t=e.target.closest('[data-p]');if(!t)return;const x=t.dataset.p,v=t.dataset.v||'';
  const month=()=>{const m=gv('py_month');if(m)PY.month=m;};
  if(x==='sub'){PY.sub=v;PY.sel='';render();}
  else if(x==='show'){month();PY.sel='';pyLoad();}
  else if(x==='close'){PY.sel='';const b=document.getElementById('pyDetBox');if(b)b.innerHTML='';}
  else if(x==='open'){pyDetail(v);}
  else if(x==='calc'){month();msg('Calculating… this can take about 10 seconds');const d=await call({action:'hrPayCalculate',month:PY.month});if(d)pyRun();}
  else if(x==='wf'){month();const d=await call({action:'hrPayWorkflow',month:PY.month,act:v,note:gv('py_note'),override:gv('py_over')});if(d)pyRun();}
  else if(x==='lop'){const p=v.split('|');const d=await call({action:'hrPayLop',month:PY.month,empId:PY.sel,decisions:[{date:p[0],decision:p[1]}]});if(d)pyRun();}
  else if(x==='lopall'){const days=(PY.run.lines||[]);const dd=await call({action:'hrPayLine',month:PY.month,empId:PY.sel},false);if(!dd)return;
    const open=dd.line.data.lop.days.filter(a=>a.status==='OPEN').map(a=>({date:a.date,decision:v}));if(!open.length){msg('No open days');return;}
    const d=await call({action:'hrPayLop',month:PY.month,empId:PY.sel,decisions:open});if(d)pyRun();}
  else if(x==='xlsx'){const d=await call({action:'hrPayExport',month:PY.month},false);if(!d)return;
    const sheets=[{name:'Register '+d.month,rows:d.register,widths:[11,22,20,14,9,9,9,12,12,12,12,12,12,12],freeze:{cols:2,rows:1}}];
    if(d.bank)sheets.push({name:'Bank details',rows:d.bank,widths:[11,22,18,20,14,20,12,12,12],freeze:{cols:2,rows:1}});
    sheets.push({name:'Checks',rows:d.exceptions,widths:[11,22,10,20,70]},{name:'Payments',rows:d.payments,widths:[10,11,12,12,9,20,16,24]});
    XlsxMini.downloadXlsx('payroll-'+d.month+'.xlsx',sheets);msg('Downloaded payroll-'+d.month+'.xlsx');
    if(P('emp.view'))call({action:'hrExportLog',what:'payroll excel '+d.month,rows:d.register.length-1},false);}
  else if(x==='slip'){const d=await call({action:'hrPayslip',month:PY.month,empId:v},false);if(d)PaySlip.show(d);}
  else if(x==='pay'){const d=await call({action:'hrPayPaymentSave',month:PY.month,empId:v,amount:Number(gv('pm_amt')),date:gv('pm_date'),mode:gv('pm_mode'),ref:gv('pm_ref'),remarks:gv('pm_rem')});if(d)pyRun();}
  else if(x==='lnsave'){const d=await call({action:'hrLoanSave',empId:gv('ln_emp'),type:gv('ln_type'),principal:Number(gv('ln_amt')),instalment:Number(gv('ln_inst')),startMonth:gv('ln_start'),reason:gv('ln_reason')});if(d)pyLoans();}
  else if(x==='lndec'){const p=v.split('|');const d=await call({action:'hrLoanDecide',loanId:p[0],decision:p[1],note:gv('ln_adjr')});if(d)pyLoans();}
  else if(x==='lnadj'){const p=v.split('|');const d=await call({action:'hrLoanAdjust',loanId:p[0],mode:p[1],month:gv('ln_adjm'),amount:Number(gv('ln_adja')),reason:gv('ln_adjr')});if(d)pyLoans();}
  else if(x==='itsave'){const d=await call({action:'hrPayItemSave',empId:gv('it_emp'),month:PY.month,kind:gv('it_kind'),name:gv('it_name'),amount:Number(gv('it_amt')),reason:gv('it_reason')});if(d)pyItems();}
  else if(x==='itdec'){const p=v.split('|');const d=await call({action:'hrPayItemDecide',itemId:p[0],decision:p[1],note:gv('it_note')});if(d)pyItems();}
  else if(x==='psave'){let ok=true;for(const k of [['PAY_CYCLE_START','ps_cyc'],['PAY_SALARY_DAY','ps_sday'],['PAY_CYCLE_OVERRIDES','ps_cov'],['PAY_DAY_BASIS','ps_basis'],['PAY_FIXED_DAYS','ps_fixed'],['PAY_ABSENT_RULE','ps_rule'],['PAY_ABSENT_ALLOW','ps_allow'],['PAY_SEPARATE_APPROVER','ps_sep'],['PAY_INCENTIVE_MODE','ps_incm'],['PAY_INCENTIVE_STATUSES','ps_incs'],['COMPANY_NAME','ps_co'],['COMPANY_ADDRESS','ps_ad'],['PAY_BASIS_OVERRIDES','ps_ov']]){const d=await call({action:'hrPaySetting',key:k[0],value:gv(k[1])},false);if(!d){ok=false;break;}}
    if(ok){msg('Payroll rules saved. Recalculate the month to use them.');PY.cfg=null;pyLoad();}}
});
