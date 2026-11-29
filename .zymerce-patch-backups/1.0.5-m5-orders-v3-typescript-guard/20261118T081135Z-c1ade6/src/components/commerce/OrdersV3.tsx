'use client';
import {useMemo,useRef,useState} from 'react';
import {Search,Plus,Truck,FileText,Pencil,StickyNote,CalendarDays,Filter,RotateCcw,Check,ChevronLeft,ChevronRight,ExternalLink,X,Phone} from 'lucide-react';
import type {CommerceDB,OrderRecord,StateCode} from '@/commerce/model';
import type {CommerceProps} from './CommerceScreens';
import {bi,money} from '@/lib/i18n';
import {available,availableBundle} from '@/commerce/engine';


const fmt=(paisa:number,language:CommerceProps['locale'])=>money(paisa/100,language);
const labels:Record<StateCode,[string,string]>={new:['পেন্ডিং','Pending'],call:['কল বাকি','Call pending'],confirmed:['কনফার্ম','Confirmed'],packing:['প্যাকিং','Packing'],courier:['কুরিয়ারে','In Courier'],delivered:['ডেলিভারি','Delivered'],returned:['রিটার্ন','Returned'],cancelled:['বাতিল','Cancelled']};
const allStatuses:StateCode[]=['new','call','confirmed','packing','courier','delivered','returned','cancelled'];
type DecisionKind='confirm'|'reason'|'receipt'|'info'|'settlement';
type Decision={title:string;body:string;kind:DecisionKind;confirmText?:string;initial?:string;danger?:boolean;advancePaid?:number};
type DecisionResult={accepted:boolean;reason:string;restock:boolean;deliveryCost:number;extraCost:number;refund:number};
type Row={itemId:string;quantity:number;price:string};
const read=(v:string)=>Math.round(Number(v)*100);
const valid=(v:string)=>Number.isFinite(Number(v))&&Number(v)>=0&&Number.isSafeInteger(read(v));
function OrderComposer({db,locale,existing,send,close,notify}:{db:CommerceDB;locale:CommerceProps['locale'];existing?:OrderRecord;send:CommerceProps['send'];close:()=>void;notify:CommerceProps['notify']}){
 const [name,setName]=useState(existing?.name||'');const [phone,setPhone]=useState(existing?.phone||'');const [address,setAddress]=useState(existing?.address||'');
 const [rows,setRows]=useState<Row[]>(existing?.lines.map(l=>({itemId:l.itemId,quantity:l.quantity,price:String(l.unitPrice/100)}))||[{itemId:'',quantity:1,price:''}]);
 const [shipping,setShipping]=useState(String((existing?.baseShipping??existing?.shipping??0)/100));
 const [discount,setDiscount]=useState(String((existing?.manualDiscount||0)/100));
 const [coupon,setCoupon]=useState(existing?.couponCode||'');const [paid,setPaid]=useState('0');const [working,setWorking]=useState(false);
 const catalog=[...db.products.filter(p=>p.published).map(p=>({id:p.id,name:p.name,price:p.price,stock:available(p)})),...db.bundles.filter(b=>b.active).map(b=>({id:b.id,name:b.name,price:b.price,stock:availableBundle(db,b)}))];
 const itemsSubtotal=rows.reduce((a,r)=>a+(valid(r.price)?read(r.price)*r.quantity:0),0);
 const selectedCoupon=db.coupons.find(c=>c.code===coupon.trim().toUpperCase()&&c.active);
 const couponSaving=selectedCoupon&&itemsSubtotal>=selectedCoupon.minimum?(selectedCoupon.kind==='fixed'?Math.min(itemsSubtotal,selectedCoupon.amount):Math.floor(itemsSubtotal*selectedCoupon.amount/100)):0;
 const estimate=Math.max(0,itemsSubtotal+(valid(shipping)?read(shipping):0)-(valid(discount)?read(discount):0)-couponSaving);
 const update=(i:number,part:Partial<Row>)=>setRows(r=>r.map((x,j)=>i===j?{...x,...part}:x));
 async function submit(){
  if(working)return;
  const actual=rows.filter(r=>r.itemId);
  if(!actual.length||actual.some(r=>!Number.isSafeInteger(r.quantity)||r.quantity<1||!valid(r.price)||read(r.price)<=0)||!valid(shipping)||!valid(discount)||!valid(paid)){notify(bi(locale,'পণ্য, দাম, পরিমাণ ও টাকার ঘর যাচাই করুন।','Check items, prices, quantities and amounts.'));return}
  setWorking(true);
  try{const lines=actual.map(r=>({itemId:r.itemId,quantity:r.quantity,unitPrice:read(r.price)}));
   const ok=await send(existing?'order.edit':'order.create',existing?
   {id:existing.id,lines,address,shipping:read(shipping),manualDiscount:read(discount),couponCode:coupon.trim().toUpperCase()}:
   {name,phone,address,lines,shipping:read(shipping),manualDiscount:read(discount),couponCode:coupon.trim().toUpperCase(),paid:read(paid),source:'Manual'});
   if(ok)close()
  }finally{setWorking(false)}
 }
 return <div className="ov3-editor">
  <div className="ov3-editor-body">
   <section className="ov3-panel"><h3>{bi(locale,'কাস্টমার ও ডেলিভারি','Customer & delivery')}</h3><div className="ov3-two"><label>{bi(locale,'কাস্টমারের নাম','Customer name')}<input disabled={!!existing} value={name} onChange={e=>setName(e.target.value)}/></label><label>{bi(locale,'ফোন','Phone')}<input disabled={!!existing} value={phone} inputMode="tel" onChange={e=>setPhone(e.target.value)}/></label></div><label>{bi(locale,'সম্পূর্ণ ডেলিভারি ঠিকানা','Full delivery address')}<textarea rows={2} value={address} onChange={e=>setAddress(e.target.value)}/></label></section>
   <section className="ov3-panel"><div className="ov3-section-title"><h3>{bi(locale,'অর্ডারের পণ্য','Order items')}</h3><button type="button" onClick={()=>setRows(v=>[...v,{itemId:'',quantity:1,price:''}])}><Plus size={15}/>{bi(locale,'পণ্য যোগ','Add item')}</button></div><div className="ov3-lines"><div className="ov3-line ov3-line-header"><span>SL</span><span>{bi(locale,'পণ্য','Product')}</span><span>{bi(locale,'দাম (৳)','Price (৳)')}</span><span>QTY</span><span>{bi(locale,'সাবটোটাল','Subtotal')}</span><span/></div>{rows.map((r,i)=><div className="ov3-line" key={i}><span>{i+1}</span><select aria-label="Product" value={r.itemId} onChange={e=>{const item=catalog.find(c=>c.id===e.target.value);update(i,{itemId:e.target.value,price:item?String(item.price/100):''})}}><option value="">{bi(locale,'পণ্য নির্বাচন','Choose product')}</option>{catalog.map(c=><option key={c.id} value={c.id}>{c.name} · {fmt(c.price,locale)} · {bi(locale,'স্টক','Stock')} {c.stock}</option>)}</select><input aria-label="Unit price" type="number" min="0.01" step="0.01" value={r.price} onChange={e=>update(i,{price:e.target.value})}/><input aria-label="Quantity" type="number" min="1" step="1" value={r.quantity} onChange={e=>update(i,{quantity:Number(e.target.value)})}/><strong>{fmt(valid(r.price)?read(r.price)*r.quantity:0,locale)}</strong><button aria-label="Remove item" type="button" className="ov3-remove" onClick={()=>setRows(v=>v.length>1?v.filter((_,j)=>i!==j):[{itemId:'',quantity:1,price:''}])}><X size={15}/></button></div>)}</div><p className="ov3-tip">{bi(locale,'নতুন অর্ডার বা পাঠানোর আগের এডিটে ইউনিট দাম পরিবর্তন করা যাবে। সেভ করার সময় স্টক ও টাকার হিসাব যাচাই হবে।','Unit price can be adjusted before dispatch. Stock and financial amounts are validated on save.')}</p></section>
   {!existing&&<section className="ov3-panel"><h3>{bi(locale,'শুরুতে জমা','Initial collection')}</h3><label>{bi(locale,'পরিশোধিত টাকা (৳)','Amount already paid (৳)')}<input type="number" min="0" step="0.01" value={paid} onChange={e=>setPaid(e.target.value)}/></label></section>}
  </div>
  <aside className="ov3-summary"><h3>{bi(locale,'অর্ডারের হিসাব','Order summary')}</h3><label>{bi(locale,'ডেলিভারি চার্জ (৳)','Shipping charge (৳)')}<input type="number" min="0" value={shipping} onChange={e=>setShipping(e.target.value)}/></label><label>{bi(locale,'ম্যানুয়াল ডিসকাউন্ট (৳)','Manual discount (৳)')}<input type="number" min="0" value={discount} onChange={e=>setDiscount(e.target.value)}/></label><label>{bi(locale,'কুপন কোড','Coupon code')}<input value={coupon} onChange={e=>setCoupon(e.target.value.toUpperCase())} placeholder="WELCOME100"/></label><div className="ov3-totals"><div><span>{bi(locale,'পণ্যের মূল্য','Items subtotal')}</span><b>{fmt(itemsSubtotal,locale)}</b></div><div><span>{bi(locale,'ডেলিভারি','Shipping')}</span><b>{fmt(valid(shipping)?read(shipping):0,locale)}</b></div><div><span>{bi(locale,'ছাড়','Discount')}</span><b>-{fmt((valid(discount)?read(discount):0)+couponSaving,locale)}</b></div><div className="ov3-grand"><strong>{bi(locale,'আনুমানিক মোট','Estimated total')}</strong><strong>{fmt(estimate,locale)}</strong></div></div><p className="ov3-tip">{bi(locale,'সর্বশেষ মোট মূল্য, যোগ্য অফার এবং কুপন সার্ভার নিশ্চিত করবে।','Server validates final total and promotional eligibility.')}</p><button type="button" disabled={working} className="ov3-primary" onClick={()=>void submit()}>{working?bi(locale,'সংরক্ষণ হচ্ছে','Saving…'):existing?bi(locale,'অর্ডার আপডেট করুন','Save order changes'):bi(locale,'অর্ডার তৈরি করুন','Create order')}</button></aside>
 </div>
}

export function OrderManagementV3({db,loading,locale,send,notify,refresh}:{db:CommerceProps['db'];loading:boolean;locale:CommerceProps['locale'];send:CommerceProps['send'];notify:CommerceProps['notify'];refresh:()=>Promise<void>}){
 const [query,setQuery]=useState('');const [status,setStatus]=useState('all');const [payment,setPayment]=useState('all');const [source,setSource]=useState('all');const [courier,setCourier]=useState('all');const [start,setStart]=useState('');const [end,setEnd]=useState('');const [page,setPage]=useState(1);const [pageSize,setPageSize]=useState(20);
 const [dialog,setDialog]=useState<'create'|'edit'|'details'|null>(null);const [selected,setSelected]=useState<string>('');const [notes,setNotes]=useState<Record<string,string>>({});const [busy,setBusy]=useState('');const [provider,setProvider]=useState<Record<string,string>>({});
 const [decision,setDecision]=useState<Decision|null>(null);
 const [decisionReason,setDecisionReason]=useState('');const [decisionRestock,setDecisionRestock]=useState(false);
 const [decisionDelivery,setDecisionDelivery]=useState('0');const [decisionExtra,setDecisionExtra]=useState('0');const [decisionRefund,setDecisionRefund]=useState('0');
 const decisionResolve=useRef<((value:DecisionResult)=>void)|null>(null);
 const ask=(config:Decision):Promise<DecisionResult>=>new Promise(resolve=>{
  if(decisionResolve.current){resolve({accepted:false,reason:'',restock:false,deliveryCost:0,extraCost:0,refund:0});return}
  decisionResolve.current=resolve;setDecisionReason(config.initial||'');setDecisionRestock(config.kind==='settlement');setDecisionDelivery('0');setDecisionExtra('0');setDecisionRefund('0');setDecision(config);
 });
 const closeDecision=(accepted:boolean)=>{
  if(accepted&&decision?.kind==='reason'&&decisionReason.trim().length<12)return;
  if(accepted&&decision?.kind==='settlement'&&(!valid(decisionDelivery)||!valid(decisionExtra)||!valid(decisionRefund)||read(decisionRefund)>(decision.advancePaid||0)))return;
  decisionResolve.current?.({accepted,reason:decisionReason.trim(),restock:decisionRestock,deliveryCost:read(decisionDelivery),extraCost:read(decisionExtra),refund:read(decisionRefund)});
  decisionResolve.current=null;setDecision(null);
 };
 const data=db?.orders||[];const current=db?.orders.find(o=>o.id===selected);
 const collected=(o:OrderRecord)=>o.paid+(db?.finance?.collections||[]).filter(c=>c.orderId===o.id).reduce((sum,c)=>sum+c.amount,0);
 const due=(o:OrderRecord)=>['cancelled','returned'].includes(o.status)?0:Math.max(0,o.total-collected(o)-(db?.returns||[]).filter(r=>r.orderId===o.id).reduce((a,r)=>a+r.refund,0));
 const payStatus=(o:OrderRecord)=>due(o)===0?'paid':collected(o)>0?'partial':'unpaid';
 const matched=useMemo(()=>data.filter(o=>{
  const q=query.trim().toLowerCase();const text=[o.id,o.name,o.phone,o.address,o.source,...o.lines.map(l=>l.name)].join(' ').toLowerCase();
  const cp=db?.integrations?.parcels.find(p=>p.orderId===o.id)?.provider||o.courier||'';
  return (!q||text.includes(q))&&(status==='all'||o.status===status)&&(payment==='all'||payStatus(o)===payment)&&(source==='all'||o.source===source)&&(courier==='all'||(courier==='unsent'?!cp:cp===courier))&&(!start||o.createdAt.slice(0,10)>=start)&&(!end||o.createdAt.slice(0,10)<=end);
 }).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)),[data,db,query,status,payment,source,courier,start,end]);
 const totalPages=Math.max(1,Math.ceil(matched.length/pageSize));const shown=matched.slice((Math.min(page,totalPages)-1)*pageSize,Math.min(page,totalPages)*pageSize);
 const restore=async(o:OrderRecord)=>{
  const d=await ask({title:bi(locale,'অর্ডার পুনরায় চালু','Restore cancelled order'),body:bi(locale,'স্টক আবার সংরক্ষণ হবে। বিদ্যমান কুরিয়ার ও ফিন্যান্স রেকর্ড যাচাই হবে।','Stock will be reserved again after courier and financial safeguards pass.'),kind:'confirm'});
  if(!d.accepted)return;setBusy(o.id);try{await send('order.restore',{id:o.id});await refresh()}finally{setBusy('')}
 };
 const changeStatus=async(o:OrderRecord,v:StateCode)=>{
  if(v===o.status)return;
  if(o.status==='cancelled'){
   if(v!=='new'){notify(bi(locale,'প্রথমে বাতিল অর্ডার Restore করুন','Restore the cancelled order before selecting another status'));return}
   await restore(o);return;
  }
  if(v==='cancelled'||v==='returned'){
   if(v==='returned'&&!['courier','delivered'].includes(o.status)){notify(bi(locale,'ডিসপ্যাচের পরেই রিটার্ন গ্রহণ করা যায়','Only dispatched orders can be returned'));return}
   if(v==='cancelled'&&!['new','call','confirmed','packing'].includes(o.status)){notify(bi(locale,'ডিসপ্যাচ হওয়া অর্ডারের জন্য Returned ব্যবহার করুন','Use Returned for dispatched orders'));return}
   const advancePaid=collected(o);
   const d=await ask({title:v==='returned'?bi(locale,'অর্ডার রিটার্ন','Process Order Return'):bi(locale,'অর্ডার বাতিল','Cancel Order'),body:v==='returned'?bi(locale,'পণ্য হাতে পাওয়ার পরেই Confirm করুন। কুরিয়ার ও COD স্ট্যাটাস আলাদা থাকবে।','Confirm only after physically receiving the items. Courier and COD statuses stay separate.'):bi(locale,'অর্ডার বাতিল করে রিজার্ভ স্টক ছাড়া হবে।','Cancel order and release stock reservations.'),kind:'settlement',advancePaid,danger:true,confirmText:v==='returned'?bi(locale,'রিটার্ন নিশ্চিত করুন','Confirm Return'):bi(locale,'বাতিল নিশ্চিত করুন','Confirm Cancellation')});
   if(!d.accepted)return;setBusy(o.id);
   try{await send('order.close',{id:o.id,kind:v,deliveryCost:d.deliveryCost,extraCost:d.extraCost,refund:d.refund,restock:d.restock,physicallyReceived:v==='returned'})}finally{setBusy('')}return;
  }
  const warning=v==='cancelled'?bi(locale,'রিজার্ভ স্টক ছাড়া হবে। পেমেন্ট বা কুরিয়ার বুকিং থাকলে সিস্টেম বাতিল আটকে দেবে।','Reserved stock will be released. Payments or courier bookings block cancellation.'):
   v==='courier'?bi(locale,'রিজার্ভ স্টক ডিসপ্যাচ হবে; Steadfast-এ কোনো নতুন বুকিং তৈরি হবে না।','Reserved stock will be dispatched; no provider booking is created.'):
   v==='delivered'?bi(locale,'শুধু অর্ডারের স্ট্যাটাস পরিবর্তন হবে, Steadfast বা COD পেমেন্ট পরিবর্তন হবে না।','Only internal order status changes, not Steadfast tracking or COD payment.'):
   bi(locale,'স্টক ও হিসাবের নিরাপত্তা যাচাই করে স্ট্যাটাস বদলাবে।','Status changes subject to inventory and financial safeguards.');
  const d=await ask({title:bi(locale,'স্ট্যাটাস পরিবর্তন নিশ্চিত করুন','Confirm order status change'),body:o.id+': '+bi(locale,...labels[o.status])+' → '+bi(locale,...labels[v])+'. '+warning,kind:'confirm',danger:v==='cancelled'});
  if(!d.accepted)return;setBusy(o.id);try{await send('order.status',{id:o.id,status:v,courier:o.courier||'manual'})}finally{setBusy('')}
 };
 const noteSave=async(o:OrderRecord)=>{setBusy(o.id);try{await send('order.note',{id:o.id,note:notes[o.id]??o.note})}finally{setBusy('')}};
 const releaseBooking=async(o:OrderRecord)=>{
  const d=await ask({title:bi(locale,'বুকিং যাচাই করুন','Verify booking'),body:bi(locale,'Steadfast ড্যাশবোর্ডে কোনো কনসাইনমেন্ট নেই নিশ্চিত করুন। যাচাইয়ের বিবরণ লিখুন (অন্তত ১২ অক্ষর)।','Verify no consignment exists in Steadfast. Describe verification (at least 12 characters).'),kind:'reason',danger:true});
  if(!d.accepted)return;setBusy(o.id);
  try{const ok=await send('courier.bookingRelease',{orderId:o.id,verifiedNotCreated:true,reason:d.reason});if(ok)notify(bi(locale,'পুনরায় বুকিং অনুমোদিত','Booking retry unlocked'))}finally{setBusy('')}
 };
 const checkSteadfast=async(o:OrderRecord)=>{
  setBusy(o.id);
  try{const res=await fetch('/api/integration-workflows',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'courier.steadfastCheck',data:{orderId:o.id}})});
   const result=await res.json();if(!res.ok||!result.ok)throw Error(result.error||'Lookup failed');
   await ask({title:bi(locale,'Steadfast ইনভয়েস যাচাই','Steadfast invoice lookup'),body:o.id+'\n'+JSON.stringify(result.raw,null,2).slice(0,1800)+'\n'+bi(locale,'ইনভয়েস পাওয়া গেলে নতুন বুকিং করবেন না','Do not rebook if invoice exists'),kind:'info'});
  }catch(e){notify((e as Error).message)}finally{setBusy('')}
 };
 const dispatch=async(o:OrderRecord)=>{
  const selectedProvider=provider[o.id]||'steadfast';
  if(o.status!=='packing'){notify(bi(locale,'কুরিয়ারের জন্য প্রথমে প্যাকিং স্ট্যাটাস দিন','Set order to Packing before courier booking'));return}
  if(db?.integrations?.parcels.some(p=>p.orderId===o.id)){notify(bi(locale,'এই অর্ডারের কনসাইনমেন্ট আছে','Consignment already exists'));return}
  if(db?.integrations?.bookingAttempts?.some(x=>x.orderId===o.id)){notify(bi(locale,'পূর্বের বুকিং যাচাই করা দরকার','Previous booking must be reconciled'));return}
  if(!(await ask({title:bi(locale,'কুরিয়ার বুকিং নিশ্চিত করুন','Confirm courier booking'),body:o.id+' · '+selectedProvider+'. '+bi(locale,'এতে আসল Steadfast বুকিং তৈরি হবে','This creates a REAL courier booking'),kind:'confirm',danger:true})).accepted)return;
  setBusy(o.id);try{const res=await fetch('/api/integration-workflows',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'courier.book',data:{orderId:o.id,provider:selectedProvider},requestId:crypto.randomUUID()})});const result=await res.json();if(!res.ok||!result.ok)throw Error(result.error||'Booking failed');notify(`${bi(locale,'কনসাইনমেন্ট তৈরি হয়েছে','Consignment created')}: ${result.parcel?.tracking||result.parcel?.externalId||''}`);await refresh()}catch(e){notify((e as Error).message)}finally{setBusy('')}
 };
 /** This calls the provider's LIVE return API. Never change stock or order status here. */
 const requestCourierReturn=async(o:OrderRecord)=>{
  const d=await ask({title:bi(locale,'Steadfast রিটার্ন অনুরোধ','Steadfast return request'),body:bi(locale,'এটি Steadfast-এ আসল রিটার্ন অনুরোধ পাঠাবে। কারণ লিখুন (১২ অক্ষর)। অর্ডার ও স্টক অপরিবর্তিত থাকবে।','This submits a REAL provider return request. Enter a reason (12 characters). Order and inventory remain unchanged.'),kind:'reason',danger:true,initial:bi(locale,'কাস্টমার অর্ডার বাতিল করেছেন','Customer cancelled the order')});
  if(!d.accepted)return;setBusy(o.id);
  try{const res=await fetch('/api/integration-workflows',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'courier.requestReturn',data:{orderId:o.id,reason:d.reason,confirmRealReturn:true}})});
   const body=await res.json();if(!res.ok||!body.ok)throw Error(body.error||'Courier return request failed');
   notify(bi(locale,'রিটার্ন অনুরোধ পাঠানো হয়েছে; কুরিয়ার অনুমোদনের অপেক্ষা','Return request submitted; awaiting courier approval'));await refresh();
  }catch(e){notify((e as Error).message)}finally{setBusy('')}
 };
 const refreshCourierReturn=async(id:string,orderId:string)=>{
  setBusy(orderId);
  try{const res=await fetch('/api/integration-workflows',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'courier.returnRefresh',data:{id}})});
   const body=await res.json();if(!res.ok||!body.ok)throw Error(body.error||'Status refresh failed');await refresh();
  }catch(e){notify((e as Error).message)}finally{setBusy('')}
 };
 const confirmReturnedGoods=async(id:string,orderId:string)=>{
  const d=await ask({title:bi(locale,'পণ্য ফেরত পেয়েছেন?','Confirm returned goods received'),body:bi(locale,'Steadfast থেকে পণ্য শারীরিকভাবে ফেরত পেয়েছেন ও পরীক্ষা করেছেন? বিক্রির উপযুক্ত হলে স্টকে ফেরত যোগ করুন।','Have you physically received and inspected the parcel? Restock only when sellable.'),kind:'receipt',danger:true});
  if(!d.accepted)return;setBusy(orderId);
  try{const res=await fetch('/api/integration-workflows',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'courier.returnFinalize',data:{id,physicallyReceived:true,restock:d.restock}})});
   const body=await res.json();if(!res.ok||!body.ok)throw Error(body.error||'Return finalization failed');
   notify(bi(locale,'রিটার্ন সম্পন্ন; অর্ডার ও স্টক আপডেট হয়েছে','Return finalized; order and inventory updated'));await refresh();
  }catch(e){notify((e as Error).message)}finally{setBusy('')}
 };
 const open=(mode:'create'|'edit'|'details',id='')=>{setSelected(id);setDialog(mode)};
 const reset=()=>{setQuery('');setStatus('all');setPayment('all');setSource('all');setCourier('all');setStart('');setEnd('');setPage(1)};
 const parcel=(o:OrderRecord)=>db?.integrations?.parcels.find(p=>p.orderId===o.id);
 const badge=(o:OrderRecord)=><span className={'ov3-badge '+o.status}>{bi(locale,...labels[o.status])}</span>;
 const actions=(o:OrderRecord)=><div className="ov3-row-actions">{o.status==='courier'&&parcel(o)?.provider==='steadfast'&&!db?.integrations?.courierReturns?.some(r=>r.orderId===o.id)&&<button title="Request Steadfast return" disabled={busy===o.id} onClick={()=>void requestCourierReturn(o)}><RotateCcw size={14}/>{bi(locale,'কুরিয়ার বাতিলের অনুরোধ','Request courier return')}</button>}<button title="Details" onClick={()=>open('details',o.id)}><FileText size={14}/>{bi(locale,'বিস্তারিত','Details')}</button>{o.status==='cancelled'&&<button title="Restore order" disabled={busy===o.id} onClick={()=>void restore(o)}><RotateCcw size={14}/>{bi(locale,'পুনরায় চালু','Restore')}</button>}{['new','call','confirmed','packing'].includes(o.status)&&<button title="Edit" onClick={()=>open('edit',o.id)}><Pencil size={14}/>{bi(locale,'এডিট','Edit')}</button>}</div>;
 const courierControl=(o:OrderRecord)=>{const p=parcel(o);const returnRequest=db?.integrations?.courierReturns?.find(r=>r.orderId===o.id);const attempt=db?.integrations?.bookingAttempts?.findLast(x=>x.orderId===o.id&&x.state!=='cleared');return <div className="ov3-courier-control">{p?<div className="ov3-tracking"><b>{p.provider}</b><small>{p.tracking||p.externalId}</small><span>{p.providerStatus||p.status}</span>{returnRequest&&<div className="ov3-return-state"><span className="ov3-warn">{bi(locale,'কুরিয়ার রিটার্ন','Courier return')}: {returnRequest.status}</span>{returnRequest.status==='completed'&&['courier','delivered'].includes(o.status)&&<button type="button" className="ov3-reconcile" disabled={busy===o.id} onClick={()=>void confirmReturnedGoods(returnRequest.id,o.id)}>{bi(locale,'ফেরত পেয়েছি','Confirm received')}</button>}{returnRequest.providerRequestId&&<button type="button" className="ov3-reconcile" disabled={busy===o.id} onClick={()=>void refreshCourierReturn(returnRequest.id,o.id)}>{bi(locale,'স্ট্যাটাস দেখুন','Refresh status')}</button>}{returnRequest.status==='uncertain'&&<small>{bi(locale,'Steadfast পোর্টালে যাচাই করুন; আবার অনুরোধ পাঠাবেন না','Check Steadfast portal; do not resend')}</small>}</div>}{p.codMismatch&&<span className="ov3-warn">{bi(locale,'COD পার্থক্য — যাচাই দরকার','COD discrepancy — review needed')}</span>}</div>:attempt?<><span className="ov3-warn">{bi(locale,'বুকিং যাচাই দরকার','Reconciliation required')} ({attempt.state})</span><button type="button" className="ov3-reconcile" onClick={()=>void checkSteadfast(o)}>{bi(locale,'Steadfast যাচাই','Check Steadfast')}</button><button type="button" className="ov3-reconcile" onClick={()=>void releaseBooking(o)}>{bi(locale,'যাচাই করে পুনরায় পাঠান','Verify before retry')}</button></>:o.status==='packing'?<><select aria-label="Courier" value={provider[o.id]||'steadfast'} onChange={e=>setProvider(v=>({...v,[o.id]:e.target.value}))}><option value="steadfast">Steadfast (স্টেডফাস্ট)</option><option value="pathao" disabled>Pathao (set location in Courier page)</option><option value="redx" disabled>REDX (provider approval required)</option></select><button className="ov3-send" disabled={busy===o.id} onClick={()=>void dispatch(o)}><Truck size={15}/>{bi(locale,'কনসাইনমেন্ট','Send courier')}</button></>:<span className="ov3-muted">{bi(locale,'পাঠানো হয়নি','Not dispatched')}</span>}</div>};
 const statusControl=(o:OrderRecord)=><select className="ov3-status" aria-label="Order status" value={o.status} disabled={busy===o.id} onChange={e=>void changeStatus(o,e.target.value as StateCode)}>{allStatuses.map(v=><option key={v} value={v}>{bi(locale,...labels[v])}</option>)}</select>;
 if(!db)return <p>{loading?'Loading orders…':'Order system unavailable'}</p>;
 return <div className="ov3-workspace"><header className="ov3-header"><div><h2>{bi(locale,'অর্ডার ম্যানেজমেন্ট','Order management')}</h2><p>{bi(locale,'খুঁজুন · এডিট করুন · কুরিয়ারে পাঠান · হিসাব দেখুন','Find · edit · dispatch · reconcile')}</p></div><button className="ov3-primary" onClick={()=>open('create')}><Plus size={16}/>{bi(locale,'নতুন অর্ডার','New order')}</button></header>
 <div className="ov3-metrics"><span><b>{data.length}</b>{bi(locale,'মোট','Total')}</span><span><b>{data.filter(o=>['new','call'].includes(o.status)).length}</b>{bi(locale,'পেন্ডিং','Pending')}</span><span><b>{data.filter(o=>o.status==='packing').length}</b>{bi(locale,'প্যাকিং','Packing')}</span><span><b>{data.filter(o=>o.status==='courier').length}</b>{bi(locale,'কুরিয়ারে','Courier')}</span></div>
 <div className="ov3-filter"><div className="ov3-search"><Search size={16}/><input aria-label="Search orders" placeholder={bi(locale,'অর্ডার আইডি, নাম, ফোন বা পণ্য…','Order ID, name, phone or product…')} value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}}/></div><div className="ov3-filter-grid"><label>{bi(locale,'অবস্থা','Status')}<select value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}><option value="all">{bi(locale,'সব স্ট্যাটাস','All statuses')}</option>{Object.entries(labels).map(([id,text])=><option key={id} value={id}>{bi(locale,...text)}</option>)}</select></label><label>{bi(locale,'পেমেন্ট','Payment')}<select value={payment} onChange={e=>{setPayment(e.target.value);setPage(1)}}>{[['all','সব','All'],['unpaid','বাকি','Unpaid'],['partial','আংশিক','Partial'],['paid','সম্পূর্ণ','Paid']].map(([id,bn,en])=><option key={id} value={id}>{bi(locale,bn,en)}</option>)}</select></label><label>{bi(locale,'উৎস','Source')}<select value={source} onChange={e=>{setSource(e.target.value);setPage(1)}}><option value="all">{bi(locale,'সব উৎস','All sources')}</option>{[...new Set(data.map(o=>o.source))].map(s=><option key={s}>{s}</option>)}</select></label><label>{bi(locale,'কুরিয়ার','Courier')}<select value={courier} onChange={e=>{setCourier(e.target.value);setPage(1)}}><option value="all">{bi(locale,'সব','All')}</option><option value="unsent">{bi(locale,'পাঠানো হয়নি','Unsent')}</option>{['steadfast','pathao','redx','carrybee'].map(s=><option key={s}>{s}</option>)}</select></label><label>{bi(locale,'শুরু','From')}<input type="date" value={start} onChange={e=>{setStart(e.target.value);setPage(1)}}/></label><label>{bi(locale,'শেষ','To')}<input type="date" value={end} onChange={e=>{setEnd(e.target.value);setPage(1)}}/></label></div><button className="ov3-clear" onClick={reset}><RotateCcw size={14}/>{bi(locale,'ফিল্টার রিসেট','Reset filters')}</button></div>
 <div className="ov3-table-wrap"><table className="ov3-table"><thead><tr>{[bi(locale,'অর্ডার','Order'),bi(locale,'কাস্টমার','Customer'),bi(locale,'পণ্য','Products'),bi(locale,'টাকা','Payment'),bi(locale,'স্ট্যাটাস','Status'),bi(locale,'কুরিয়ার','Courier'),bi(locale,'নোট','Note'),bi(locale,'অ্যাকশন','Actions')].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{shown.map(o=><tr key={o.id}><td><b className="ov3-link" onClick={()=>open('details',o.id)}>{o.id}</b><small>{new Date(o.createdAt).toLocaleString(locale==='bn'?'bn-BD':'en-GB')}</small><small>{o.source}</small></td><td><b>{o.name}</b><a href={`tel:${o.phone}`}><Phone size={12}/>{o.phone}</a><small>{o.address}</small></td><td>{o.lines.map((l,i)=><div key={i} className="ov3-item"><span>{l.name}</span><small>{l.quantity} × {fmt(l.unitPrice,locale)}</small></div>)}</td><td><b>{fmt(o.total,locale)}</b><small>{bi(locale,'জমা','Paid')}: {fmt(collected(o),locale)}</small><small className="ov3-due">{bi(locale,'বাকি','Due')}: {fmt(due(o),locale)}</small></td><td>{badge(o)}{statusControl(o)}</td><td>{courierControl(o)}</td><td><div className="ov3-note"><input aria-label="Order note" placeholder={bi(locale,'নোট যোগ','Add note')} value={notes[o.id]??o.note} onChange={e=>setNotes(n=>({...n,[o.id]:e.target.value}))}/><button disabled={(notes[o.id]??o.note)===o.note||busy===o.id} onClick={()=>void noteSave(o)}><Check size={14}/></button></div></td><td>{actions(o)}</td></tr>)}</tbody></table>{shown.length===0&&<div className="ov3-empty">{bi(locale,'কোনো অর্ডার পাওয়া যায়নি','No orders match these filters')}</div>}</div>
 <div className="ov3-mobile">{shown.map(o=><article className="ov3-mobile-card" key={o.id}><div className="ov3-mobile-head"><b>{o.id}</b>{badge(o)}</div><div><b>{o.name}</b> · <a href={`tel:${o.phone}`}>{o.phone}</a></div><p>{o.lines.map(l=>`${l.name} × ${l.quantity}`).join(' · ')}</p><div className="ov3-mobile-values"><strong>{fmt(o.total,locale)}</strong><span>{bi(locale,'বাকি','Due')} {fmt(due(o),locale)}</span></div>{statusControl(o)}{courierControl(o)}<div className="ov3-note"><input placeholder={bi(locale,'অর্ডার নোট','Order note')} value={notes[o.id]??o.note} onChange={e=>setNotes(n=>({...n,[o.id]:e.target.value}))}/><button disabled={(notes[o.id]??o.note)===o.note} onClick={()=>void noteSave(o)}><Check size={14}/></button></div>{actions(o)}</article>)}</div>
 <footer className="ov3-pages"><span>{matched.length} {bi(locale,'টি অর্ডার','orders')}</span><div><select value={pageSize} onChange={e=>{setPageSize(Number(e.target.value));setPage(1)}}>{[10,20,50].map(x=><option key={x} value={x}>{x} / page</option>)}</select><button disabled={page===1} onClick={()=>setPage(p=>p-1)}><ChevronLeft size={16}/></button><span>{Math.min(page,totalPages)} / {totalPages}</span><button disabled={page>=totalPages} onClick={()=>setPage(p=>p+1)}><ChevronRight size={16}/></button></div></footer>
 {dialog&&<div className="ov3-backdrop" onMouseDown={()=>setDialog(null)}><section className="ov3-modal" onMouseDown={e=>e.stopPropagation()}><header><div><h2>{dialog==='create'?bi(locale,'নতুন অর্ডার','Create order'):dialog==='edit'?bi(locale,'অর্ডার এডিট','Edit order'):bi(locale,'অর্ডারের বিস্তারিত','Order details')}</h2>{current&&<small>{current.id} · {current.name}</small>}</div><button aria-label="Close" onClick={()=>setDialog(null)}><X size={20}/></button></header>{dialog==='details'&&current?<div className="ov3-detail"><div><b>{bi(locale,'কাস্টমার','Customer')}</b><p>{current.name} · {current.phone}</p><p>{current.address}</p></div><div><b>{bi(locale,'পণ্য','Products')}</b>{current.lines.map(l=><p key={l.itemId}>{l.name} · {l.quantity} × {fmt(l.unitPrice,locale)}</p>)}</div><div><b>{bi(locale,'পেমেন্ট','Payment')}</b><p>{fmt(current.total,locale)} · {bi(locale,'বাকি','Due')}: {fmt(due(current),locale)}</p></div><div><b>{bi(locale,'বিজ্ঞাপন / উৎস','Source')}</b><p>{current.source} · {current.adId||'—'}</p></div><div><b>{bi(locale,'কুরিয়ার','Courier')}</b><p>{parcel(current)?.tracking||parcel(current)?.externalId||current.courier||'—'}</p></div><div><b>{bi(locale,'নোট','Notes')}</b><p>{current.note||'—'}</p></div></div>:<OrderComposer key={dialog+selected} db={db} locale={locale} existing={dialog==='edit'?current:undefined} send={send} notify={notify} close={()=>setDialog(null)}/>}</section></div>}
 {decision&&<div className="ov3-backdrop ov3-decision-backdrop" onMouseDown={()=>closeDecision(false)}>
  <section className="ov3-decision" role="dialog" aria-modal="true" aria-labelledby="ov3-decision-title" onMouseDown={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();closeDecision(false)}}}>
   <header><h3 id="ov3-decision-title">{decision.title}</h3><button type="button" aria-label="Close confirmation" onClick={()=>closeDecision(false)}><X size={19}/></button></header>
   <p className="ov3-decision-body">{decision.body}</p>
   {decision.kind==='reason'&&<label className="ov3-decision-field">{bi(locale,'যাচাই / কারণ','Verification / reason')}<textarea autoFocus rows={3} maxLength={300} value={decisionReason} onChange={e=>setDecisionReason(e.target.value)}/><small>{bi(locale,'অন্তত ১২ অক্ষর লিখুন','At least 12 characters required')}</small></label>}
   {decision.kind==='settlement'&&<div className="ov3-settlement-fields">
    {(decision.advancePaid||0)>0&&<div className="ov3-settlement-advance"><span>{bi(locale,'অ্যাডভান্স জমা','Advance Paid Amount')}</span><strong>{fmt(decision.advancePaid||0,locale)}</strong></div>}
    <div className="ov3-settlement-grid"><label>{bi(locale,'ডেলিভারি খরচ (৳)','Delivery Cost (৳)')}<input type="number" min="0" step="0.01" value={decisionDelivery} onChange={e=>setDecisionDelivery(e.target.value)}/></label><label>{bi(locale,'অতিরিক্ত খরচ (৳)','Extra Cost (৳)')}<input type="number" min="0" step="0.01" value={decisionExtra} onChange={e=>setDecisionExtra(e.target.value)}/></label></div>
    <label className="ov3-settlement-restock">{bi(locale,'পণ্য স্টকে ফেরত যাবে?','Product Restock?')}<select value={decisionRestock?'yes':'no'} onChange={e=>setDecisionRestock(e.target.value==='yes')}><option value="yes">{bi(locale,'হ্যাঁ','Yes')}</option><option value="no">{bi(locale,'না','No')}</option></select></label>
    <label>{bi(locale,'কাস্টমারকে ফেরত (৳)','Amount Return to Customer (৳)')}<input type="number" min="0" step="0.01" value={decisionRefund} onChange={e=>setDecisionRefund(e.target.value)}/></label>
    {valid(decisionDelivery)&&valid(decisionExtra)&&valid(decisionRefund)&&read(decisionRefund)<=(decision.advancePaid||0)?<small>{bi(locale,'অবশিষ্ট অ্যাডভান্স কাস্টমার ক্রেডিট হিসেবে থাকবে','Remaining advance is retained as customer credit')}</small>:<small className="ov3-settlement-error">{bi(locale,'রিফান্ড অ্যাডভান্সের বেশি হতে পারবে না। সব অঙ্ক যাচাই করুন।','Refund cannot exceed advance. Check all amounts.')}</small>}
   </div>}
   {decision.kind==='receipt'&&<label className="ov3-decision-check"><input type="checkbox" checked={decisionRestock} onChange={e=>setDecisionRestock(e.target.checked)}/>{bi(locale,'পরীক্ষা করে বিক্রির উপযুক্ত পেয়েছি — স্টকে যোগ করুন','Inspected and sellable — restock')}</label>}
   <footer>{decision.kind!=='info'&&<button type="button" className="ov3-decision-cancel" onClick={()=>closeDecision(false)}>{bi(locale,'ফিরে যান','Keep current')}</button>}<button type="button" className={decision.danger?'ov3-decision-danger':'ov3-primary'} disabled={(decision.kind==='reason'&&decisionReason.trim().length<12)||(decision.kind==='settlement'&&(!valid(decisionDelivery)||!valid(decisionExtra)||!valid(decisionRefund)||read(decisionRefund)>(decision.advancePaid||0)))} onClick={()=>closeDecision(true)}>{decision.confirmText||(decision.kind==='info'?bi(locale,'বন্ধ করুন','Close'):bi(locale,'নিশ্চিত করুন','Confirm'))}</button></footer>
  </section>
 </div>}
 </div>
}
