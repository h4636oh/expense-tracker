from pydantic import BaseModel, EmailStr, field_validator
from typing import Optional, List
from datetime import datetime
from app.models import UserRole, ExpenseStatus, ApprovalRequestStatus, ApprovalRuleType


# Authentication Schemas
class Token(BaseModel):
    access_token: str
    token_type: str


class TokenData(BaseModel):
    email: Optional[str] = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserSignup(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    
    @field_validator('password')
    @classmethod
    def validate_password(cls, v: str) -> str:
        if len(v.encode('utf-8')) > 72:
            raise ValueError("Password cannot be longer than 72 bytes")
        if len(v) < 6:
            raise ValueError("Password must be at least 6 characters long")
        return v


# User Schemas
class UserBase(BaseModel):
    email: EmailStr
    full_name: str
    role: UserRole


class UserCreate(UserBase):
    password: str
    manager_id: Optional[int] = None
    is_manager_approver: Optional[bool] = False


class UserUpdate(BaseModel):
    email: Optional[EmailStr] = None
    full_name: Optional[str] = None
    role: Optional[UserRole] = None
    manager_id: Optional[int] = None
    is_manager_approver: Optional[bool] = None
    is_active: Optional[bool] = None


class UserResponse(UserBase):
    id: int
    company_id: int
    manager_id: Optional[int]
    is_manager_approver: bool
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


# Company Schemas
class CompanyBase(BaseModel):
    name: str
    currency: str
    country: str


class CompanyCreate(CompanyBase):
    pass


class CompanyResponse(CompanyBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True


class CompanyUpdate(BaseModel):
    name: Optional[str] = None
    currency: Optional[str] = None
    country: Optional[str] = None


# Expense Schemas
class ExpenseBase(BaseModel):
    amount: float
    currency: str
    category: str
    description: Optional[str] = None
    date: datetime


class ExpenseCreate(ExpenseBase):
    pass


class ExpenseUpdate(BaseModel):
    amount: Optional[float] = None
    currency: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None
    date: Optional[datetime] = None


class ExpenseResponse(ExpenseBase):
    id: int
    status: ExpenseStatus
    employee_id: int
    company_id: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# Approval Request Schemas
class ApprovalRequestBase(BaseModel):
    comment: Optional[str] = None


class ApprovalRequestCreate(ApprovalRequestBase):
    expense_id: int
    approver_id: int
    sequence_order: int


class ApprovalRequestUpdate(BaseModel):
    status: ApprovalRequestStatus
    comment: Optional[str] = None


class ApprovalRequestResponse(BaseModel):
    id: int
    expense_id: int
    approver_id: int
    status: ApprovalRequestStatus
    sequence_order: int
    comment: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# Approval Rule Schemas
class ApprovalRuleBase(BaseModel):
    rule_type: ApprovalRuleType
    percentage_threshold: Optional[float] = None
    specific_approver_id: Optional[int] = None
    approver_sequence: Optional[List[int]] = None
    is_active: bool = True


class ApprovalRuleCreate(ApprovalRuleBase):
    pass


class ApprovalRuleUpdate(BaseModel):
    rule_type: Optional[ApprovalRuleType] = None
    percentage_threshold: Optional[float] = None
    specific_approver_id: Optional[int] = None
    approver_sequence: Optional[List[int]] = None
    is_active: Optional[bool] = None


class ApprovalRuleResponse(ApprovalRuleBase):
    id: int
    company_id: int
    created_at: datetime

    class Config:
        from_attributes = True


# Approval Action Schemas
class ApprovalAction(BaseModel):
    expense_id: int
    status: ApprovalRequestStatus
    comment: Optional[str] = None

