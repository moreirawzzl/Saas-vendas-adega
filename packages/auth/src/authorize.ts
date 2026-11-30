// Actors must be constructed by a trusted server session resolver, never from request data.
export const permissions = ['product:read','product:write','order:read','order:create','order:refund','stock:read','stock:adjust','finance:read','finance:write','staff:manage','audit:read'] as const;
export type Permission = typeof permissions[number];
export type Role = 'owner' | 'admin' | 'seller' | 'stockkeeper' | 'courier' | 'customer' | 'superadmin';
export type Actor = Readonly<{ id: string; tenantId: string; role: Role; active: boolean; permissions: readonly Permission[]; strongAuth: boolean }>;
export type Resource = Readonly<{ tenantId: string; ownerId?: string }>;
const roleCaps: Record<Role, readonly Permission[]> = {
 owner: permissions, admin: permissions.filter(p => p !== 'staff:manage'),
 seller: ['product:read','stock:read','order:read','order:create','order:refund'],
 stockkeeper: ['product:read','product:write','stock:read','stock:adjust'],
 courier: [], customer: [], superadmin: [],
};
const stepUp = new Set<Permission>(['order:refund','staff:manage','finance:write','stock:adjust']);
export function authorize(actor: Actor | null, action: string, resource: Resource): boolean {
 if (!actor || !actor.active || !actor.tenantId || actor.tenantId !== resource.tenantId) return false;
 if (!permissions.includes(action as Permission)) return false;
 const permission = action as Permission;
 if (!roleCaps[actor.role]?.includes(permission) || !actor.permissions.includes(permission)) return false;
 if (stepUp.has(permission) && !actor.strongAuth) return false;
 if (actor.role === 'seller' && (permission === 'order:read' || permission === 'order:refund') && resource.ownerId !== actor.id) return false;
 return true;
}
