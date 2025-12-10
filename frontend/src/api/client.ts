import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import toast from 'react-hot-toast';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors() {
    // Request interceptor - add token to headers
    this.client.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        const token = localStorage.getItem('access_token');
        if (token && config.headers) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    // Response interceptor - handle errors
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response) {
          const status = error.response.status;
          const message = error.response.data?.detail || 'An error occurred';

          if (status === 401) {
            // Unauthorized - clear token and redirect to login
            localStorage.removeItem('access_token');
            localStorage.removeItem('user');
            window.location.href = '/login';
            toast.error('Session expired. Please login again.');
          } else if (status === 403) {
            toast.error('You do not have permission to perform this action.');
          } else if (status >= 500) {
            toast.error('Server error. Please try again later.');
          } else {
            toast.error(message);
          }
        } else {
          toast.error('Network error. Please check your connection.');
        }
        return Promise.reject(error);
      }
    );
  }

  // Auth endpoints
  async login(data: { email: string; password: string }) {
    const response = await this.client.post('/auth/login', data);
    return response.data;
  }

  async signup(data: { email: string; password: string; full_name: string }) {
    const response = await this.client.post('/auth/signup', data);
    return response.data;
  }

  async getCurrentUser() {
    const response = await this.client.get('/auth/me');
    return response.data;
  }

  // User endpoints
  async getUsers() {
    const response = await this.client.get('/users');
    return response.data;
  }

  async getUser(userId: number) {
    const response = await this.client.get(`/users/${userId}`);
    return response.data;
  }

  async createUser(data: any) {
    const response = await this.client.post('/users', data);
    return response.data;
  }

  async updateUser(userId: number, data: any) {
    const response = await this.client.put(`/users/${userId}`, data);
    return response.data;
  }

  async deleteUser(userId: number) {
    await this.client.delete(`/users/${userId}`);
  }

  async changeUserRole(userId: number, role: string) {
    const response = await this.client.patch(`/users/${userId}/role`, { role });
    return response.data;
  }

  async assignManager(userId: number, managerId: number) {
    const response = await this.client.patch(`/users/${userId}/manager`, { manager_id: managerId });
    return response.data;
  }

  // Expense endpoints
  async submitExpense(data: any) {
    const response = await this.client.post('/expenses', data);
    return response.data;
  }

  async getMyExpenses(status?: string) {
    const params = status ? { status } : {};
    const response = await this.client.get('/expenses/my-expenses', { params });
    return response.data;
  }

  async getTeamExpenses(status?: string) {
    const params = status ? { status } : {};
    const response = await this.client.get('/expenses/team-expenses', { params });
    return response.data;
  }

  async getAllExpenses(status?: string) {
    const params = status ? { status } : {};
    const response = await this.client.get('/expenses/all-expenses', { params });
    return response.data;
  }

  async getExpense(expenseId: number) {
    const response = await this.client.get(`/expenses/${expenseId}`);
    return response.data;
  }

  async updateExpense(expenseId: number, data: any) {
    const response = await this.client.put(`/expenses/${expenseId}`, data);
    return response.data;
  }

  async getExpenseAmountInCompanyCurrency(expenseId: number) {
    const response = await this.client.get(`/expenses/${expenseId}/amount-in-company-currency`);
    return response.data;
  }

  // Approval endpoints
  async getPendingApprovals() {
    const response = await this.client.get('/approvals/pending');
    return response.data;
  }

  async approveExpense(data: { expense_id: number; status: string; comment?: string }) {
    const response = await this.client.post('/approvals/approve', data);
    return response.data;
  }

  async overrideApproval(expenseId: number, data: { status: string; comment?: string }) {
    const response = await this.client.post(`/approvals/override/${expenseId}`, data);
    return response.data;
  }

  async getApprovalRules() {
    const response = await this.client.get('/approvals/rules');
    return response.data;
  }

  async createApprovalRule(data: any) {
    const response = await this.client.post('/approvals/rules', data);
    return response.data;
  }

  async updateApprovalRule(ruleId: number, data: any) {
    const response = await this.client.put(`/approvals/rules/${ruleId}`, data);
    return response.data;
  }

  async deleteApprovalRule(ruleId: number) {
    await this.client.delete(`/approvals/rules/${ruleId}`);
  }

  // Company endpoints
  async getCompany() {
    const response = await this.client.get('/companies');
    return response.data;
  }

  async updateCompany(data: any) {
    const response = await this.client.put('/companies', data);
    return response.data;
  }
}

export const apiClient = new ApiClient();

