export type StaffAction='sell'|'own-sales'|'owner';
export type StaffAccess={role:string;active:boolean;canSell:boolean;canViewOwnSales:boolean};
export function staffAllows(a:StaffAccess,action:StaffAction){if(!a.active)return false;if(a.role==='owner')return true;if(a.role!=='seller')return false;return action==='sell'?a.canSell:action==='own-sales'?a.canViewOwnSales:false}
