// Admin role constants — split out from session.ts (which pulls in next/headers and is server-only) so
// client components can import the role list/type without accidentally bundling server-only code.
export type AdminRole = "owner" | "hr" | "payroll" | "support";
export const adminRoles: AdminRole[] = ["owner", "hr", "payroll", "support"];
