/** UI-only domain contracts. Milestone 2 will move mutations into validated application services. */
export type Locale='bn'|'en';
export type OrderStatus='new'|'call'|'confirmed'|'packing'|'courier'|'delivered'|'returned'|'cancelled';
export type Order={id:string;customer:string;phone:string;items:string;qty:number;total:number;cod:number;status:OrderStatus;courier:string;source:string;date:string;note:string;adId?:string;city:string};
export type Product={id:string;name:string;sku:string;category:string;price:number;cost:number;stock:number;minStock:number;published:boolean};
export type Customer={id:string;name:string;phone:string;group:string;orders:number;spent:number;due:number;last:string;consent:boolean};
export type Campaign={id:string;name:string;type:string;audience:string;status:string;sent:number;clicks:number;orders:number};
export type Notice={id:string;severity:'critical'|'warning'|'info';title:string;detail:string;dismissed?:boolean};
export type DemoState={orders:Order[];products:Product[];customers:Customer[];campaigns:Campaign[];notices:Notice[];store:{name:string;phone:string;email:string;address:string;whatsapp:string;messenger:string;logo:string;domain:string}};
