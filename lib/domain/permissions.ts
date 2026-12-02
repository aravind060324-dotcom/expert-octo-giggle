import type { UserRole } from "@/lib/types/database";

/** Phase 2 role capability matrix. */
export function canAccessAppData(role: UserRole | string): boolean {
  return (
    role === "admin" ||
    role === "procurement_manager" ||
    role === "procurement_executive" ||
    role === "viewer"
  );
}

export function canMutateProcurement(role: UserRole | string): boolean {
  return (
    role === "admin" ||
    role === "procurement_manager" ||
    role === "procurement_executive"
  );
}

export function canManageTeamFollowUps(role: UserRole | string): boolean {
  return role === "admin" || role === "procurement_manager";
}

export function canInviteUsers(role: UserRole | string): boolean {
  return role === "admin";
}

export function canEditOrgSettings(role: UserRole | string): boolean {
  return role === "admin";
}

export function canReassignWork(role: UserRole | string): boolean {
  return role === "admin" || role === "procurement_manager";
}

export function canUploadAttachments(role: UserRole | string): boolean {
  return canMutateProcurement(role);
}

export function canRunBulkImport(role: UserRole | string): boolean {
  return role === "admin" || role === "procurement_manager";
}

export function canManageSavedViews(role: UserRole | string): boolean {
  return canAccessAppData(role);
}

/**
 * Executives may mutate a PO they own; managers/admins any org PO.
 * Viewers never mutate.
 */
export function canEditPurchaseOrder(opts: {
  role: UserRole | string;
  userId: string;
  ownerId: string | null;
}): boolean {
  if (!canMutateProcurement(opts.role)) return false;
  if (opts.role === "admin" || opts.role === "procurement_manager") return true;
  return opts.ownerId === opts.userId;
}
