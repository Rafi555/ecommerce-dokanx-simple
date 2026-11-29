import {NextRequest,NextResponse} from 'next/server';
import {getCommerce,mutateCommerce} from '@/commerce/storage';
import {validatePayment} from '@/integrations/sslcommerz';
export const runtime='nodejs';export const dynamic='force-dynamic';
/** IPN status, val_id and amount are never trusted without remote validation.
 * Keep this disabled until the sandbox merchant account and callback URL are configured.
 */
export async function POST(req:NextRequest){
 if(process.env.SSLC_IPN_ENABLED!=='true')return NextResponse.json({error:'IPN disabled'},{status:503});
 try{
  const raw=await req.text();if(raw.length>12000)return NextResponse.json({error:'Too large'},{status:413});
  const form=new URLSearchParams(raw);const valId=form.get('val_id')||'',tranId=form.get('tran_id')||'';
  const db=await getCommerce(),attempt=db.integrations?.payments.find(p=>p.id===tranId);
  if(!attempt)return NextResponse.json({error:'Unknown transaction'},{status:404});
  if(attempt.status==='paid')return NextResponse.json({ok:true,duplicate:true});
  if(attempt.status!=='pending')return NextResponse.json({error:'Not pending'},{status:409});
  const result=await validatePayment(valId,{tranId:attempt.id,amount:attempt.amount/100});
  if(!result.verified){await mutateCommerce({type:'payment.review',payload:{id:attempt.id},requestId:`payment-review:${attempt.id}:${valId}`});return NextResponse.json({error:'Gateway validation failed; review required'},{status:409});}
  await mutateCommerce({type:'payment.validated',payload:{id:attempt.id,valId,bankTranId:result.bankTranId},requestId:`ssl-valid:${attempt.id}:${valId}`});
  return NextResponse.json({ok:true});
 }catch{return NextResponse.json({error:'Payment verification could not be completed'},{status:503})}
}
export async function GET(){return NextResponse.json({error:'Browser return is not proof of payment'},{status:409})}
