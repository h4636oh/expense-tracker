import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { apiClient } from '../api/client';
import { Expense, ExpenseStatus } from '../types';
import { format } from 'date-fns';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

export const ExpenseDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, isEmployee } = useAuth();
  const [expense, setExpense] = useState<Expense | null>(null);
  const [loading, setLoading] = useState(true);
  const [convertedAmount, setConvertedAmount] = useState<{
    original_amount: number;
    original_currency: string;
    converted_amount: number;
    company_currency: string;
  } | null>(null);

  useEffect(() => {
    loadExpense();
  }, [id]);

  const loadExpense = async () => {
    try {
      setLoading(true);
      const data = await apiClient.getExpense(Number(id));
      setExpense(data);

      // Load converted amount if manager/admin
      if (user?.role !== 'employee') {
        try {
          const converted = await apiClient.getExpenseAmountInCompanyCurrency(Number(id));
          setConvertedAmount(converted);
        } catch (error) {
          // Ignore if not available
        }
      }
    } catch (error) {
      toast.error('Failed to load expense');
      navigate('/expenses');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: ExpenseStatus) => {
    switch (status) {
      case ExpenseStatus.APPROVED:
        return 'bg-green-100 text-green-800';
      case ExpenseStatus.REJECTED:
        return 'bg-red-100 text-red-800';
      case ExpenseStatus.PENDING:
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!expense) {
    return <div>Expense not found</div>;
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <Link
          to="/expenses"
          className="text-primary-600 hover:text-primary-900 text-sm font-medium"
        >
          ← Back to Expenses
        </Link>
        <h1 className="text-3xl font-bold text-gray-900 mt-2">Expense Details</h1>
      </div>

      <div className="bg-white shadow rounded-lg overflow-hidden">
        <div className="px-6 py-5 border-b border-gray-200">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-medium text-gray-900">Expense Information</h2>
            <span
              className={`px-3 py-1 inline-flex text-sm leading-5 font-semibold rounded-full ${getStatusColor(
                expense.status
              )}`}
            >
              {expense.status}
            </span>
          </div>
        </div>

        <div className="px-6 py-5 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-500">Date</label>
              <p className="mt-1 text-sm text-gray-900">
                {format(new Date(expense.date), 'MMMM dd, yyyy')}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500">Category</label>
              <p className="mt-1 text-sm text-gray-900">{expense.category}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500">Amount</label>
              <p className="mt-1 text-sm text-gray-900">
                {expense.currency} {expense.amount.toFixed(2)}
              </p>
            </div>
            {convertedAmount && (
              <div>
                <label className="block text-sm font-medium text-gray-500">
                  Amount ({convertedAmount.company_currency})
                </label>
                <p className="mt-1 text-sm text-gray-900">
                  {convertedAmount.company_currency} {convertedAmount.converted_amount.toFixed(2)}
                </p>
              </div>
            )}
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-500">Description</label>
              <p className="mt-1 text-sm text-gray-900">{expense.description || '-'}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-500">Submitted</label>
              <p className="mt-1 text-sm text-gray-900">
                {format(new Date(expense.created_at), 'MMM dd, yyyy HH:mm')}
              </p>
            </div>
            {expense.updated_at && (
              <div>
                <label className="block text-sm font-medium text-gray-500">Last Updated</label>
                <p className="mt-1 text-sm text-gray-900">
                  {format(new Date(expense.updated_at), 'MMM dd, yyyy HH:mm')}
                </p>
              </div>
            )}
          </div>
        </div>

        {isEmployee && expense.status === ExpenseStatus.PENDING && (
          <div className="px-6 py-4 bg-gray-50 border-t border-gray-200">
            <Link
              to={`/expenses/${expense.id}/edit`}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-primary-600 hover:bg-primary-700"
            >
              Edit Expense
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

