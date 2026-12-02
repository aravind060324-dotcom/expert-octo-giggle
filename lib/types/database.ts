export type UserRole =
  | "admin"
  | "procurement_manager"
  | "procurement_executive"
  | "viewer";

export type Organization = {
  id: string;
  name: string;
  address: string | null;
  industry: string | null;
  contact: string | null;
  timezone: string;
  onboarding_completed: boolean;
  default_po_owner_id?: string | null;
  default_follow_up_assignee_id?: string | null;
  auto_assign_follow_ups_to_po_owner?: boolean;
  created_at: string;
  updated_at: string;
};

export type PurchaseOrderAttachment = {
  id: string;
  organization_id: string;
  purchase_order_id: string;
  storage_path: string;
  file_name: string;
  content_type: string | null;
  size_bytes: number | null;
  uploaded_by: string | null;
  created_at: string;
};

export type SavedView = {
  id: string;
  organization_id: string;
  owner_id: string;
  name: string;
  entity_type: "purchase_orders" | "follow_ups" | "suppliers" | "performance";
  filters: Record<string, unknown>;
  is_shared: boolean;
  created_at: string;
  updated_at: string;
};

export type Profile = {
  id: string;
  organization_id: string;
  full_name: string;
  role: UserRole;
  email: string | null;
  created_at: string;
  updated_at: string;
};

export type WorkspaceContext = {
  userId: string;
  email: string | null;
  profile: Profile;
  organization: Organization;
};

export type SupplierStatus = "active" | "inactive";

export type Supplier = {
  id: string;
  organization_id: string;
  name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  category: string | null;
  payment_terms: string | null;
  status: SupplierStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type PurchaseOrderItem = {
  id: string;
  organization_id: string;
  purchase_order_id: string;
  material: string;
  part_number: string | null;
  description: string | null;
  quantity_ordered: number;
  quantity_received: number;
  uom: string;
  unit_price: number | null;
  created_at: string;
  updated_at: string;
};

export type PurchaseOrder = {
  id: string;
  organization_id: string;
  supplier_id: string;
  po_number: string;
  po_date: string;
  original_committed_delivery_date: string;
  current_committed_delivery_date: string;
  priority: "low" | "medium" | "high" | "critical";
  owner_id: string | null;
  status:
    | "created"
    | "awaiting_confirmation"
    | "confirmed"
    | "in_production"
    | "dispatched"
    | "partially_delivered"
    | "delivered"
    | "cancelled";
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type CommitmentRevision = {
  id: string;
  organization_id: string;
  purchase_order_id: string;
  previous_date: string;
  new_date: string;
  reason: string;
  changed_by: string | null;
  created_at: string;
};

export type DeliveryUpdate = {
  id: string;
  organization_id: string;
  purchase_order_id: string;
  dispatch_date: string | null;
  receipt_date: string | null;
  remarks: string | null;
  created_by: string | null;
  created_at: string;
};

export type FollowUpMethod = "phone" | "email" | "whatsapp" | "meeting";
export type FollowUpStatus = "open" | "completed" | "cancelled";
export type FollowUpOutcome =
  | "reached"
  | "no_answer"
  | "promised_date"
  | "escalated"
  | "other";

export type FollowUpTask = {
  id: string;
  organization_id: string;
  supplier_id: string;
  purchase_order_id: string | null;
  follow_up_at: string;
  assigned_to: string | null;
  method: FollowUpMethod;
  purpose: string;
  outcome: FollowUpOutcome | null;
  next_follow_up_at: string | null;
  status: FollowUpStatus;
  remarks: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type AppNotification = {
  id: string;
  organization_id: string;
  user_id: string;
  type: string;
  title: string;
  body: string | null;
  entity_type: string | null;
  entity_id: string | null;
  dedupe_key: string | null;
  read_at: string | null;
  created_at: string;
};
