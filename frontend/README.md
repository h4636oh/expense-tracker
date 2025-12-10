# Expense Tracker Frontend

A modern React + TypeScript frontend for the Expense Tracker application.

## Features

- **Authentication**: Login and Signup with JWT token management
- **Role-Based Access**: Different views for Admin, Manager, and Employee
- **Expense Management**: Submit, view, and update expense claims
- **Approval Workflow**: Review and approve/reject expenses (Managers/Admins)
- **User Management**: Create, edit, and manage users (Admin only)
- **Approval Rules**: Configure approval workflows (Admin only)
- **Company Settings**: Manage company information (Admin only)

## Setup

1. Install dependencies:
```bash
npm install
```

2. Create a `.env` file (optional):
```env
VITE_API_URL=http://localhost:8000/api
```

3. Start the development server:
```bash
npm run dev
```

The application will be available at `http://localhost:3000`

## Build

To build for production:
```bash
npm run build
```

## Project Structure

```
src/
├── api/           # API client and endpoints
├── components/    # Reusable components
├── context/       # React context (Auth)
├── pages/          # Page components
├── types/          # TypeScript type definitions
├── App.tsx         # Main app component with routing
└── main.tsx        # Entry point
```

## Technologies

- React 18
- TypeScript
- React Router
- Axios
- React Hook Form
- Tailwind CSS
- React Hot Toast

