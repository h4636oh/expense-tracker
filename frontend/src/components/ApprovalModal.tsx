import { useState } from 'react';
import { apiClient } from '../api/client';
import { ApprovalRequest, ApprovalRequestStatus } from '../types';
import { format } from 'date-fns';
import toast from 'react-hot-toast';

interface ApprovalModalProps {
  approval: ApprovalRequest;
  onClose: () => void;
}

export const ApprovalModal: React.FC<ApprovalModalProps> = ({ approval, onClose }) => {
  const [status, setStatus] = useState<ApprovalRequestStatus>(ApprovalRequestStatus.APPROVED);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setLoading(true);
    try {
      await apiClient.approveExpense({
        expense_id: approval.expense_id,
        status,
        comment: comment || undefined,
      });
      toast.success(`Expense ${status === ApprovalRequestStatus.APPROVED ? 'approved' : 'rejected'} successfully`);
      onClose();
    } catch (error) {
      // Error handled by API client
    } finally {
      setLoading(false);
    }
  };

  const expense = approval.expense;

  return (
    <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
      <div className="relative top-20 mx-auto p-5 border w-full max-w-2xl shadow-lg rounded-md bg-white">
        <div className="mt-3">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Review Expense</h3>

          {expense && (
            <div className="space-y-4 mb-6">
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
                <div>
                  <label className="block text-sm font-medium text-gray-500">Status</label>
                  <p className="mt-1 text-sm text-gray-900">{expense.status}</p>
                </div>
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-500">Description</label>
                  <p className="mt-1 text-sm text-gray-900">{expense.description || '-'}</p>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Decision *</label>
              <div className="flex space-x-4">
                <label className="flex items-center">
                  <input
                    type="radio"
                    value={ApprovalRequestStatus.APPROVED}
                    checked={status === ApprovalRequestStatus.APPROVED}
                    onChange={(e) => setStatus(e.target.value as ApprovalRequestStatus)}
                    className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300"
                  />
                  <span className="ml-2 text-sm text-gray-700">Approve</span>
                </label>
                <label className="flex items-center">
                  <input
                    type="radio"
                    value={ApprovalRequestStatus.REJECTED}
                    checked={status === ApprovalRequestStatus.REJECTED}
                    onChange={(e) => setStatus(e.target.value as ApprovalRequestStatus)}
                    className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300"
                  />
                  <span className="ml-2 text-sm text-gray-700">Reject</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Comment</label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={4}
                className="block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                placeholder="Add a comment (optional)"
              />
            </div>
          </div>

          <div className="flex justify-end space-x-3 pt-4 mt-6">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={loading}
              className={`px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white disabled:opacity-50 ${
                status === ApprovalRequestStatus.APPROVED
                  ? 'bg-green-600 hover:bg-green-700'
                  : 'bg-red-600 hover:bg-red-700'
              }`}
            >
              {loading
                ? 'Processing...'
                : status === ApprovalRequestStatus.APPROVED
                ? 'Approve'
                : 'Reject'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

