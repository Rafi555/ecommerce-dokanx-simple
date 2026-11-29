import {randomBytes,scryptSync} from 'node:crypto';
import {stdin,stdout} from 'node:process';
import readline from 'node:readline/promises';
const rl=readline.createInterface({input:stdin,output:stdout});
try{const email=(await rl.question('Owner email: ')).trim();const password=await rl.question('Temporary owner password (do not commit): ');
 if(!email.includes('@')||password.length<14)throw Error('Use a valid email and password at least 14 characters long');
 const salt=randomBytes(24).toString('hex');console.log('\nAdd these to your private production environment (not Git):');
 console.log(`ADMIN_EMAIL=${email}`);console.log(`ADMIN_PASSWORD_SCRYPT=${salt}:${scryptSync(password,salt,64).toString('hex')}`);
 console.log(`SESSION_SECRET=${randomBytes(48).toString('hex')}`);
}finally{rl.close()}
