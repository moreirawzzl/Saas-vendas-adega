export type Subscription={plan:string;status:string;valid_until:Date|string};
export function subscriptionAllows(row:Subscription|null|undefined,required:boolean,now=Date.now()){if(!row)return !required;return ['trial','standard','professional'].includes(row.plan)&&row.status==='active'&&new Date(row.valid_until).getTime()>now;}
