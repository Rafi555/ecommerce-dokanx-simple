/** Only trust forwarded client IP when the application is accessible solely through a trusted reverse proxy.
 * Otherwise forwarded IP headers are client-controlled and must not be sent to Meta as verified IPs.
 */
import {isIP} from 'node:net';
export function verifiedMetaClientIp(headers:Pick<Headers,'get'>,trustProxy:boolean):string{
 if(!trustProxy)return '';
 // A trusted edge proxy must replace (not append untrusted input to) this header.
 const value=headers.get('x-real-ip')?.trim()||'';
 if(!isIP(value))return '';
 if(value==='::1'||value.startsWith('127.')||value.startsWith('10.')||value.startsWith('192.168.')||value.startsWith('169.254.')||value.startsWith('172.16.')||value.startsWith('172.17.')||value.startsWith('172.18.')||value.startsWith('172.19.')||/^172\.(2[0-9]|3[01])\./.test(value)||value.startsWith('fc')||value.startsWith('fd')||value.startsWith('fe80:'))return '';
 return value;
}
