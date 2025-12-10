import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { apiClient } from '../api/client';
import { User, UserRole } from '../types';
import toast from 'react-hot-toast';

interface UserFormData {
  email: string;
  password?: string;
  full_name: string;
  role: UserRole;
  manager_id?: number;
  is_manager_approver: boolean;
}

interface UserFormProps {
  user?: User | null;
  onClose: () => void;
}

export const UserForm: React.FC<UserFormProps> = ({ user, onClose }) => {
  const [managers, setManagers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const isEdit = !!user;

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
  } = useForm<UserFormData>({
    defaultValues: user
      ? {
          email: user.email,
          full_name: user.full_name,
          role: user.role,
          manager_id: user.manager_id || undefined,
          is_manager_approver: user.is_manager_approver,
        }
      : {
          role: UserRole.EMPLOYEE,
          is_manager_approver: false,
        },
  });

  const selectedRole = watch('role');

  useEffect(() => {
    loadManagers();
  }, []);

  const loadManagers = async () => {
    try {
      const users = await apiClient.getUsers();
      setManagers(users.filter((u) => u.role === UserRole.MANAGER || u.role === UserRole.ADMIN));
    } catch (error) {
      console.error('Failed to load managers:', error);
    }
  };

  const onSubmit = async (data: UserFormData) => {
    setLoading(true);
    try {
      if (isEdit) {
        const updateData: any = {
          email: data.email,
          full_name: data.full_name,
          role: data.role,
          manager_id: data.manager_id || null,
          is_manager_approver: data.is_manager_approver,
        };
        await apiClient.updateUser(user!.id, updateData);
        toast.success('User updated successfully');
      } else {
        if (!data.password) {
          toast.error('Password is required for new users');
          return;
        }
        await apiClient.createUser({
          ...data,
          password: data.password!,
        });
        toast.success('User created successfully');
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
      <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
        <div className="mt-3">
          <h3 className="text-lg font-medium text-gray-900 mb-4">
            {isEdit ? 'Edit User' : 'Create User'}
          </h3>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Full Name *</label>
              <input
                {...register('full_name', { required: 'Full name is required' })}
                type="text"
                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
              />
              {errors.full_name && (
                <p className="mt-1 text-sm text-red-600">{errors.full_name.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">Email *</label>
              <input
                {...register('email', {
                  required: 'Email is required',
                  pattern: {
                    value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                    message: 'Invalid email address',
                  },
                })}
                type="email"
                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
              />
              {errors.email && (
                <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
              )}
            </div>

            {!isEdit && (
              <div>
                <label className="block text-sm font-medium text-gray-700">Password *</label>
                <input
                  {...register('password', {
                    required: !isEdit ? 'Password is required' : false,
                    minLength: {
                      value: 6,
                      message: 'Password must be at least 6 characters',
                    },
                  })}
                  type="password"
                  className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                />
                {errors.password && (
                  <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>
                )}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700">Role *</label>
              <select
                {...register('role', { required: 'Role is required' })}
                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
              >
                <option value={UserRole.EMPLOYEE}>Employee</option>
                <option value={UserRole.MANAGER}>Manager</option>
              </select>
              {errors.role && <p className="mt-1 text-sm text-red-600">{errors.role.message}</p>}
            </div>

            {selectedRole === UserRole.EMPLOYEE && (
              <div>
                <label className="block text-sm font-medium text-gray-700">Manager</label>
                <select
                  {...register('manager_id')}
                  className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                >
                  <option value="">None</option>
                  {managers.map((manager) => (
                    <option key={manager.id} value={manager.id}>
                      {manager.full_name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {selectedRole === UserRole.MANAGER && (
              <div className="flex items-center">
                <input
                  {...register('is_manager_approver')}
                  type="checkbox"
                  className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                />
                <label className="ml-2 block text-sm text-gray-900">
                  Is Manager Approver
                </label>
              </div>
            )}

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

