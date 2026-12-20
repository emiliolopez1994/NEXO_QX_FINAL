export const roles = ['superuser', 'coordinator', 'viewer', 'doctor', 'clinic'] as const;
export type Role = typeof roles[number];
export const isRole = (role: unknown): role is Role => roles.some(value => value === role);
export const canOperate = (role?: Role) => role === 'superuser' || role === 'coordinator' || role === 'clinic';
