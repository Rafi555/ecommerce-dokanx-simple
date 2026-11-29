import {IntegrationError} from './core';

/** Steadfast GET /get_balance response verification.
 * The account balance may legitimately be zero or negative.
 * status:200 confirms an authenticated successful provider response.
 */
export function parseSteadfastBalance(value:unknown):{verified:true;balance:number}{
 if(!value||typeof value!=='object')throw new IntegrationError('Steadfast returned an unexpected balance response',502);
 const data=value as Record<string,unknown>;
 if(Number(data.status)!==200)throw new IntegrationError('Steadfast did not confirm API credentials (unexpected status)',502);
 const raw=data.current_balance;
 if((typeof raw!=='number'&&typeof raw!=='string')||(typeof raw==='string'&&!raw.trim())){
  throw new IntegrationError('Steadfast did not return current_balance',502);
 }
 const balance=Number(raw);
 if(!Number.isFinite(balance))throw new IntegrationError('Steadfast returned an invalid balance',502);
 return {verified:true,balance};
}
