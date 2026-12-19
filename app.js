'use strict';
let S,view='home',period='month',cust={from:'',to:''},F={q:'',type:'',cat:'',wallet:''},tab='w',busy=false,hid=0;
const sys=matchMedia('(prefers-color-scheme:dark)');
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('vi-VN'),vnd=n=>nf.format(n)+' ₫';
const num=v=>{const n=parseInt(String(v).replace(/\D/g,''),10);return Number.isSafeInteger(n)?n:0};
const ICON={home:'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',list:'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',pie:'M21 12A9 9 0 1112 3v9zM15 3.5A9 9 0 0120.5 9H15z',wallet:'M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 7l12-3v3M16 14h2',chart:'M4 20V10M10 20V4M16 20v-7M22 20H2',plus:'M12 5v14M5 12h14',sliders:'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',moon:'M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z',lock:'M5 11h14v10H5zM8 11V7a4 4 0 018 0v4',edit:'M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z',trash:'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6'};
const ic=n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;
const NAV=[['home','Tổng quan','home'],['tx','Giao dịch','list'],['bud','Ngân sách','pie'],['ast','Tài sản','wallet'],['rep','Báo cáo','chart']];
const TYPE={income:'Thu nhập',expense:'Chi tiêu',transfer:'Chuyển ví',goal:'Mục tiêu',debt:'Nợ'};
const WT={cash:'Tiền mặt',bank:'Ngân hàng',ewallet:'Ví điện tử',saving:'Tiết kiệm',custom:'Tùy chỉnh'};
const PAL=['#0f9d74','#34d399','#0b6e53','#6ee7b7','#64748b','#94a3b8','#a7f3d0','#cbd5e1','#d99a10'];
const fdate=s=>s.split('-').reverse().join('/'),pd=s=>new Date(s+'T12:00:00');
const wName=id=>S.wallets.find(w=>w.id===id)?.name||'—';
const bal=w=>balOf(w,S.tx),total=()=>S.wallets.reduce((a,w)=>a+bal(w),0);
const sumA=l=>l.reduce((a,t)=>a+t.amount,0);
const gSaved=g=>g.base+sumA(S.tx.filter(t=>t.goal===g.id)),dPaid=d=>sumA(S.tx.filter(t=>t.debt===d.id));
const debtLeft=k=>S.debts.filter(d=>d.kind===k).reduce((a,d)=>a+d.total-dPaid(d),0);
const save=()=>dbSet(S).catch(()=>toast('Không lưu được dữ liệu trên trình duyệt này'));
function toast(m){const t=$('#toast');t.textContent=m;t.className='on';clearTimeout(toast.i);toast.i=setTimeout(()=>t.className='',2800)}
async function mutate(fn){const nt=fn(S.tx.slice()),bad=negWallet(S,nt);if(bad)return `Ví "${bad.name}" không đủ số dư`;S.tx=nt;await save()}

function range(p){const n=new Date(),t=ymd(n),M=(o,e)=>ymd(new Date(n.getFullYear(),n.getMonth()+o+(e?1:0),e?0:1));
  if(p==='today')return[t,t];
  if(p==='7d'){const d=new Date(n);d.setDate(d.getDate()-6);return[ymd(d),t]}
  if(p==='month')return[M(0),M(0,1)];if(p==='last')return[M(-1),M(-1,1)];
  const a=cust.from||t,b=cust.to||t;return a<=b?[a,b]:[b,a]}
const inR=(t,r)=>t.date>=r[0]&&t.date<=r[1];
const sumT=(r,type)=>sumA(S.tx.filter(t=>t.type===type&&inR(t,r)));
function catData(r){const m={};S.tx.filter(t=>t.type==='expense'&&inR(t,r)).forEach(t=>m[t.cat]=(m[t.cat]||0)+t.amount);return Object.entries(m).map(([k,v])=>({k,v})).sort((a,b)=>b.v-a.v)}
function series(r){const a=pd(r[0]),b=pd(r[1]),days=Math.round((b-a)/864e5)+1,o=[];
  if(days<=62)for(let i=0;i<days;i++){const d=new Date(a);d.setDate(a.getDate()+i);const k=[ymd(d),ymd(d)];o.push({l:d.getDate(),a:sumT(k,'income'),b:sumT(k,'expense')})}
  else for(let d=new Date(a.getFullYear(),a.getMonth(),1);d<=b&&o.length<60;d=new Date(d.getFullYear(),d.getMonth()+1,1)){const k=[ymd(d),ymd(new Date(d.getFullYear(),d.getMonth()+1,0))];o.push({l:d.getMonth()+1,a:sumT(k,'income'),b:sumT(k,'expense')})}
  return o}
const spent=b=>sumA(S.tx.filter(t=>t.type==='expense'&&t.cat===b.cat&&inR(t,range('month'))&&(!b.wallet||t.wallet===b.wallet)));
const lvl=p=>p>=100?'bad':p>=90?'warn2':p>=70?'warn':'';
const MSG={bad:'Đã vượt ngân sách',warn2:'Đã dùng trên 90% ngân sách',warn:'Đã dùng trên 70% ngân sách','':''};

// ---------- thành phần giao diện ----------
const card=(t,b,x='')=>`<section class="card"><h2>${t}${x}</h2>${b}</section>`;
const none=m=>`<p class="none">${m}</p>`;
const bar=(p,c='')=>`<div class="pb"><i class="${c}" style="width:${Math.min(100,Math.max(0,p))}%"></i></div>`;
const wopts=(sel,blank)=>(blank?`<option value="">${blank}</option>`:'')+S.wallets.map(w=>`<option value="${w.id}" ${w.id===sel?'selected':''}>${esc(w.name)}</option>`).join('');
function bars(d){const W=320,H=130,m=Math.max(1,...d.flatMap(x=>[x.a,x.b])),n=d.length,bw=W/n;
  if(!d.some(x=>x.a||x.b))return none('Chưa có thu chi trong khoảng thời gian này.');
  return `<svg class="chart" viewBox="0 0 ${W} ${H+16}" role="img" aria-label="Biểu đồ dòng tiền">`+d.map((x,i)=>{const ha=x.a/m*H,hb=x.b/m*H,X=i*bw;
    return `<rect x="${X+bw*.1}" y="${H-ha}" width="${bw*.38}" height="${ha}" rx="2" fill="var(--g)"/><rect x="${X+bw*.5}" y="${H-hb}" width="${bw*.38}" height="${hb}" rx="2" fill="var(--x)"/>`+(n<=12||i%Math.ceil(n/10)===0?`<text x="${X+bw/2}" y="${H+12}" text-anchor="middle">${x.l}</text>`:'')}).join('')+`</svg><div class="lgd"><span><i style="background:var(--g)"></i>Thu</span><span><i style="background:var(--x)"></i>Chi</span></div>`}
function donut(items){const t=sumA(items.map(i=>({amount:i.v})));if(!t)return none('Chưa có chi tiêu trong khoảng thời gian này.');let off=0;
  return `<svg class="donut" viewBox="0 0 42 42" role="img" aria-label="Chi tiêu theo danh mục">`+items.map((i,k)=>{const p=i.v/t*100,s=`<circle r="15.9155" cx="21" cy="21" fill="none" stroke="${PAL[k%PAL.length]}" stroke-width="6" stroke-dasharray="${p} ${100-p}" stroke-dashoffset="${-off}"/>`;off+=p;return s}).join('')+`</svg><ul class="lg">`+items.slice(0,8).map((i,k)=>`<li><i style="background:${PAL[k%PAL.length]}"></i>${esc(i.k)}<b>${Math.round(i.v/t*100)}%</b><span>${vnd(i.v)}</span></li>`).join('')+`</ul>`}
const chips=()=>`<div class="chips">`+[['today','Hôm nay'],['7d','7 ngày'],['month','Tháng này'],['last','Tháng trước'],['cust','Tùy chỉnh']].map(([k,l])=>`<button class="${period===k?'on':''}" data-act="period" data-p="${k}">${l}</button>`).join('')+`</div>`+(period==='cust'?`<div class="row" style="margin-bottom:12px"><input type="date" data-cust="from" aria-label="Từ ngày" value="${range('cust')[0]}"><input type="date" data-cust="to" aria-label="Đến ngày" value="${range('cust')[1]}"></div>`:'');
function txRow(t){const ed=['income','expense','transfer'].includes(t.type);
  const title=t.type==='transfer'?`${wName(t.wallet)} → ${wName(t.to)}`:t.type==='goal'?(t.amount>0?'Gửi vào mục tiêu':'Rút khỏi mục tiêu'):t.type==='debt'?'Thanh toán nợ':t.cat;
  const sign=t.type==='income'||(t.type==='debt'&&t.dir==='in')?'+':t.type==='expense'||t.type==='goal'&&t.amount>0||(t.type==='debt'&&t.dir==='out')?'-':'';
  const cls=sign==='+'?'pos':sign==='-'?'neg':'';
  return `<div class="tx"><div class="dot ${t.type}">${esc(title[0])}</div><div class="tm"><b>${esc(title)}</b><small>${fdate(t.date)}, ${esc(wName(t.wallet))}${t.note?', '+esc(t.note):''}</small></div><div class="am ${cls}">${sign}${vnd(Math.abs(t.amount))}</div>${ed?`<button class="ib" data-act="editTx" data-id="${t.id}" aria-label="Sửa">${ic('edit')}</button>`:''}<button class="ib" data-act="delTx" data-id="${t.id}" aria-label="Xóa">${ic('trash')}</button></div>`}
const recent=n=>[...S.tx].sort((a,b)=>b.date.localeCompare(a.date)||b.ts-a.ts).slice(0,n);
function budRow(b,edit){const s=spent(b),p=Math.round(s/b.limit*100),l=lvl(p);
  return `<div class="card"><h2>${esc(b.cat)}${b.wallet?` <small style="font-weight:400;color:var(--mu)">${esc(wName(b.wallet))}</small>`:''}<span>${p}%</span></h2>${bar(p,l)}<div class="sp"><span>Đã dùng ${vnd(s)}</span><span>${b.limit>=s?'Còn '+vnd(b.limit-s):'Vượt '+vnd(s-b.limit)}</span></div><div class="sp"><span>Ngân sách ${vnd(b.limit)}</span></div>${l?`<p class="warn-t ${l==='bad'?'bad':''}">${MSG[l]}</p>`:''}${edit?`<div class="acts"><button class="btn ghost sm" data-act="editBud" data-id="${b.id}">Sửa</button><button class="btn red sm" data-act="delBud" data-id="${b.id}">Xóa</button></div>`:''}</div>`}
function goalRow(g,edit){const v=gSaved(g),p=Math.round(v/g.target*100);
  return `<div class="card"><h2>${esc(g.name)}<span>${p}%</span></h2>${bar(p)}<div class="sp"><span>${vnd(v)}</span><span>Mục tiêu ${vnd(g.target)}</span></div>${g.deadline?`<div class="sp"><span>Thời hạn ${fdate(g.deadline)}${g.deadline<today()&&v<g.target?', đã quá hạn':''}</span></div>`:''}${edit?`<div class="acts"><button class="btn sm" data-act="goalIn" data-id="${g.id}">Thêm tiền</button><button class="btn ghost sm" data-act="goalOut" data-id="${g.id}">Rút tiền</button><button class="btn ghost sm" data-act="editGoal" data-id="${g.id}">Sửa</button><button class="btn red sm" data-act="delGoal" data-id="${g.id}">Xóa</button></div>`:''}</div>`}
function debtRow(d,edit){const p=dPaid(d),left=d.total-p,h=S.tx.filter(t=>t.debt===d.id).sort((a,b)=>b.date.localeCompare(a.date));
  return `<div class="card"><h2>${esc(d.name)}<span style="font-weight:400;font-size:.8rem;color:var(--mu)">${d.kind==='owe'?'Bạn nợ':'Nợ bạn'}</span></h2>${bar(Math.round(p/d.total*100))}<div class="sp"><span>Đã trả ${vnd(p)}</span><span>Còn lại ${vnd(left)}</span></div><div class="sp"><span>Tổng ${vnd(d.total)}${d.due?', hạn '+fdate(d.due):''}${d.due&&d.due<today()&&left>0?' (quá hạn)':''}</span></div>${d.note?`<div class="sp"><span>${esc(d.note)}</span></div>`:''}${edit?`<div class="acts">${left>0?`<button class="btn sm" data-act="debtPay" data-id="${d.id}">${d.kind==='owe'?'Ghi nhận trả nợ':'Ghi nhận thu nợ'}</button>`:''}<button class="btn ghost sm" data-act="editDebt" data-id="${d.id}">Sửa</button><button class="btn red sm" data-act="delDebt" data-id="${d.id}">Xóa</button></div>${h.length?`<details><summary>Lịch sử thanh toán (${h.length})</summary>${h.map(txRow).join('')}</details>`:''}`:''}</div>`}

// ---------- các màn hình ----------
function home(){const r=range(period),inc=sumT(r,'income'),exp=sumT(r,'expense'),left=inc-exp,rate=inc?Math.max(0,Math.round(left/inc*100)):0;
  const bs=S.budgets.filter(b=>spent(b)/b.limit>=.7);
  return `<section class="hero"><small>Tổng số dư</small><b>${vnd(total())}</b><div class="hg"><span>Thu nhập<br><i>${vnd(inc)}</i></span><span>Chi tiêu<br><i>${vnd(exp)}</i></span><span>Còn lại<br><i>${vnd(left)}</i></span><span>Tỷ lệ tiết kiệm<br><i>${rate}%</i></span></div></section>`+chips()+
  card('Dòng tiền',bars(series(r)))+card('Chi tiêu theo danh mục',donut(catData(r)))+
  card('Giao dịch gần đây',recent(5).map(txRow).join('')||none('Chưa có giao dịch. Nhấn + để thêm giao dịch đầu tiên.'))+
  (bs.length?`<h3 class="day">Ngân sách sắp vượt</h3>`+bs.map(b=>budRow(b)).join(''):'')+
  (S.goals.length?`<h3 class="day">Mục tiêu tiết kiệm</h3>`+S.goals.slice(0,2).map(g=>goalRow(g)).join(''):'')+
  card('Nợ',`<div class="sp"><span>Tổng nợ phải trả</span><b style="color:var(--tx)">${vnd(debtLeft('owe'))}</b></div><div class="sp" style="margin-top:6px"><span>Người khác nợ bạn</span><b style="color:var(--tx)">${vnd(debtLeft('lent'))}</b></div>`)}
function txView(){return chips()+`<div class="flt"><input type="search" data-f="q" placeholder="Tìm theo ghi chú, danh mục, ví" value="${esc(F.q)}"><select data-f="type" aria-label="Loại"><option value="">Mọi loại</option>${Object.entries(TYPE).map(([k,v])=>`<option value="${k}" ${F.type===k?'selected':''}>${v}</option>`).join('')}</select><select data-f="cat" aria-label="Danh mục"><option value="">Mọi danh mục</option>${[...new Set([...S.cats.income,...S.cats.expense])].map(c=>`<option ${F.cat===c?'selected':''}>${esc(c)}</option>`).join('')}</select><select data-f="wallet" aria-label="Ví"><option value="">Mọi ví</option>${wopts(F.wallet)}</select></div><div id="txl"></div>`}
function renderList(){const r=range(period),q=F.q.trim().toLowerCase();
  const l=S.tx.filter(t=>inR(t,r)&&(!F.type||t.type===F.type)&&(!F.cat||t.cat===F.cat)&&(!F.wallet||t.wallet===F.wallet||t.to===F.wallet)&&(!q||[t.note,t.cat,wName(t.wallet),t.to?wName(t.to):''].join(' ').toLowerCase().includes(q))).sort((a,b)=>b.date.localeCompare(a.date)||b.ts-a.ts);
  let h='',d='';for(const t of l){if(t.date!==d){d=t.date;h+=`<h3 class="day">${fdate(d)}</h3>`}h+=txRow(t)}
  $('#txl').innerHTML=l.length?`<p class="sum">${l.length} giao dịch, thu ${vnd(sumA(l.filter(t=>t.type==='income')))}, chi ${vnd(sumA(l.filter(t=>t.type==='expense')))}</p>`+h:none('Không có giao dịch phù hợp bộ lọc.')}
function budView(){const m=new Date().toLocaleDateString('vi-VN',{month:'long',year:'numeric'});
  return `<div class="row" style="margin-bottom:12px"><p class="none">Ngân sách ${m}</p><button class="btn sm" data-act="addBud" style="flex:none">Tạo ngân sách</button></div>`+(S.budgets.map(b=>budRow(b,1)).join('')||none('Chưa có ngân sách. Đặt hạn mức cho một danh mục để được cảnh báo khi chi vượt 70%, 90% và 100%.'))}
function astView(){
  const t=`<div class="chips">${[['w','Ví'],['g','Mục tiêu'],['d','Nợ']].map(([k,l])=>`<button class="${tab===k?'on':''}" data-act="tab" data-t="${k}">${l}</button>`).join('')}</div>`;
  if(tab==='g')return t+`<div class="acts" style="margin:0 0 12px"><button class="btn sm" data-act="addGoal">Tạo mục tiêu</button></div>`+(S.goals.map(g=>goalRow(g,1)).join('')||none('Chưa có mục tiêu. Ví dụ: Mua laptop, 30.000.000 ₫.'));
  if(tab==='d')return t+`<div class="acts" style="margin:0 0 12px"><button class="btn sm" data-act="addDebt">Thêm khoản nợ</button></div>`+card('Tổng quan nợ',`<div class="sp"><span>Bạn còn nợ</span><b style="color:var(--tx)">${vnd(debtLeft('owe'))}</b></div><div class="sp" style="margin-top:6px"><span>Người khác nợ bạn</span><b style="color:var(--tx)">${vnd(debtLeft('lent'))}</b></div>`)+(S.debts.map(d=>debtRow(d,1)).join('')||none('Chưa có khoản nợ nào.'));
  return t+`<section class="hero"><small>Tổng tài sản trong các ví</small><b style="margin-bottom:0">${vnd(total())}</b></section><div class="acts" style="margin:0 0 12px"><button class="btn sm" data-act="addWallet">Tạo ví</button><button class="btn ghost sm" data-act="transfer">Chuyển tiền giữa các ví</button></div>`+
  (S.wallets.map(w=>`<div class="card"><div class="tx" style="border:0;padding:0"><div class="wstripe" style="background:${esc(w.color)}"></div><div class="tm"><b>${esc(w.name)}</b><small>${WT[w.type]||'Tùy chỉnh'}</small></div><div class="am">${vnd(bal(w))}</div></div><div class="acts"><button class="btn ghost sm" data-act="walletHist" data-id="${w.id}">Lịch sử</button><button class="btn ghost sm" data-act="editWallet" data-id="${w.id}">Sửa</button><button class="btn red sm" data-act="delWallet" data-id="${w.id}">Xóa</button></div></div>`).join('')||none('Chưa có ví. Tạo ví đầu tiên để bắt đầu ghi giao dịch.'))}
function repView(){const r=range(period),inc=sumT(r,'income'),exp=sumT(r,'expense'),cd=catData(r),M=p=>{const q=range(p);return[sumT(q,'income'),sumT(q,'expense')]},[ci,ce]=M('month'),[li,le]=M('last');
  const ch=(a,b)=>b?`${a>=b?'+':''}${Math.round((a-b)/b*100)}%`:'—',rt=(i,e)=>i?Math.max(0,Math.round((i-e)/i*100))+'%':'0%';
  const row=(l,a,b)=>`<div class="sp" style="padding:6px 0"><span>${l}</span><span>${vnd(a)} (trước: ${vnd(b)}, ${ch(a,b)})</span></div>`;
  return chips()+card('Thu nhập và chi tiêu',`<div class="sp"><span>Thu nhập</span><b class="pos">${vnd(inc)}</b></div><div class="sp" style="margin-top:6px"><span>Chi tiêu</span><b class="neg">${vnd(exp)}</b></div><div class="sp" style="margin-top:6px"><span>Tỷ lệ tiết kiệm</span><b style="color:var(--tx)">${rt(inc,exp)}</b></div>${cd[0]?`<div class="sp" style="margin-top:6px"><span>Chi nhiều nhất</span><b style="color:var(--tx)">${esc(cd[0].k)}, ${vnd(cd[0].v)}</b></div>`:''}`)+
  card('Dòng tiền theo '+(series(r).length>31?'tháng':'ngày'),bars(series(r)))+card('Chi tiêu theo danh mục',donut(cd))+
  card('Tháng này so với tháng trước',row('Thu nhập',ci,li)+row('Chi tiêu',ce,le)+`<div class="sp" style="padding:6px 0"><span>Tỷ lệ tiết kiệm</span><span>${rt(ci,ce)} (trước: ${rt(li,le)})</span></div>`)+
  `<button class="btn" data-act="csv" style="width:100%">Xuất giao dịch ra CSV</button>`}
function setView(){const th=S.settings.theme,custom=['income','expense'].flatMap(k=>S.cats[k].filter(c=>!DEF_CATS[k].includes(c)).map(c=>[k,c]));
  return `<div class="set"><button class="btn" data-act="theme"><span>Giao diện</span><span>${{auto:'Tự động',light:'Sáng',dark:'Tối'}[th]}</span></button><button class="btn" data-act="pin"><span>${S.settings.pin?'Đổi PIN':'Đặt PIN khóa ứng dụng'}</span></button>${S.settings.pin?`<button class="btn" data-act="unpin"><span>Tắt PIN</span></button><button class="btn" data-act="lockNow"><span>Khóa ngay</span></button>`:''}<button class="btn" data-act="addCat"><span>Thêm danh mục riêng</span></button><button class="btn" data-act="backup"><span>Sao lưu dữ liệu (JSON)</span></button><button class="btn" data-act="restore"><span>Khôi phục từ tệp sao lưu</span></button><button class="btn" data-act="csv"><span>Xuất giao dịch ra CSV</span></button><button class="btn" data-act="audit"><span>Kiểm tra tính nhất quán dữ liệu</span></button><button class="btn red" data-act="reset"><span>Xóa toàn bộ dữ liệu</span></button></div>`+(custom.length?card('Danh mục riêng',custom.map(([k,c])=>`<div class="tx"><div class="tm"><b>${esc(c)}</b><small>${TYPE[k]}</small></div><button class="ib" data-act="delCat" data-k="${k}" data-n="${esc(c)}" aria-label="Xóa danh mục">${ic('trash')}</button></div>`).join('')):'')+`<p class="none" style="margin-top:14px">FINMATE lưu dữ liệu ngay trên thiết bị này. Hãy sao lưu định kỳ, vì xóa dữ liệu trình duyệt sẽ xóa luôn dữ liệu ứng dụng.</p>`}

function render(){
  document.documentElement.dataset.theme=S.settings.theme==='auto'?(sys.matches?'dark':'light'):S.settings.theme;
  const nav=NAV.map(([k,l,i])=>`<button class="${view===k?'on':''}" data-act="go" data-v="${k}">${ic(i)}<span>${l}</span></button>`).join('');
  $('#nav').innerHTML=nav;$('#side').innerHTML=`<div class="brand">FINMATE</div>`+nav;$('#fab').innerHTML=ic('plus');
  const T={home:'Tổng quan',tx:'Giao dịch',bud:'Ngân sách',ast:'Tài sản',rep:'Báo cáo',set:'Cài đặt'},V={home,tx:txView,bud:budView,ast:astView,rep:repView,set:setView};
  $('#main').innerHTML=`<header><h1>${T[view]}</h1><div class="hb"><button class="ib" data-act="theme" aria-label="Đổi giao diện">${ic('moon')}</button>${S.settings.pin?`<button class="ib" data-act="lockNow" aria-label="Khóa ứng dụng">${ic('lock')}</button>`:''}<button class="ib" data-act="go" data-v="set" aria-label="Cài đặt">${ic('sliders')}</button></div></header>${V[view]()}`;
  $('#fab').hidden=view==='set';if(view==='tx')renderList()}

// ---------- hộp thoại biểu mẫu ----------
function sheet(title,body,fn,ok='Lưu'){const s=$('#sheet');s.hidden=false;
  s.innerHTML=`<div class="bk" data-act="close"></div><form class="pan"><h3>${title}</h3>${body}<p class="err" id="err" role="alert"></p><div class="row"><button type="button" class="btn ghost" data-act="close">Hủy</button><button class="btn">${ok}</button></div></form>`;
  const f=s.querySelector('form');f.onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;
    try{const r=await fn(new FormData(f));if(r)$('#err').textContent=r;else{closeSheet();render()}}catch(x){$('#err').textContent='Có lỗi xảy ra, vui lòng thử lại.'}finally{busy=false}};
  f.querySelector('input:not([type=radio]),select')?.focus();return f}
const closeSheet=()=>{const s=$('#sheet');s.hidden=true;s.innerHTML=''};
const money=(n)=>n?nf.format(n):'';
const DATE_OK=d=>/^\d{4}-\d\d-\d\d$/.test(d);

function txForm(t,pre){const e=!!t&&!!t.id,type=t?.type||pre||'expense';
  const f=sheet(e?'Sửa giao dịch':'Thêm giao dịch',`<div class="seg">${[['expense','Chi tiêu'],['income','Thu nhập'],['transfer','Chuyển ví']].map(([k,l])=>`<label><input type="radio" name="type" value="${k}" ${type===k?'checked':''}><span>${l}</span></label>`).join('')}</div><label>Số tiền (₫)<input class="money" name="amount" inputmode="numeric" required placeholder="0" value="${money(t?.amount)}"></label><label id="lc">Danh mục<select name="cat"></select></label><label>Ví <span id="lw"></span><select name="wallet">${wopts(t?.wallet)}</select></label><label id="lt">Ví nhận<select name="to">${wopts(t?.to)}</select></label><label>Ngày<input type="date" name="date" required value="${t?.date||today()}"></label><label>Ghi chú<input name="note" maxlength="120" value="${esc(t?.note||'')}"></label>`,
  async fd=>{const ty=fd.get('type'),amount=num(fd.get('amount')),date=fd.get('date'),w=fd.get('wallet'),to=fd.get('to');
    if(amount<=0)return 'Nhập số tiền lớn hơn 0';if(!DATE_OK(date))return 'Chọn ngày hợp lệ';if(!w)return 'Chọn ví';
    if(ty==='transfer'&&(!to||to===w))return 'Ví nhận phải khác ví nguồn';
    const n={id:e?t.id:uid(),ts:e?t.ts:Date.now(),type:ty,amount,date,wallet:w,note:fd.get('note').trim()};
    if(ty==='transfer')n.to=to;else n.cat=fd.get('cat');
    const er=await mutate(l=>e?l.map(x=>x.id===n.id?n:x):[...l,n]);if(er)return er;
    if(ty==='expense')budgetToast(n)});
  const sync=()=>{const ty=f.elements.type.value,c=f.elements.cat;c.innerHTML=(S.cats[ty]||[]).map(x=>`<option ${x===t?.cat?'selected':''}>${esc(x)}</option>`).join('');$('#lc').hidden=ty==='transfer';$('#lt').hidden=ty!=='transfer';$('#lw').textContent=ty==='transfer'?'nguồn':ty==='income'?'nhận tiền':'thanh toán'};
  f.addEventListener('change',e=>{if(e.target.name==='type')sync()});sync()}
function budgetToast(n){for(const b of S.budgets){if(b.cat!==n.cat||(b.wallet&&b.wallet!==n.wallet))continue;const p=Math.round(spent(b)/b.limit*100),l=lvl(p);if(l)toast(`${b.cat}: ${MSG[l].toLowerCase()} (${p}%)`)}}
function walletForm(w){sheet(w?'Sửa ví':'Tạo ví',`<label>Tên ví<input name="name" required maxlength="30" value="${esc(w?.name||'')}"></label><label>Loại ví<select name="type">${Object.entries(WT).map(([k,v])=>`<option value="${k}" ${w?.type===k?'selected':''}>${v}</option>`).join('')}</select></label><label>Số dư ban đầu (₫)<input class="money" name="initial" inputmode="numeric" placeholder="0" value="${money(w?.initial)}"></label><label>Màu<input type="color" name="color" value="${w?.color||'#0f9d74'}"></label>`,
  async fd=>{const name=fd.get('name').trim();if(!name)return 'Nhập tên ví';if(S.wallets.some(x=>x.id!==w?.id&&x.name.toLowerCase()===name.toLowerCase()))return 'Đã có ví trùng tên';
    const nw={id:w?.id||uid(),name,type:fd.get('type'),initial:num(fd.get('initial')),color:fd.get('color')};
    if(balOf(nw,S.tx)<0)return 'Số dư ban đầu quá thấp so với các giao dịch đã có';
    S.wallets=w?S.wallets.map(x=>x.id===w.id?nw:x):[...S.wallets,nw];await save()})}
function budForm(b){sheet(b?'Sửa ngân sách':'Tạo ngân sách tháng',`<label>Danh mục<select name="cat">${S.cats.expense.map(c=>`<option ${c===b?.cat?'selected':''}>${esc(c)}</option>`).join('')}</select></label><label>Hạn mức (₫)<input class="money" name="limit" inputmode="numeric" required value="${money(b?.limit)}"></label><label>Áp dụng cho ví<select name="wallet">${wopts(b?.wallet,'Tất cả ví')}</select></label>`,
  async fd=>{const limit=num(fd.get('limit')),cat=fd.get('cat'),wallet=fd.get('wallet');if(limit<=0)return 'Nhập hạn mức lớn hơn 0';
    if(S.budgets.some(x=>x.id!==b?.id&&x.cat===cat&&x.wallet===wallet))return 'Đã có ngân sách cho danh mục và ví này';
    const nb={id:b?.id||uid(),cat,limit,wallet};S.budgets=b?S.budgets.map(x=>x.id===b.id?nb:x):[...S.budgets,nb];await save()})}
function goalForm(g){sheet(g?'Sửa mục tiêu':'Tạo mục tiêu',`<label>Tên mục tiêu<input name="name" required maxlength="40" placeholder="Mua laptop" value="${esc(g?.name||'')}"></label><label>Số tiền cần đạt (₫)<input class="money" name="target" inputmode="numeric" required value="${money(g?.target)}"></label><label>Đã có sẵn (₫)<input class="money" name="base" inputmode="numeric" placeholder="0" value="${money(g?.base)}"></label><label>Thời hạn<input type="date" name="deadline" value="${g?.deadline||''}"></label>`,
  async fd=>{const target=num(fd.get('target')),name=fd.get('name').trim();if(!name||target<=0)return 'Nhập tên và số tiền cần đạt';
    const ng={id:g?.id||uid(),name,target,base:num(fd.get('base')),deadline:fd.get('deadline')||''};S.goals=g?S.goals.map(x=>x.id===g.id?ng:x):[...S.goals,ng];await save()})}
function goalMove(g,dir){sheet(dir>0?`Thêm tiền vào "${esc(g.name)}"`:`Rút tiền khỏi "${esc(g.name)}"`,`<label>Số tiền (₫)<input class="money" name="amount" inputmode="numeric" required></label><label>${dir>0?'Lấy tiền từ ví':'Trả tiền về ví'}<select name="wallet">${wopts()}</select></label>`,
  async fd=>{const a=num(fd.get('amount'));if(a<=0)return 'Nhập số tiền lớn hơn 0';if(dir<0&&a>gSaved(g))return 'Số tiền rút vượt quá số đã tiết kiệm';
    return mutate(l=>[...l,{id:uid(),ts:Date.now(),type:'goal',goal:g.id,amount:dir*a,date:today(),wallet:fd.get('wallet'),note:g.name}])},dir>0?'Thêm tiền':'Rút tiền')}
function debtForm(d){sheet(d?'Sửa khoản nợ':'Thêm khoản nợ',`${d?'':`<label>Loại<select name="kind"><option value="owe">Bạn nợ người khác (vay, phải trả)</option><option value="lent">Người khác nợ bạn</option></select></label>`}<label>Tên khoản nợ<input name="name" required maxlength="40" value="${esc(d?.name||'')}"></label><label>Tổng tiền (₫)<input class="money" name="total" inputmode="numeric" required value="${money(d?.total)}"></label><label>Ngày đến hạn<input type="date" name="due" value="${d?.due||''}"></label><label>Ghi chú<input name="note" maxlength="120" value="${esc(d?.note||'')}"></label>`,
  async fd=>{const total=num(fd.get('total')),name=fd.get('name').trim();if(!name||total<=0)return 'Nhập tên và tổng tiền';if(d&&total<dPaid(d))return 'Tổng tiền không được nhỏ hơn số đã trả';
    const nd={id:d?.id||uid(),kind:d?.kind||fd.get('kind'),name,total,due:fd.get('due')||'',note:fd.get('note').trim()};S.debts=d?S.debts.map(x=>x.id===d.id?nd:x):[...S.debts,nd];await save()})}
function debtPay(d){const left=d.total-dPaid(d),owe=d.kind==='owe';sheet(owe?'Ghi nhận trả nợ':'Ghi nhận thu nợ',`<p class="none">Còn lại ${vnd(left)}</p><label>Số tiền (₫)<input class="money" name="amount" inputmode="numeric" required></label><label>Ví ${owe?'trả tiền':'nhận tiền'}<select name="wallet">${wopts('','Không ảnh hưởng ví nào')}</select></label><label>Ngày<input type="date" name="date" value="${today()}" required></label><label>Ghi chú<input name="note" maxlength="120"></label>`,
  async fd=>{const a=num(fd.get('amount')),date=fd.get('date');if(a<=0)return 'Nhập số tiền lớn hơn 0';if(a>left)return 'Số tiền vượt quá số còn lại';if(!DATE_OK(date))return 'Chọn ngày hợp lệ';
    return mutate(l=>[...l,{id:uid(),ts:Date.now(),type:'debt',debt:d.id,dir:owe?'out':'in',amount:a,date,wallet:fd.get('wallet'),note:fd.get('note').trim()}])})}

// ---------- bảo mật PIN ----------
const enc=s=>new TextEncoder().encode(s);
async function kdf(p,salt){const k=await crypto.subtle.importKey('raw',enc(p),'PBKDF2',false,['deriveBits']);return[...new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc(salt),iterations:150000,hash:'SHA-256'},k,256))].map(b=>b.toString(16).padStart(2,'0')).join('')}
const mkPin=async p=>{const salt=uid()+uid();return{salt,hash:await kdf(p,salt)}};
const chkPin=async p=>{try{return !!S.settings.pin&&await kdf(p,S.settings.pin.salt)===S.settings.pin.hash}catch{return false}};
function pinForm(){const has=!!S.settings.pin;sheet(has?'Đổi PIN':'Đặt PIN',`${has?'<label>PIN hiện tại<input name="old" type="password" inputmode="numeric" maxlength="6" autocomplete="off"></label>':''}<label>PIN mới (4 đến 6 chữ số)<input name="p1" type="password" inputmode="numeric" maxlength="6" autocomplete="off" required></label><label>Nhập lại PIN mới<input name="p2" type="password" inputmode="numeric" maxlength="6" autocomplete="off" required></label>`,
  async fd=>{if(!crypto.subtle)return 'Cần mở bằng HTTPS (ví dụ GitHub Pages) hoặc localhost để dùng PIN.';if(has&&!await chkPin(fd.get('old')))return 'PIN hiện tại không đúng';
    const p=fd.get('p1');if(!/^\d{4,6}$/.test(p))return 'PIN gồm 4 đến 6 chữ số';if(p!==fd.get('p2'))return 'Hai lần nhập PIN chưa khớp';S.settings.pin=await mkPin(p);await save();toast('Đã lưu PIN')})}
function lock(){$('#app').hidden=true;closeSheet();const l=$('#lock');l.hidden=false;
  l.innerHTML=`<form class="pan"><h3>FINMATE</h3><p class="none">Nhập PIN để mở khóa</p><input name="p" type="password" inputmode="numeric" maxlength="6" autocomplete="off" aria-label="PIN"><p class="err" id="lerr" role="alert"></p><button class="btn">Mở khóa</button></form>`;
  const f=l.querySelector('form');f.p.focus();f.onsubmit=async e=>{e.preventDefault();if(await chkPin(f.p.value)){l.hidden=true;l.innerHTML='';$('#app').hidden=false;render()}else{$('#lerr').textContent='PIN không đúng';f.p.value=''}}}

// ---------- sao lưu, CSV, hành động ----------
function download(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function csv(){const q=v=>{if(typeof v==='number')return v;v=String(v??'');if(/^[=+\-@\t\r]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
  const rows=[['Ngày','Loại','Danh mục','Ví','Ví nhận','Số tiền (VND)','Ghi chú'],...[...S.tx].sort((a,b)=>a.date.localeCompare(b.date)||a.ts-b.ts).map(t=>[t.date,TYPE[t.type],t.cat||'',wName(t.wallet),t.to?wName(t.to):'',t.amount,t.note||''])];
  download('finmate-giao-dich.csv','\ufeff'+rows.map(r=>r.map(q).join(',')).join('\r\n'),'text/csv;charset=utf-8')}
function backup(){const{pin,...settings}=S.settings;download(`finmate-backup-${today()}.json`,JSON.stringify({app:'finmate',version:1,exportedAt:new Date().toISOString(),data:{...S,settings}}),'application/json');toast('Đã tạo tệp sao lưu (chưa mã hóa, hãy cất giữ cẩn thận)')}
function restore(){const i=document.createElement('input');i.type='file';i.accept='.json,application/json';i.onchange=async()=>{try{const j=JSON.parse(await i.files[0].text()),d=j.data||j,e=validate(d);if(e)return toast('Không khôi phục được: '+e);
  if(!confirm(`Khôi phục sẽ thay thế toàn bộ dữ liệu hiện tại bằng bản sao lưu (${d.wallets.length} ví, ${d.tx.length} giao dịch). Tiếp tục?`))return;
  S={...newState(),...d,settings:{theme:d.settings?.theme||'auto',pin:S.settings.pin}};await save();view='home';render();toast('Đã khôi phục dữ liệu')}catch{toast('Tệp sao lưu không đọc được')}};i.click()}
const sel=(d,l)=>l.find(x=>x.id===d.id);
const ACT={
  go:d=>{view=d.v;scrollTo(0,0);render()},
  theme:()=>{const o=['auto','light','dark'];S.settings.theme=o[(o.indexOf(S.settings.theme)+1)%3];save();render()},
  close:closeSheet,period:d=>{period=d.p;render()},tab:d=>{tab=d.t;render()},
  addTx:()=>S.wallets.length?txForm():toast('Hãy tạo ví trước khi thêm giao dịch'),
  transfer:()=>S.wallets.length>1?txForm(null,'transfer'):toast('Cần ít nhất hai ví để chuyển tiền'),
  editTx:d=>txForm(sel(d,S.tx)),
  delTx:async d=>{if(!confirm('Xóa giao dịch này? Số dư ví sẽ được tính lại.'))return;const e=await mutate(l=>l.filter(t=>t.id!==d.id));e?toast(e):(render(),toast('Đã xóa giao dịch'))},
  addWallet:()=>walletForm(),editWallet:d=>walletForm(sel(d,S.wallets)),
  walletHist:d=>{F={q:'',type:'',cat:'',wallet:d.id};period='cust';cust={from:'2000-01-01',to:today()};view='tx';render()},
  delWallet:async d=>{const n=S.tx.filter(t=>t.wallet===d.id||t.to===d.id).length;if(n)return toast(`Ví còn ${n} giao dịch liên quan. Hãy xóa hoặc chuyển các giao dịch đó trước.`);
    if(!confirm('Xóa ví này?'))return;S.wallets=S.wallets.filter(w=>w.id!==d.id);S.budgets=S.budgets.filter(b=>b.wallet!==d.id);await save();render()},
  addBud:()=>budForm(),editBud:d=>budForm(sel(d,S.budgets)),
  delBud:async d=>{if(!confirm('Xóa ngân sách này?'))return;S.budgets=S.budgets.filter(b=>b.id!==d.id);await save();render()},
  addGoal:()=>goalForm(),editGoal:d=>goalForm(sel(d,S.goals)),goalIn:d=>S.wallets.length?goalMove(sel(d,S.goals),1):toast('Hãy tạo ví trước'),goalOut:d=>S.wallets.length?goalMove(sel(d,S.goals),-1):toast('Hãy tạo ví trước'),
  delGoal:async d=>{if(!confirm('Xóa mục tiêu? Các lần gửi/rút liên quan cũng bị xóa và số dư ví được tính lại.'))return;const e=await mutate(l=>l.filter(t=>t.goal!==d.id));if(e)return toast(e);S.goals=S.goals.filter(g=>g.id!==d.id);await save();render()},
  addDebt:()=>debtForm(),editDebt:d=>debtForm(sel(d,S.debts)),debtPay:d=>debtPay(sel(d,S.debts)),
  delDebt:async d=>{if(!confirm('Xóa khoản nợ? Lịch sử thanh toán liên quan cũng bị xóa và số dư ví được tính lại.'))return;const e=await mutate(l=>l.filter(t=>t.debt!==d.id));if(e)return toast(e);S.debts=S.debts.filter(x=>x.id!==d.id);await save();render()},
  addCat:()=>sheet('Thêm danh mục riêng',`<label>Loại<select name="k"><option value="expense">Chi tiêu</option><option value="income">Thu nhập</option></select></label><label>Tên danh mục<input name="n" required maxlength="30"></label>`,async fd=>{const k=fd.get('k'),n=fd.get('n').trim();if(!n)return 'Nhập tên danh mục';if(S.cats[k].some(c=>c.toLowerCase()===n.toLowerCase()))return 'Danh mục đã tồn tại';S.cats[k].push(n);await save()}),
  delCat:async d=>{if(S.tx.some(t=>t.cat===d.n)||S.budgets.some(b=>b.cat===d.n))return toast('Danh mục đang được dùng, chưa thể xóa');if(!confirm('Xóa danh mục này?'))return;S.cats[d.k]=S.cats[d.k].filter(c=>c!==d.n);await save();render()},
  pin:pinForm,
  unpin:()=>sheet('Tắt PIN',`<label>Nhập PIN hiện tại<input name="p" type="password" inputmode="numeric" maxlength="6" autocomplete="off" required></label>`,async fd=>{if(!await chkPin(fd.get('p')))return 'PIN không đúng';S.settings.pin=null;await save();toast('Đã tắt PIN')},'Tắt PIN'),
  lockNow:lock,csv,backup,restore,
  audit:()=>{const r=audit(S);alert(r.length?'Phát hiện vấn đề:\n- '+r.join('\n- '):`Dữ liệu nhất quán: ${S.wallets.length} ví, ${S.tx.length} giao dịch, mọi số dư khớp với lịch sử giao dịch.`)},
  reset:async()=>{if(!confirm('Xóa TOÀN BỘ dữ liệu trên thiết bị này? Hãy sao lưu trước nếu cần.')||!confirm('Xác nhận lần cuối: hành động này không thể hoàn tác.'))return;const pin=S.settings.pin,th=S.settings.theme;S=newState();S.settings={theme:th,pin};await save();view='home';render();toast('Đã xóa dữ liệu')}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b&&S&&ACT[b.dataset.act])ACT[b.dataset.act](b.dataset,b)});
document.addEventListener('input',e=>{const t=e.target;if(t.classList.contains('money'))t.value=money(num(t.value));
  if(t.dataset.f){F[t.dataset.f]=t.value;renderList()}if(t.dataset.cust){cust[t.dataset.cust]=t.value;render()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#sheet').hidden)closeSheet()});
document.addEventListener('visibilitychange',()=>{if(!S?.settings.pin)return;if(document.hidden)hid=Date.now();else if(hid&&Date.now()-hid>60000&&$('#app').hidden===false)lock()});
sys.addEventListener('change',()=>S&&$('#app').hidden===false&&render());

(async()=>{
  try{S=await dbGet()}catch{}
  if(!S){S=demo();await save()}
  S.settings=S.settings||{theme:'auto',pin:null};navigator.storage?.persist?.();
  S.settings.pin?lock():render();
  if('serviceWorker' in navigator)navigator.serviceWorker.register('service-worker.js').catch(()=>{});
})();
