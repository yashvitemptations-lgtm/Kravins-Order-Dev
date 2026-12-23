// Draws one payslip as a clean white page that prints well (Print -> Save as PDF). Shared by the HR Console and the employee page.
// No data leaves the page; it only formats what the server returned.
(function(){
  var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});};
  var money=function(n){return Number(n||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});};
  var num=function(n){return Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2});};
  function monthLabel(m){var p=String(m).split('-');return new Date(Number(p[0]),Number(p[1])-1,1).toLocaleString('en-IN',{month:'long',year:'numeric'});}
  function rows(list,empty){
    if(!list||!list.length)return '<tr><td colspan="2" style="color:#777">'+empty+'</td></tr>';
    return list.map(function(x){return '<tr><td>'+esc(x.name)+(x.pending?' <span style="color:#777">(to be linked)</span>':'')+'</td><td class="r">'+money(x.amount)+'</td></tr>';}).join('');
  }
  function html(s){
    var a=s.attendance||{};
    var h='<div class="slip">'
     +'<div class="sl-head"><div class="sl-co">'+esc(s.company.name||'')+'</div>'+(s.company.address?'<div class="sl-ad">'+esc(s.company.address)+'</div>':'')+'<div class="sl-ti">Payslip for '+esc(monthLabel(s.month))+'</div>'+(s.from?'<div class="sl-ad">Period '+esc(s.from)+' to '+esc(s.to)+(s.salaryDue?' · salary due '+esc(s.salaryDue):'')+'</div>':'')+'</div>'
     +'<table class="sl-t"><tr><td>Employee ID</td><td><b>'+esc(s.empId)+'</b></td><td>Name</td><td><b>'+esc(s.name)+'</b></td></tr>'
     +'<tr><td>Designation</td><td>'+esc(s.designation)+'</td><td>Department</td><td>'+esc(s.department)+'</td></tr>'
     +'<tr><td>Date of joining</td><td>'+esc(s.doj||'-')+'</td><td>Bank account</td><td>'+(s.bank&&s.bank.last4?esc(s.bank.name||'Bank')+' &middot; xxxx'+esc(s.bank.last4):'-')+'</td></tr></table>'
     +'<table class="sl-t"><tr><th colspan="4">Attendance</th></tr>'
     +'<tr><td>Calendar days</td><td>'+num(a.calendarDays)+'</td><td>Working days in the month</td><td>'+num(a.workingDays)+'</td></tr>'
     +'<tr><td>Days present</td><td>'+num(a.present)+'</td><td>Paid leave</td><td>'+num(a.paidLeave)+'</td></tr>'
     +'<tr><td>Holidays</td><td>'+num(a.holidays)+'</td><td>Weekly offs</td><td>'+num(a.weeklyOffs)+'</td></tr>'
     +'<tr><td>Unpaid days (loss of pay)</td><td>'+num(a.lopDays)+'</td><td><b>Paid working days</b></td><td><b>'+num(a.paidDays)+'</b></td></tr></table>'
     +'<div class="sl-cols"><table class="sl-t"><tr><th>Earnings</th><th class="r">Amount</th></tr>'+rows(s.earnings,'-')+'<tr class="tot"><td>Gross earnings</td><td class="r">'+money(s.gross)+'</td></tr></table>'
     +'<table class="sl-t"><tr><th>Deductions</th><th class="r">Amount</th></tr>'+rows(s.deductions,'None')+'<tr class="tot"><td>Total deductions</td><td class="r">'+money(s.totalDeductions)+'</td></tr></table></div>';
    if(s.incentives&&s.incentives.length)h+='<table class="sl-t"><tr><th>Incentives (included in gross)</th><th class="r">Amount</th></tr>'+rows(s.incentives,'-')+'</table>';
    h+='<div class="sl-net"><span>Net pay</span><span>&#8377; '+money(s.net)+'</span></div>'
     +'<div class="sl-pay">Payment status: <b>'+esc(s.payStatus)+'</b>'+(s.paidSoFar?' &middot; paid so far &#8377; '+money(s.paidSoFar):'')
     +(s.payments&&s.payments.length?'<br>'+s.payments.map(function(p){return esc(p.date)+' &middot; '+esc(p.mode)+(p.ref?' &middot; '+esc(p.ref):'')+' &middot; &#8377; '+money(p.amount);}).join('<br>'):'')+'</div>'
     +'<div class="sl-foot">This is a computer-generated payslip and needs no signature.</div></div>';
    return h;
  }
  var css='.slip{background:#fff;color:#111;font:13px Arial,Helvetica,sans-serif;max-width:760px;margin:0 auto;padding:22px 26px;border:1px solid #ccc}'
   +'.slip .sl-head{text-align:center;border-bottom:2px solid #111;padding-bottom:8px;margin-bottom:10px}.slip .sl-co{font-size:20px;font-weight:700}.slip .sl-ad{color:#555;font-size:12px}.slip .sl-ti{margin-top:6px;font-size:15px;font-weight:700}'
   +'.slip table{width:100%;border-collapse:collapse;margin-bottom:10px}.slip td,.slip th{border:1px solid #bbb;padding:5px 8px;text-align:left;font-size:12.5px}.slip th{background:#eee}.slip .r{text-align:right}.slip tr.tot td{font-weight:700;background:#f5f5f5}'
   +'.slip .sl-cols{display:grid;grid-template-columns:1fr 1fr;gap:10px}.slip .sl-net{display:flex;justify-content:space-between;font-size:17px;font-weight:700;border:2px solid #111;padding:8px 10px;margin:4px 0 8px}'
   +'.slip .sl-pay{font-size:12px;color:#333;margin-bottom:8px}.slip .sl-foot{font-size:11px;color:#777;text-align:center;border-top:1px solid #ccc;padding-top:6px}'
   +'@media(max-width:560px){.slip .sl-cols{grid-template-columns:1fr}.slip{padding:14px 12px}}'
   +'@media print{body *{visibility:hidden!important}#slipBox,#slipBox *{visibility:visible!important}#slipBox{position:absolute!important;left:0;top:0;width:100%;background:#fff!important;padding:0!important;display:block!important}#slipBox .noprint{display:none!important}.slip{border:0}}';
  function show(s){
    if(!document.getElementById('slipCss')){var st=document.createElement('style');st.id='slipCss';st.textContent=css;document.head.appendChild(st);}
    var box=document.getElementById('slipBox');if(!box){box=document.createElement('div');box.id='slipBox';box.style.cssText='position:fixed;inset:0;background:#e5e7eb;z-index:50;overflow:auto;padding:14px';document.body.appendChild(box);}
    box.innerHTML='<div class="noprint" style="max-width:760px;margin:0 auto 10px;display:flex;gap:8px"><button id="slipPrint" style="background:#2563eb;color:#fff;border:0;border-radius:8px;padding:9px 16px;font-weight:700;cursor:pointer">Print / Save as PDF</button><button id="slipClose" style="background:#fff;border:1px solid #999;border-radius:8px;padding:9px 16px;font-weight:700;cursor:pointer">Close</button></div>'+html(s);
    box.style.display='block';
    document.getElementById('slipPrint').onclick=function(){window.print();};
    document.getElementById('slipClose').onclick=function(){box.style.display='none';};
    box.scrollTop=0;
  }
  window.PaySlip={html:html,show:show,monthLabel:monthLabel};
})();
