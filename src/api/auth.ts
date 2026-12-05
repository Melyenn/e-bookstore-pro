import { request } from './client';
import type { User } from './types';

export const fetchMe = () => request<{ user: User }>('/auth/me');
export const login = (email: string, password: string) =>
  request<{ user: User }>('/auth/login', { method: 'POST', body: { email, password } });
export const logout = () => request<void>('/auth/logout', { method: 'POST', body: {} });
export const requestOtp = (email: string, password: string) =>
  request<{ expiresInSec: number; resendAfterSec: number }>('/auth/signup/request-otp', {
    method: 'POST',
    body: { email, password },
  });
export const verifyOtp = (email: string, otp: string) =>
  request<{ user: User }>('/auth/signup/verify-otp', { method: 'POST', body: { email, otp } });
