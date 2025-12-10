import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { apiClient } from '../api/client';
import { ApprovalRule, ApprovalRuleType, User } from '../types';
import toast from 'react-hot-toast';

interface ApprovalRuleFormData {
  rule_type: ApprovalRuleType;
  percentage_threshold?: number;
  specific_approver_id?: number;
  approver_sequence?: number[];
  is_active: boolean;
}

interface ApprovalRuleFormProps {
  rule?: ApprovalRule | null;
  onClose: () => void;
}

export const ApprovalRuleForm: React.FC<ApprovalRuleFormProps> = ({ rule, onClose }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedApprovers, setSelectedApprovers] = useState<number[]>([]);
  const isEdit = !!rule;

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
  } = useForm<ApprovalRuleFormData>({
    defaultValues: rule
      ? {
          rule_type: rule.rule_type,
          percentage_threshold: rule.percentage_threshold || undefined,
          specific_approver_id: rule.specific_approver_id || undefined,
          approver_sequence: rule.approver_sequence || [],
          is_active: rule.is_active,
        }
      : {
          rule_type: ApprovalRuleType.PERCENTAGE,
          is_active: true,
        },
  });

  const ruleType = watch('rule_type');

  useEffect(() => {
    loadUsers();
    if (rule?.approver_sequence) {
      setSelectedApprovers(rule.approver_sequence);
    }
  }, []);

  const loadUsers = async () => {
    try {
      const data = await apiClient.getUsers();
      setUsers(data);
    } catch (error) {
      console.error('Failed to load users:', error);
    }
  };

  const toggleApprover = (userId: number) => {
    setSelectedApprovers((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const onSubmit = async (data: ApprovalRuleFormData) => {
    setLoading(true);
    try {
      const submitData: any = {
        rule_type: data.rule_type,
        is_active: data.is_active,
      };

      if (data.rule_type === ApprovalRuleType.PERCENTAGE || data.rule_type === ApprovalRuleType.HYBRID) {
        if (!data.percentage_threshold) {
          toast.error('Percentage threshold is required');
          return;
        }
        submitData.percentage_threshold = data.percentage_threshold;
      }

      if (data.rule_type === ApprovalRuleType.SPECIFIC_APPROVER || data.rule_type === ApprovalRuleType.HYBRID) {
        if (!data.specific_approver_id) {
          toast.error('Specific approver is required');
          return;
        }
        submitData.specific_approver_id = data.specific_approver_id;
      }

      if (selectedApprovers.length > 0) {
        submitData.approver_sequence = selectedApprovers;
      }

      if (isEdit) {
        await apiClient.updateApprovalRule(rule!.id, submitData);
        toast.success('Approval rule updated successfully');
      } else {
        await apiClient.createApprovalRule(submitData);
        toast.success('Approval rule created successfully');
      }
      onClose();
    } catch (error) {
      // Error handled by API client
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
      <div className="relative top-20 mx-auto p-5 border w-full max-w-2xl shadow-lg rounded-md bg-white">
        <div className="mt-3">
          <h3 className="text-lg font-medium text-gray-900 mb-4">
            {isEdit ? 'Edit Approval Rule' : 'Create Approval Rule'}
          </h3>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Rule Type *</label>
              <select
                {...register('rule_type', { required: 'Rule type is required' })}
                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
              >
                <option value={ApprovalRuleType.PERCENTAGE}>Percentage</option>
                <option value={ApprovalRuleType.SPECIFIC_APPROVER}>Specific Approver</option>
                <option value={ApprovalRuleType.HYBRID}>Hybrid</option>
              </select>
              {errors.rule_type && (
                <p className="mt-1 text-sm text-red-600">{errors.rule_type.message}</p>
              )}
            </div>

            {(ruleType === ApprovalRuleType.PERCENTAGE || ruleType === ApprovalRuleType.HYBRID) && (
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Percentage Threshold *
                </label>
                <input
                  {...register('percentage_threshold', {
                    required: ruleType === ApprovalRuleType.PERCENTAGE || ruleType === ApprovalRuleType.HYBRID,
                    min: { value: 0, message: 'Must be between 0 and 100' },
                    max: { value: 100, message: 'Must be between 0 and 100' },
                  })}
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                  placeholder="e.g., 60"
                />
                {errors.percentage_threshold && (
                  <p className="mt-1 text-sm text-red-600">
                    {errors.percentage_threshold.message}
                  </p>
                )}
              </div>
            )}

            {(ruleType === ApprovalRuleType.SPECIFIC_APPROVER ||
              ruleType === ApprovalRuleType.HYBRID) && (
              <div>
                <label className="block text-sm font-medium text-gray-700">
                  Specific Approver *
                </label>
                <select
                  {...register('specific_approver_id', {
                    required:
                      ruleType === ApprovalRuleType.SPECIFIC_APPROVER ||
                      ruleType === ApprovalRuleType.HYBRID,
                  })}
                  className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                >
                  <option value="">Select approver</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.full_name} ({user.role})
                    </option>
                  ))}
                </select>
                {errors.specific_approver_id && (
                  <p className="mt-1 text-sm text-red-600">
                    {errors.specific_approver_id.message}
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Approver Sequence (Select in order)
              </label>
              <div className="border border-gray-300 rounded-md p-3 max-h-48 overflow-y-auto">
                {users.length === 0 ? (
                  <p className="text-sm text-gray-500">No users available</p>
                ) : (
                  users.map((user) => (
                    <label key={user.id} className="flex items-center mb-2">
                      <input
                        type="checkbox"
                        checked={selectedApprovers.includes(user.id)}
                        onChange={() => toggleApprover(user.id)}
                        className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                      />
                      <span className="ml-2 text-sm text-gray-700">
                        {user.full_name} ({user.role})
                        {selectedApprovers.includes(user.id) && (
                          <span className="ml-2 text-xs text-gray-500">
                            Step {selectedApprovers.indexOf(user.id) + 1}
                          </span>
                        )}
                      </span>
                    </label>
                  ))
                )}
              </div>
            </div>

            <div className="flex items-center">
              <input
                {...register('is_active')}
                type="checkbox"
                className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
              />
              <label className="ml-2 block text-sm text-gray-900">Active</label>
            </div>

            <div className="flex justify-end space-x-3 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50"
              >
                {loading ? 'Saving...' : isEdit ? 'Update' : 'Create'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

