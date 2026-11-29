import type {DemoState} from './types';
export const initialData:DemoState={
 orders:[
 {id:'ZY-1058',customer:'রহিম উদ্দিন',phone:'01712345678',items:'প্রিমিয়াম পাঞ্জাবি (L)',qty:2,total:2450,cod:2450,status:'new',courier:'',source:'FB Ad → Messenger',date:'2026-11-15',note:'বিকেল ৪টার পর কল করবেন',adId:'120****890',city:'ঢাকা'},
 {id:'ZY-1057',customer:'সুমাইয়া আক্তার',phone:'01823456789',items:'স্কিন কেয়ার কম্বো',qty:1,total:1890,cod:1890,status:'call',courier:'',source:'Instagram DM',date:'2026-11-15',note:'লোকেশন নিশ্চিত করুন',city:'নারায়ণগঞ্জ'},
 {id:'ZY-1056',customer:'করিম ট্রেডার্স',phone:'01934567890',items:'সরিষার তেল ১ লিটার',qty:4,total:2800,cod:1400,status:'confirmed',courier:'',source:'POS',date:'2026-11-15',note:'আংশিক টাকা জমা',city:'গাজীপুর'},
 {id:'ZY-1055',customer:'নাবিলা ইসলাম',phone:'01645678901',items:'মধু ৫০০ গ্রাম',qty:2,total:1300,cod:1300,status:'packing',courier:'',source:'Landing Page',date:'2026-11-14',note:'ভাঙার ঝুঁকি: ভালোভাবে প্যাক করবেন',city:'চট্টগ্রাম'},
 {id:'ZY-1054',customer:'ফারহান আহমেদ',phone:'01556789012',items:'প্রিমিয়াম কফি',qty:1,total:990,cod:990,status:'courier',courier:'Pathao (পাঠাও)',source:'WhatsApp Ad',date:'2026-11-14',note:'ট্র্যাকিং: PTH-4567',city:'সিলেট'},
 {id:'ZY-1053',customer:'জান্নাত আরা',phone:'01367890123',items:'হেয়ার কেয়ার বান্ডেল',qty:1,total:899,cod:899,status:'delivered',courier:'Steadfast (স্টেডফাস্ট)',source:'Storefront',date:'2026-11-13',note:'COD সেটেলমেন্ট বাকি',city:'খুলনা'},
 {id:'ZY-1052',customer:'আরিফুল ইসলাম',phone:'01478901234',items:'শীতের হুডি',qty:1,total:1590,cod:1590,status:'returned',courier:'REDX (রেডএক্স)',source:'FB Ad → Messenger',date:'2026-11-12',note:'ডেলিভারি নিতে অস্বীকৃতি',city:'রাজশাহী'},
 {id:'ZY-1051',customer:'সোহানা পারভীন',phone:'01789012345',items:'মধু ৫০০ গ্রাম',qty:1,total:650,cod:0,status:'cancelled',courier:'',source:'Storefront',date:'2026-11-11',note:'কাস্টমার নিজে বাতিল করেছেন',city:'কুমিল্লা'}
 ],
 products:[
 {id:'PR-1001',name:'প্রিমিয়াম পাঞ্জাবি',sku:'PANJ-L-01',category:'পোশাক',price:1225,cost:680,stock:21,minStock:6,published:true},
 {id:'PR-1002',name:'স্কিন কেয়ার কম্বো',sku:'SKIN-C-02',category:'সৌন্দর্য',price:1890,cost:1050,stock:7,minStock:8,published:true},
 {id:'PR-1003',name:'সরিষার তেল ১ লিটার',sku:'OIL-1L-03',category:'গ্রোসারি',price:700,cost:480,stock:35,minStock:10,published:true},
 {id:'PR-1004',name:'খাঁটি মধু ৫০০ গ্রাম',sku:'HNY-500-04',category:'গ্রোসারি',price:650,cost:390,stock:4,minStock:10,published:true},
 {id:'PR-1005',name:'প্রিমিয়াম কফি',sku:'CF-500-05',category:'খাবার',price:990,cost:510,stock:18,minStock:7,published:true},
 {id:'PR-1006',name:'হেয়ার কেয়ার বান্ডেল',sku:'BND-HC-06',category:'বান্ডেল',price:899,cost:530,stock:7,minStock:5,published:true},
 {id:'PR-1007',name:'শীতের হুডি',sku:'HD-BLK-07',category:'পোশাক',price:1590,cost:890,stock:0,minStock:5,published:false}
 ],
 customers:[
 {id:'CU-01',name:'রহিম উদ্দিন',phone:'01712345678',group:'VIP',orders:12,spent:26700,due:2500,last:'2026-11-15',consent:true},
 {id:'CU-02',name:'সুমাইয়া আক্তার',phone:'01823456789',group:'নিয়মিত',orders:6,spent:11200,due:0,last:'2026-11-15',consent:true},
 {id:'CU-03',name:'করিম ট্রেডার্স',phone:'01934567890',group:'বাকি আছে',orders:19,spent:78500,due:8700,last:'2026-11-15',consent:false},
 {id:'CU-04',name:'নাবিলা ইসলাম',phone:'01645678901',group:'নতুন',orders:1,spent:1300,due:0,last:'2026-11-14',consent:true},
 {id:'CU-05',name:'ফারহান আহমেদ',phone:'01556789012',group:'নিয়মিত',orders:4,spent:4720,due:0,last:'2026-11-14',consent:true},
 {id:'CU-06',name:'জান্নাত আরা',phone:'01367890123',group:'VIP',orders:10,spent:18900,due:700,last:'2026-11-13',consent:true}
 ],
 campaigns:[
 {id:'CMP-01',name:'মধু কেনার ৩০ দিন পরে',type:'পণ্যভিত্তিক SMS',audience:'মধু ক্রেতা',status:'চলছে',sent:210,clicks:32,orders:9},
 {id:'CMP-02',name:'VIP গ্রাহক বিশেষ অফার',type:'গ্রুপ SMS',audience:'VIP গ্রুপ',status:'নির্ধারিত',sent:0,clicks:0,orders:0},
 {id:'CMP-03',name:'ফিরে আসুন - ১০% ছাড়',type:'রিটার্নিং SMS',audience:'৩০ দিন অর্ডার নেই',status:'শেষ',sent:640,clicks:84,orders:18}
 ],
 notices:[
 {id:'N1',severity:'critical',title:'COD টাকার পরিবর্তন',detail:'২টি অর্ডারে কুরিয়ার COD ও মূল অর্ডারের টাকার পার্থক্য পাওয়া গেছে'},
 {id:'N2',severity:'critical',title:'অর্ডার মূল্যের পরিবর্তন',detail:'১টি অর্ডারে মূল্য সমন্বয় হয়েছে—বিস্তারিত যাচাই করুন'},
 {id:'N3',severity:'warning',title:'স্টক কমে এসেছে',detail:'২টি পণ্য পুনরায় স্টক করতে হবে'},
 {id:'N4',severity:'warning',title:'বাকি আদায়ের সময়',detail:'৩ জন কাস্টমারের বাকি টাকা আদায়ের সময় হয়েছে'},
 {id:'N5',severity:'info',title:'কুরিয়ার আপডেট',detail:'আজ ১২টি পার্সেল ডেলিভারি সম্পন্ন হয়েছে'}
 ],
 store:{name:'রঙিন বাজার',phone:'01325892304',email:'hello@example.com',address:'ধানমন্ডি, ঢাকা, বাংলাদেশ',whatsapp:'https://wa.me/8801325892304',messenger:'https://m.me/example',logo:'',domain:'shop.example.com'}
};
