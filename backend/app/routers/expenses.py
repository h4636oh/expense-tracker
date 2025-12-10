from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_, and_
from app.database import get_db
from app import models, schemas
from app.auth import (
    get_current_active_user, require_admin, require_manager_or_admin
)

router = APIRouter(prefix="/expenses", tags=["expenses"])


def convert_currency(amount: float, from_currency: str, to_currency: str) -> float:
    """
    Simple currency conversion. In production, use a real currency API.
    This is a placeholder that assumes 1:1 conversion for same currency
    and provides example rates for demonstration.
    """
    if from_currency == to_currency:
        return amount
    
    # Example conversion rates (in production, fetch from external API)
    rates = {
        "USD": 1.0,
        "EUR": 0.85,
        "GBP": 0.73,
        "INR": 83.0,
        "JPY": 110.0,
    }
    
    # Convert to USD first, then to target currency
    usd_amount = amount / rates.get(from_currency, 1.0)
    converted_amount = usd_amount * rates.get(to_currency, 1.0)
    return converted_amount


@router.post("", response_model=schemas.ExpenseResponse, status_code=status.HTTP_201_CREATED)
def submit_expense(
    expense_data: schemas.ExpenseCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_active_user)
):
    """Employee submits an expense claim"""
    if current_user.role == models.UserRole.EMPLOYEE:
        # Only employees can submit expenses
        new_expense = models.Expense(
            amount=expense_data.amount,
            currency=expense_data.currency,
            category=expense_data.category,
            description=expense_data.description,
            date=expense_data.date,
            employee_id=current_user.id,
            company_id=current_user.company_id,
            status=models.ExpenseStatus.PENDING
        )
        db.add(new_expense)
        db.flush()
        
        # Create approval requests based on approval rules
        _create_approval_requests(db, new_expense, current_user.company_id)
        
        db.commit()
        db.refresh(new_expense)
        return new_expense
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only employees can submit expenses"
        )


def _create_approval_requests(db: Session, expense: models.Expense, company_id: int):
    """Create approval requests based on company's approval rules"""
    # Get active approval rules for the company
    approval_rules = db.query(models.ApprovalRule).filter(
        models.ApprovalRule.company_id == company_id,
        models.ApprovalRule.is_active == True
    ).all()
    
    if not approval_rules:
        # If no rules, check if employee has a manager with is_manager_approver
        employee = db.query(models.User).filter(models.User.id == expense.employee_id).first()
        if employee and employee.manager_id:
            manager = db.query(models.User).filter(models.User.id == employee.manager_id).first()
            if manager and manager.is_manager_approver:
                approval_request = models.ApprovalRequest(
                    expense_id=expense.id,
                    approver_id=manager.id,
                    sequence_order=1,
                    status=models.ApprovalRequestStatus.PENDING
                )
                db.add(approval_request)
        return
    
    # Process approval rules (for now, use the first active rule)
    # In production, you'd handle multiple rules and their combinations
    rule = approval_rules[0]
    
    if rule.rule_type == models.ApprovalRuleType.SPECIFIC_APPROVER:
        if rule.specific_approver_id:
            approval_request = models.ApprovalRequest(
                expense_id=expense.id,
                approver_id=rule.specific_approver_id,
                sequence_order=1,
                status=models.ApprovalRequestStatus.PENDING
            )
            db.add(approval_request)
    
    elif rule.rule_type == models.ApprovalRuleType.PERCENTAGE or rule.rule_type == models.ApprovalRuleType.HYBRID:
        if rule.approver_sequence:
            for idx, approver_id in enumerate(rule.approver_sequence, start=1):
                approval_request = models.ApprovalRequest(
                    expense_id=expense.id,
                    approver_id=approver_id,
                    sequence_order=idx,
                    status=models.ApprovalRequestStatus.PENDING
                )
                db.add(approval_request)


@router.get("/my-expenses", response_model=List[schemas.ExpenseResponse])
def get_my_expenses(
    status_filter: Optional[models.ExpenseStatus] = Query(None, alias="status"),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_active_user)
):
    """Employee views their own expense history"""
    query = db.query(models.Expense).filter(
        models.Expense.employee_id == current_user.id
    )
    
    if status_filter:
        query = query.filter(models.Expense.status == status_filter)
    
    expenses = query.order_by(models.Expense.created_at.desc()).all()
    return expenses


@router.get("/team-expenses", response_model=List[schemas.ExpenseResponse])
def get_team_expenses(
    status_filter: Optional[models.ExpenseStatus] = Query(None, alias="status"),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_manager_or_admin)
):
    """Manager views expenses of their team members"""
    # Get all subordinates
    if current_user.role == models.UserRole.ADMIN:
        # Admin can see all expenses in their company
        query = db.query(models.Expense).filter(
            models.Expense.company_id == current_user.company_id
        )
    else:
        # Manager sees expenses of direct and indirect subordinates
        subordinate_ids = db.query(models.User.id).filter(
            models.User.manager_id == current_user.id
        ).all()
        subordinate_ids = [sid[0] for sid in subordinate_ids]
        
        if not subordinate_ids:
            return []
        
        query = db.query(models.Expense).filter(
            models.Expense.employee_id.in_(subordinate_ids)
        )
    
    if status_filter:
        query = query.filter(models.Expense.status == status_filter)
    
    expenses = query.order_by(models.Expense.created_at.desc()).all()
    return expenses


@router.get("/all-expenses", response_model=List[schemas.ExpenseResponse])
def get_all_expenses(
    status_filter: Optional[models.ExpenseStatus] = Query(None, alias="status"),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_admin)
):
    """Admin views all expenses in the company"""
    query = db.query(models.Expense).filter(
        models.Expense.company_id == current_user.company_id
    )
    
    if status_filter:
        query = query.filter(models.Expense.status == status_filter)
    
    expenses = query.order_by(models.Expense.created_at.desc()).all()
    return expenses


@router.get("/{expense_id}", response_model=schemas.ExpenseResponse)
def get_expense(
    expense_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_active_user)
):
    """Get a specific expense"""
    expense = db.query(models.Expense).filter(
        models.Expense.id == expense_id
    ).first()
    
    if not expense:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Expense not found"
        )
    
    # Check permissions
    if current_user.role == models.UserRole.EMPLOYEE:
        if expense.employee_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to view this expense"
            )
    elif current_user.role == models.UserRole.MANAGER:
        if expense.company_id != current_user.company_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to view this expense"
            )
        # Check if expense belongs to a subordinate
        employee = db.query(models.User).filter(models.User.id == expense.employee_id).first()
        if employee and employee.manager_id != current_user.id and current_user.role != models.UserRole.ADMIN:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to view this expense"
            )
    
    return expense


@router.put("/{expense_id}", response_model=schemas.ExpenseResponse)
def update_expense(
    expense_id: int,
    expense_data: schemas.ExpenseUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_active_user)
):
    """Update an expense (only if pending and by the owner)"""
    expense = db.query(models.Expense).filter(
        models.Expense.id == expense_id
    ).first()
    
    if not expense:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Expense not found"
        )
    
    # Only the employee who created it can update, and only if pending
    if expense.employee_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to update this expense"
        )
    
    if expense.status != models.ExpenseStatus.PENDING:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Can only update pending expenses"
        )
    
    update_data = expense_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(expense, field, value)
    
    db.commit()
    db.refresh(expense)
    return expense


@router.get("/{expense_id}/amount-in-company-currency", response_model=dict)
def get_expense_amount_in_company_currency(
    expense_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_manager_or_admin)
):
    """Get expense amount converted to company's default currency"""
    expense = db.query(models.Expense).filter(
        models.Expense.id == expense_id
    ).first()
    
    if not expense:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Expense not found"
        )
    
    company = db.query(models.Company).filter(models.Company.id == expense.company_id).first()
    if not company:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Company not found"
        )
    
    converted_amount = convert_currency(
        expense.amount,
        expense.currency,
        company.currency
    )
    
    return {
        "original_amount": expense.amount,
        "original_currency": expense.currency,
        "converted_amount": converted_amount,
        "company_currency": company.currency
    }

