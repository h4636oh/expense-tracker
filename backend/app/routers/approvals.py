from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import and_, or_
from app.database import get_db
from app import models, schemas
from app.auth import (
    get_current_active_user, require_admin, require_manager_or_admin
)

router = APIRouter(prefix="/approvals", tags=["approvals"])


@router.get("/pending", response_model=List[schemas.ApprovalRequestResponse])
def get_pending_approvals(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_manager_or_admin)
):
    """View expenses waiting for approval"""
    # Get all pending approval requests for the current user
    pending_requests = db.query(models.ApprovalRequest).filter(
        and_(
            models.ApprovalRequest.approver_id == current_user.id,
            models.ApprovalRequest.status == models.ApprovalRequestStatus.PENDING
        )
    ).order_by(models.ApprovalRequest.sequence_order).all()
    
    return pending_requests


@router.post("/approve", response_model=schemas.ApprovalRequestResponse)
def approve_expense(
    approval_action: schemas.ApprovalAction,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_manager_or_admin)
):
    """Approve or reject an expense with comments"""
    # Find the approval request
    approval_request = db.query(models.ApprovalRequest).filter(
        and_(
            models.ApprovalRequest.expense_id == approval_action.expense_id,
            models.ApprovalRequest.approver_id == current_user.id,
            models.ApprovalRequest.status == models.ApprovalRequestStatus.PENDING
        )
    ).first()
    
    if not approval_request:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Approval request not found or already processed"
        )
    
    # Update approval request
    approval_request.status = approval_action.status
    approval_request.comment = approval_action.comment
    db.commit()
    db.refresh(approval_request)
    
    # Process the approval workflow
    _process_approval_workflow(db, approval_request.expense_id, current_user)
    
    return approval_request


def _process_approval_workflow(db: Session, expense_id: int, current_approver: models.User):
    """Process the approval workflow after an approver acts"""
    expense = db.query(models.Expense).filter(models.Expense.id == expense_id).first()
    if not expense:
        return
    
    # Get all approval requests for this expense
    all_requests = db.query(models.ApprovalRequest).filter(
        models.ApprovalRequest.expense_id == expense_id
    ).order_by(models.ApprovalRequest.sequence_order).all()
    
    # Get active approval rules
    approval_rules = db.query(models.ApprovalRule).filter(
        models.ApprovalRule.company_id == expense.company_id,
        models.ApprovalRule.is_active == True
    ).all()
    
    if not approval_rules:
        # Simple sequential flow: check if all approvers have approved
        pending_requests = [r for r in all_requests if r.status == models.ApprovalRequestStatus.PENDING]
        rejected_requests = [r for r in all_requests if r.status == models.ApprovalRequestStatus.REJECTED]
        
        if rejected_requests:
            expense.status = models.ExpenseStatus.REJECTED
        elif not pending_requests:
            # All approved
            expense.status = models.ExpenseStatus.APPROVED
        else:
            # Check sequential flow - if current approver rejected, reject expense
            current_request = next(
                (r for r in all_requests if r.approver_id == current_approver.id),
                None
            )
            if current_request and current_request.status == models.ApprovalRequestStatus.REJECTED:
                expense.status = models.ExpenseStatus.REJECTED
            elif current_request and current_request.status == models.ApprovalRequestStatus.APPROVED:
                # Check if we need to create next approval request
                next_order = current_request.sequence_order + 1
                next_request = next(
                    (r for r in all_requests if r.sequence_order == next_order),
                    None
                )
                if not next_request:
                    # No more approvers, approve expense
                    expense.status = models.ExpenseStatus.APPROVED
        
        db.commit()
        return
    
    # Process with approval rules
    rule = approval_rules[0]  # Use first active rule
    
    if rule.rule_type == models.ApprovalRuleType.SPECIFIC_APPROVER:
        # If specific approver approves, auto-approve
        if rule.specific_approver_id == current_approver.id:
            specific_request = next(
                (r for r in all_requests if r.approver_id == rule.specific_approver_id),
                None
            )
            if specific_request and specific_request.status == models.ApprovalRequestStatus.APPROVED:
                expense.status = models.ExpenseStatus.APPROVED
                db.commit()
                return
    
    if rule.rule_type == models.ApprovalRuleType.PERCENTAGE:
        # Check if percentage threshold is met
        approved_count = len([r for r in all_requests if r.status == models.ApprovalRequestStatus.APPROVED])
        total_count = len(all_requests)
        if total_count > 0 and rule.percentage_threshold:
            approval_percentage = (approved_count / total_count) * 100
            if approval_percentage >= rule.percentage_threshold:
                expense.status = models.ExpenseStatus.APPROVED
            elif any(r.status == models.ApprovalRequestStatus.REJECTED for r in all_requests):
                expense.status = models.ExpenseStatus.REJECTED
        db.commit()
        return
    
    if rule.rule_type == models.ApprovalRuleType.HYBRID:
        # Check both percentage and specific approver
        approved_count = len([r for r in all_requests if r.status == models.ApprovalRequestStatus.APPROVED])
        total_count = len(all_requests)
        
        # Check specific approver
        if rule.specific_approver_id:
            specific_request = next(
                (r for r in all_requests if r.approver_id == rule.specific_approver_id),
                None
            )
            if specific_request and specific_request.status == models.ApprovalRequestStatus.APPROVED:
                expense.status = models.ExpenseStatus.APPROVED
                db.commit()
                return
        
        # Check percentage
        if total_count > 0 and rule.percentage_threshold:
            approval_percentage = (approved_count / total_count) * 100
            if approval_percentage >= rule.percentage_threshold:
                expense.status = models.ExpenseStatus.APPROVED
            elif any(r.status == models.ApprovalRequestStatus.REJECTED for r in all_requests):
                expense.status = models.ExpenseStatus.REJECTED
        
        db.commit()
        return


@router.post("/override/{expense_id}", response_model=schemas.ExpenseResponse)
def override_approval(
    expense_id: int,
    override_data: schemas.ApprovalAction,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_admin)
):
    """Admin can override approvals"""
    expense = db.query(models.Expense).filter(
        models.Expense.id == expense_id,
        models.Expense.company_id == current_user.company_id
    ).first()
    
    if not expense:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Expense not found"
        )
    
    # Override the expense status
    if override_data.status == models.ApprovalRequestStatus.APPROVED:
        expense.status = models.ExpenseStatus.APPROVED
    elif override_data.status == models.ApprovalRequestStatus.REJECTED:
        expense.status = models.ExpenseStatus.REJECTED
    
    db.commit()
    db.refresh(expense)
    return expense


@router.get("/rules", response_model=List[schemas.ApprovalRuleResponse])
def get_approval_rules(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_admin)
):
    """Get all approval rules for the company"""
    rules = db.query(models.ApprovalRule).filter(
        models.ApprovalRule.company_id == current_user.company_id
    ).all()
    return rules


@router.post("/rules", response_model=schemas.ApprovalRuleResponse, status_code=status.HTTP_201_CREATED)
def create_approval_rule(
    rule_data: schemas.ApprovalRuleCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_admin)
):
    """Admin configures approval rules"""
    # Validate approver IDs if provided
    if rule_data.approver_sequence:
        for approver_id in rule_data.approver_sequence:
            approver = db.query(models.User).filter(
                models.User.id == approver_id,
                models.User.company_id == current_user.company_id
            ).first()
            if not approver:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Approver with ID {approver_id} not found"
                )
    
    if rule_data.specific_approver_id:
        approver = db.query(models.User).filter(
            models.User.id == rule_data.specific_approver_id,
            models.User.company_id == current_user.company_id
        ).first()
        if not approver:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Specific approver not found"
            )
    
    new_rule = models.ApprovalRule(
        company_id=current_user.company_id,
        rule_type=rule_data.rule_type,
        percentage_threshold=rule_data.percentage_threshold,
        specific_approver_id=rule_data.specific_approver_id,
        approver_sequence=rule_data.approver_sequence,
        is_active=rule_data.is_active
    )
    db.add(new_rule)
    db.commit()
    db.refresh(new_rule)
    return new_rule


@router.put("/rules/{rule_id}", response_model=schemas.ApprovalRuleResponse)
def update_approval_rule(
    rule_id: int,
    rule_data: schemas.ApprovalRuleUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_admin)
):
    """Update an approval rule"""
    rule = db.query(models.ApprovalRule).filter(
        models.ApprovalRule.id == rule_id,
        models.ApprovalRule.company_id == current_user.company_id
    ).first()
    
    if not rule:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Approval rule not found"
        )
    
    # Validate approver IDs if provided
    if rule_data.approver_sequence:
        for approver_id in rule_data.approver_sequence:
            approver = db.query(models.User).filter(
                models.User.id == approver_id,
                models.User.company_id == current_user.company_id
            ).first()
            if not approver:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Approver with ID {approver_id} not found"
                )
    
    if rule_data.specific_approver_id:
        approver = db.query(models.User).filter(
            models.User.id == rule_data.specific_approver_id,
            models.User.company_id == current_user.company_id
        ).first()
        if not approver:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Specific approver not found"
            )
    
    update_data = rule_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(rule, field, value)
    
    db.commit()
    db.refresh(rule)
    return rule


@router.delete("/rules/{rule_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_approval_rule(
    rule_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_admin)
):
    """Delete an approval rule"""
    rule = db.query(models.ApprovalRule).filter(
        models.ApprovalRule.id == rule_id,
        models.ApprovalRule.company_id == current_user.company_id
    ).first()
    
    if not rule:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Approval rule not found"
        )
    
    db.delete(rule)
    db.commit()
    return None

