# Expense Tracker API

A comprehensive FastAPI-based expense tracking system with role-based access control, approval workflows, and multi-currency support.

## Features

- **Authentication & User Management**: JWT-based authentication with auto-company creation
- **Role-Based Access Control**: Admin, Manager, and Employee roles with specific permissions
- **Expense Management**: Submit, view, and manage expense claims
- **Approval Workflows**: Sequential and conditional approval processes
- **Multi-Currency Support**: Expenses can be submitted in different currencies

## Setup

1. Install dependencies:
```bash
pip install -r requirements.txt
```

2. Set up environment variables:
   - Create a `.env` file in the `backend/` directory (same level as `app/`, `requirements.txt`)
   - Copy `.env.example` to `.env` and update the values:
   ```bash
   cp .env.example .env
   ```
   - Edit `.env` with your actual values:
   ```env
   DATABASE_URL=postgresql://user:password@localhost/expense_tracker
   SECRET_KEY=your-secret-key-change-in-production-use-a-strong-random-key
   ALGORITHM=HS256
   ACCESS_TOKEN_EXPIRE_MINUTES=30
   DEFAULT_COUNTRY=US
   DEFAULT_CURRENCY=USD
   ```

3. Set up the database:
   - **Option A: Use Alembic migrations (Recommended)**
     ```bash
     # Initialize Alembic (if not already done)
     alembic init alembic
     
     # Create initial migration
     alembic revision --autogenerate -m "Initial migration"
     
     # Apply migrations
     alembic upgrade head
     ```
   
   - **Option B: Grant database permissions**
     If you prefer automatic table creation, grant permissions to your database user:
     ```sql
     -- Connect as PostgreSQL superuser
     psql -U postgres -d expense_tracker
     
     -- Grant necessary permissions (replace 'your_user' with your actual username)
     GRANT USAGE ON SCHEMA public TO your_user;
     GRANT CREATE ON SCHEMA public TO your_user;
     ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO your_user;
     ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO your_user;
     ```
     See `scripts/grant_permissions.sql` for a complete script.

4. Run the application:
```bash
# From the backend directory
uvicorn app.main:app --reload
```

4. Access the API documentation at `http://localhost:8000/docs`

## API Endpoints

### Authentication (`/auth`)

- `POST /auth/signup` - Sign up (auto-creates company and admin user)
- `POST /auth/login` - Login and get JWT token
- `GET /auth/me` - Get current user information

### Users (`/users`)

**Admin Only:**
- `POST /users` - Create a new user (Employee or Manager)
- `GET /users` - Get all users in the company
- `GET /users/{user_id}` - Get a specific user
- `PUT /users/{user_id}` - Update user information
- `DELETE /users/{user_id}` - Delete a user
- `PATCH /users/{user_id}/role` - Change user role (Employee/Manager)
- `PATCH /users/{user_id}/manager` - Assign manager to employee

### Expenses (`/expenses`)

- `POST /expenses` - Submit an expense claim (Employee only)
- `GET /expenses/my-expenses` - View own expenses (Employee)
- `GET /expenses/team-expenses` - View team expenses (Manager/Admin)
- `GET /expenses/all-expenses` - View all expenses (Admin only)
- `GET /expenses/{expense_id}` - Get a specific expense
- `PUT /expenses/{expense_id}` - Update an expense (only if pending)
- `GET /expenses/{expense_id}/amount-in-company-currency` - Get expense amount in company currency (Manager/Admin)

### Approvals (`/approvals`)

**Manager/Admin:**
- `GET /approvals/pending` - View expenses waiting for approval
- `POST /approvals/approve` - Approve or reject an expense with comments

**Admin Only:**
- `POST /approvals/override/{expense_id}` - Override expense approval status
- `GET /approvals/rules` - Get all approval rules
- `POST /approvals/rules` - Create an approval rule
- `PUT /approvals/rules/{rule_id}` - Update an approval rule
- `DELETE /approvals/rules/{rule_id}` - Delete an approval rule

### Companies (`/companies`)

- `GET /companies` - Get company information
- `PUT /companies` - Update company information (Admin only)

## Approval Workflow

The system supports multiple approval workflow types:

1. **Sequential Approval**: Expenses move through approvers in a defined sequence
2. **Percentage Rule**: Expense is approved when a percentage of approvers approve (e.g., 60%)
3. **Specific Approver Rule**: If a specific approver (e.g., CFO) approves, expense is auto-approved
4. **Hybrid Rule**: Combines percentage and specific approver rules

## Roles & Permissions

### Admin
- Create company (auto on signup)
- Manage users (create, update, delete)
- Set user roles
- Configure approval rules
- View all expenses
- Override approvals

### Manager
- Approve/reject expenses
- View team expenses
- See expense amounts in company's default currency
- Escalate as per rules

### Employee
- Submit expenses
- View own expenses
- Check approval status
- Update pending expenses

## Database Models

- **Company**: Company information with default currency
- **User**: Users with roles (Admin, Manager, Employee)
- **Expense**: Expense claims with amount, currency, category, description, date
- **ApprovalRule**: Approval workflow configuration
- **ApprovalRequest**: Individual approval requests in the workflow

## Authentication

All endpoints (except `/auth/signup` and `/auth/login`) require JWT authentication. Include the token in the Authorization header:

```
Authorization: Bearer <your_jwt_token>
```

