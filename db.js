'use strict';
// Lưu trữ IndexedDB + mô hình dữ liệu + tính toán số dư. Tiền VND là số nguyên.
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const today=()=>ymd(new Date());
const dAgo=n=>{const d=new Date();d.setDate(d.getDate()-n);return ymd(d)};
let _db;
const _open=()=>new Promise((ok,no)=>{const r=indexedDB.open('finmate',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const dbGet=async()=>{_db=_db||await _open();return new Promise((ok,no)=>{const q=_db.transaction('kv').objectStore('kv').get('state');q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})};
const dbSet=async s=>{_db=_db||await _open();return new Promise((ok,no)=>{const t=_db.transaction('kv','readwrite');t.objectStore('kv').put(s,'state');t.oncomplete=ok;t.onerror=()=>no(t.error)})};

const DEF_CATS={income:['Lương','Thưởng','Kinh doanh','Đầu tư','Thu nhập khác'],expense:['Ăn uống','Di chuyển','Mua sắm','Giải trí','Hóa đơn','Sức khỏe','Giáo dục','Gia đình','Khác']};
const newState=()=>({v:1,settings:{theme:'auto',pin:null},cats:{income:[...DEF_CATS.income],expense:[...DEF_CATS.expense]},wallets:[],tx:[],budgets:[],goals:[],debts:[]});

function demo(){
  const s=newState(),m1=ymd(new Date(new Date().getFullYear(),new Date().getMonth(),1));
  s.wallets=[{id:'w1',name:'Tiền mặt',type:'cash',initial:2000000,color:'#d99a10'},{id:'w2',name:'Vietcombank',type:'bank',initial:15000000,color:'#0f9d74'},{id:'w3',name:'MoMo',type:'ewallet',initial:1500000,color:'#c2418b'},{id:'w4',name:'Quỹ tiết kiệm',type:'saving',initial:10000000,color:'#3b82f6'}];
  const t=(type,amount,date,wallet,cat,note,to)=>({id:uid(),ts:Date.now()+s.tx.length,type,amount,date,wallet,cat,note,...(to?{to}:{})});
  s.tx.push(t('income',20000000,m1,'w2','Lương','Lương tháng'),t('expense',55000,dAgo(0),'w1','Ăn uống','Cà phê và bánh mì'),t('expense',180000,dAgo(1),'w3','Di chuyển','Grab'),t('expense',1250000,dAgo(2),'w2','Mua sắm','Giày chạy bộ'),t('expense',850000,dAgo(3),'w2','Hóa đơn','Điện, nước, internet'),t('expense',320000,dAgo(4),'w1','Ăn uống','Đi chợ'),t('expense',260000,dAgo(5),'w3','Giải trí','Xem phim'),t('income',1500000,dAgo(6),'w2','Thưởng','Thưởng dự án'),{id:uid(),ts:Date.now()+99,type:'transfer',amount:3000000,date:dAgo(2),wallet:'w2',to:'w3',note:'Nạp ví MoMo'});
  s.budgets=[{id:uid(),cat:'Ăn uống',limit:4000000,wallet:''},{id:uid(),cat:'Mua sắm',limit:2000000,wallet:''}];
  const gd=new Date();gd.setMonth(gd.getMonth()+6);
  s.goals=[{id:'g1',name:'Mua laptop',target:30000000,deadline:ymd(gd),base:5000000}];
  const dd=new Date();dd.setDate(dd.getDate()+30);
  s.debts=[{id:'d1',name:'Vay bạn Nam',kind:'owe',total:5000000,due:ymd(dd),note:''},{id:'d2',name:'Minh mượn tiền',kind:'lent',total:2000000,due:ymd(dd),note:'Hẹn trả cuối tháng'}];
  s.tx.push({id:uid(),ts:Date.now()+100,type:'goal',goal:'g1',amount:2000000,date:dAgo(3),wallet:'w2',note:'Mua laptop'},{id:uid(),ts:Date.now()+101,type:'debt',debt:'d1',dir:'out',amount:1000000,date:dAgo(5),wallet:'w2',note:'Trả đợt 1'});
  return s;
}

// Số dư luôn được TÍNH từ số dư ban đầu + giao dịch (không lưu riêng) nên không thể lệch.
const delta=(t,id)=>{
  if(t.type==='income')return t.wallet===id?t.amount:0;
  if(t.type==='expense'||t.type==='goal')return t.wallet===id?-t.amount:0;
  if(t.type==='transfer')return (t.to===id?t.amount:0)-(t.wallet===id?t.amount:0);
  if(t.type==='debt')return t.wallet===id?(t.dir==='in'?t.amount:-t.amount):0;
  return 0;
};
const balOf=(w,tx)=>w.initial+tx.reduce((a,t)=>a+delta(t,w.id),0);
// Ví nào đang >= 0 mà sau thay đổi bị âm thì chặn thay đổi.
const negWallet=(s,nt)=>s.wallets.find(w=>balOf(w,nt)<0&&balOf(w,s.tx)>=0)||null;

const TYPES=['income','expense','transfer','goal','debt'];
function validate(d){
  if(!d||typeof d!=='object')return 'Tệp không hợp lệ';
  for(const k of ['wallets','tx','budgets','goals','debts'])if(!Array.isArray(d[k]))return 'Thiếu dữ liệu: '+k;
  if(!d.cats||!Array.isArray(d.cats.income)||!Array.isArray(d.cats.expense))return 'Thiếu danh mục';
  const W=new Set(d.wallets.map(w=>w.id)),G=new Set(d.goals.map(g=>g.id)),D=new Set(d.debts.map(g=>g.id)),ids=new Set();
  if(W.size!==d.wallets.length)return 'Trùng mã ví';
  for(const w of d.wallets)if(!w.name||!Number.isSafeInteger(w.initial)||w.initial<0)return 'Ví không hợp lệ';
  for(const g of d.goals)if(!Number.isSafeInteger(g.target)||g.target<=0||!Number.isSafeInteger(g.base))return 'Mục tiêu không hợp lệ';
  for(const x of d.debts)if(!Number.isSafeInteger(x.total)||x.total<=0||!['owe','lent'].includes(x.kind))return 'Khoản nợ không hợp lệ';
  for(const b of d.budgets)if(!Number.isSafeInteger(b.limit)||b.limit<=0)return 'Ngân sách không hợp lệ';
  for(const t of d.tx){
    if(ids.has(t.id))return 'Có giao dịch bị trùng mã';ids.add(t.id);
    if(!TYPES.includes(t.type)||!Number.isSafeInteger(t.amount)||t.amount===0||(t.amount<0&&t.type!=='goal'))return 'Giao dịch có loại hoặc số tiền không hợp lệ';
    if(!/^\d{4}-\d\d-\d\d$/.test(t.date))return 'Có ngày giao dịch không hợp lệ';
    if((t.type!=='debt'&&!W.has(t.wallet))||(t.wallet&&!W.has(t.wallet)))return 'Giao dịch trỏ tới ví không tồn tại';
    if(t.type==='transfer'&&(!W.has(t.to)||t.to===t.wallet))return 'Giao dịch chuyển tiền không hợp lệ';
    if(t.type==='goal'&&!G.has(t.goal))return 'Giao dịch trỏ tới mục tiêu không tồn tại';
    if(t.type==='debt'&&(!D.has(t.debt)||!['in','out'].includes(t.dir)))return 'Giao dịch trỏ tới khoản nợ không hợp lệ';
  }
  return '';
}
// Kiểm tra tính nhất quán: trả về danh sách vấn đề (rỗng = ổn).
function audit(s){
  const out=[],e=validate(s);if(e)out.push(e);
  if(!e){s.wallets.forEach(w=>{if(balOf(w,s.tx)<0)out.push(`Ví "${w.name}" đang âm`)});
    s.goals.forEach(g=>{const v=g.base+s.tx.filter(t=>t.goal===g.id).reduce((a,t)=>a+t.amount,0);if(v<0)out.push(`Mục tiêu "${g.name}" bị âm`)});
    s.debts.forEach(d=>{const p=s.tx.filter(t=>t.debt===d.id).reduce((a,t)=>a+t.amount,0);if(p>d.total)out.push(`Khoản nợ "${d.name}" trả vượt tổng`)})}
  return out;
}
