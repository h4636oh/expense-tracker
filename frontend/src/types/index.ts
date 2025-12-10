export enum UserRole {
  ADMIN = 'admin',
  MANAGER = 'manager',
  EMPLOYEE = 'employee',
}

export enum ExpenseStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

export enum ApprovalRequestStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

export enum ApprovalRuleType {
  PERCENTAGE = 'percentage',
  SPECIFIC_APPROVER = 'specific_approver',
  HYBRID = 'hybrid',
}

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  company_id: number;
  manager_id: number | null;
  is_manager_approver: boolean;
  is_active: boolean;
  created_at: string;
}

export interface Company {
  id: number;
  name: string;
  currency: string;
  country: string;
  created_at: string;
}

export interface Expense {
  id: number;
  amount: number;
  currency: string;
  category: string;
  description: string | null;
  date: string;
  status: ExpenseStatus;
  employee_id: number;
  company_id: number;
  created_at: string;
  updated_at: string | null;
}

export interface ApprovalRequest {
  id: number;
  expense_id: number;
  approver_id: number;
  status: ApprovalRequestStatus;
  sequence_order: number;
  comment: string | null;
  created_at: string;
  updated_at: string | null;
  expense?: Expense;
}

export interface ApprovalRule {
  id: number;
  company_id: number;
  rule_type: ApprovalRuleType;
  percentage_threshold: number | null;
  specific_approver_id: number | null;
  approver_sequence: number[] | null;
  is_active: boolean;
  created_at: string;
}

export interface Token {
  access_token: string;
  token_type: string;
}

export interface LoginData {
  email: string;
  password: string;
}

export interface SignupData {
  email: string;
  password: string;
  full_name: string;
}

export interface ExpenseCreate {
  amount: number;
  currency: string;
  category: string;
  description?: string;
  date: string;
}

export interface ApprovalAction {
  expense_id: number;
  status: ApprovalRequestStatus;
  comment?: string;
}

