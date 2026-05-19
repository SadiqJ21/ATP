/**
 *  API client (for edge functions calls) & shared types
 */
import { createClient } from '@supabase/supabase-js';

const BASE =
  `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1`;

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(
  path: string,
  token: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body && !(options.body instanceof FormData)
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...options.headers,
    },
  });

  const json = await res.json().catch(() => ({ error: res.statusText }));

  if (!res.ok) {
    throw new ApiError(res.status, json?.error ?? `Request failed (${res.status})`);
  }

  return json as T;
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export const authApi = {
  login: (email: string, password: string) =>
    request<{ session: Session; profile: Profile }>('/api/auth/login', '', {
      method: 'POST',
      headers: { Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}` },
      body: JSON.stringify({ email, password }),
    }),

  logout: (token: string) =>
    request<{ success: boolean }>('/api/auth/logout', token, { method: 'POST' }),

  resetPassword: (email: string) =>
    request<{ success: boolean }>('/api/auth/reset-password', '', {
      method: 'POST',
      headers: { Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}` },
      body: JSON.stringify({ email }),
    }),
};

// ─── Users (admin) ────────────────────────────────────────────────────────────

export const usersApi = {
  /** Create a new auth user + profile row */
  create: (data: CreateUserPayload, token: string) =>
    request<Profile>('/api/users', token, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  /** Delete an auth user and their profile */
  delete: (id: string, token: string) =>
    request<{ success: boolean }>(`/api/users/${id}`, token, { method: 'DELETE' }),

  /** Reassign a trainee's manager */
  reassignManager: (traineeId: string, managerId: string, token: string) =>
    request<Profile>(`/api/users/${traineeId}/manager`, token, {
      method: 'PUT',
      body: JSON.stringify({ manager_id: managerId }),
    }),
};

// ─── Audit log (admin) ────────────────────────────────────────────────────────

export const auditApi = {
  list: (token: string, params?: { action?: string; page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.action) qs.set('action', params.action);
    if (params?.page)   qs.set('page',   String(params.page));
    if (params?.limit)  qs.set('limit',  String(params.limit));
    const query = qs.toString() ? `?${qs}` : '';
    return request<{ logs: AuditLog[]; total: number }>(`/api/audit${query}`, token);
  },
};

// ─── Profiles ─────────────────────────────────────────────────────────────────

export const profilesApi = {
  get: (id: string, token: string) =>
    request<Profile>(`/api/profiles/${id}`, token),

  update: (id: string, updates: Partial<Profile>, token: string) =>
    request<Profile>(`/api/profiles/${id}`, token, {
      method: 'PUT',
      body: JSON.stringify(updates),
    }),

  list: (token: string) =>
    request<Profile[]>('/api/profiles', token),
};

// ─── Departments ──────────────────────────────────────────────────────────────

export const departmentsApi = {
  list: (token: string) =>
    request<Department[]>('/api/departments', token),
};

// ─── Courses ──────────────────────────────────────────────────────────────────

export const coursesApi = {
  list: (token: string, params?: { department?: string; search?: string; status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.department) qs.set('department', params.department);
    if (params?.search) qs.set('search', params.search);
    if (params?.status) qs.set('status', params.status);
    const query = qs.toString() ? `?${qs}` : '';
    return request<Course[]>(`/api/courses${query}`, token);
  },

  get: (id: string, token: string) =>
    request<Course>(`/api/courses/${id}`, token),

  create: (data: Partial<Course>, token: string) =>
    request<Course>('/api/courses', token, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (id: string, data: Partial<Course>, token: string) =>
    request<Course>(`/api/courses/${id}`, token, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  archive: (id: string, token: string, restore = false) =>
    request<Course>(`/api/courses/${id}/archive`, token, {
      method: 'POST',
      body: JSON.stringify({ status: restore ? 'active' : 'archived' }),
    }),

  delete: (id: string, token: string) =>
    request<{ success: boolean }>(`/api/courses/${id}`, token, { method: 'DELETE' }),

  uploadResource: (courseId: string, file: File, token: string) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<CourseResource & { signed_url: string }>(
      `/api/courses/${courseId}/resources`,
      token,
      { method: 'POST', body: fd },
    );
  },

  deleteResource: (resourceId: string, token: string) =>
    request<{ success: boolean }>(`/api/course-resources/${resourceId}`, token, {
      method: 'DELETE',
    }),

  getResourceUrl: (courseId: string, resourceId: string, token: string) =>
    request<{ signed_url: string; is_link: boolean }>(
      `/api/courses/${courseId}/resources/${resourceId}/url`,
      token,
    ),

  /** Add a link resource (Teams recording, external URL, etc.) */
  uploadLink: (courseId: string, title: string, url: string, token: string) =>
    request<CourseResource>(
      `/api/courses/${courseId}/resources`,
      token,
      { method: 'POST', body: JSON.stringify({ title, url }) },
    ),
};

// ─── Progress ─────────────────────────────────────────────────────────────────

export const progressApi = {
  get: (courseId: string, token: string) =>
    request<CourseProgress[]>(`/api/courses/${courseId}/progress`, token),

  markComplete: (courseId: string, resourceId: string, token: string) =>
    request<CourseProgress>(
      `/api/courses/${courseId}/progress/${resourceId}`,
      token,
      { method: 'POST' },
    ),

  checkCompletion: (courseId: string, token: string) =>
    request<CompletionStatus>(`/api/courses/${courseId}/check-completion`, token),
};

// ─── Enrollments ──────────────────────────────────────────────────────────────

export const enrollmentsApi = {
  list: (token: string) =>
    request<Enrollment[]>('/api/enrollments', token),

  enroll: (courseId: string, token: string) =>
    request<Enrollment>('/api/enrollments', token, {
      method: 'POST',
      body: JSON.stringify({ course_id: courseId }),
    }),

  review: (
    id: string,
    status: 'enrolled' | 'rejected',
    feedback: string | null,
    token: string,
  ) =>
    request<Enrollment>(`/api/enrollments/${id}`, token, {
      method: 'PUT',
      body: JSON.stringify({ status, manager_feedback: feedback }),
    }),
};

// ─── Certifications ───────────────────────────────────────────────────────────

export const certificationsApi = {
  list: (token: string, traineeId?: string) => {
    const qs = traineeId ? `?trainee_id=${traineeId}` : '';
    return request<Certification[]>(`/api/certifications${qs}`, token);
  },

  create: (courseId: string, certificateUrl: string | null, token: string) =>
    request<Certification>('/api/certifications', token, {
      method: 'POST',
      body: JSON.stringify({ course_id: courseId, certificate_url: certificateUrl }),
    }),

  getUrl: (certId: string, token: string) =>
    request<{ signed_url: string }>(`/api/certifications/${certId}/url`, token),

  upload: (file: File, token: string) => {
    const formData = new FormData();
    formData.append('file', file);
    return request<{ path: string; signed_url: string }>(
      '/api/certifications/upload',
      token,
      { method: 'POST', body: formData },
    );
  },

  selfUpload: (
    data: {
      certificate_url: string;
      certificate_name: string;
      issued_date: string;
      expiry_date: string;
    },
    token: string,
  ) =>
    request<Certification>('/api/certifications/self-upload', token, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
};

// ─── Notifications ────────────────────────────────────────────────────────────

export const notificationsApi = {
  list: (token: string) =>
    request<Notification[]>('/api/notifications', token),

  markRead: (id: string, token: string) =>
    request<{ success: boolean }>(`/api/notifications/${id}/read`, token, {
      method: 'PUT',
    }),

  markAllRead: (token: string) =>
    request<{ success: boolean }>('/api/notifications/read-all', token, {
      method: 'PUT',
    }),
};

// ─── Compliance ───────────────────────────────────────────────────────────────

export const complianceApi = {
  status: (token: string, traineeId?: string) => {
    const qs = traineeId ? `?trainee_id=${traineeId}` : '';
    return request<ComplianceStatus>(`/api/compliance/status${qs}`, token);
  },

  team: (token: string) =>
    request<TeamMember[]>('/api/team/compliance', token),
};

// ─── Chat api ─────────────────────────────────────────────────────────────────────
export const chatApi = {
  getRooms: (token: string) =>
    request<ChatRoom[]>('/api/chat/rooms', token),

  getMessages: (roomId: string, token: string, limit = 50) =>
    request<ChatMessage[]>(`/api/chat/rooms/${roomId}/messages?limit=${limit}`, token),

  sendMessage: (roomId: string, message: string, token: string) =>
    request<ChatMessage>(`/api/chat/rooms/${roomId}/messages`, token, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),
};

// ─── Shared Types ─────────────────────────────────────────────────────────────

export interface Session {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: 'trainee' | 'manager' | 'admin';
  job_title?: string;
  phone?: string;
  address?: string;
  manager_id?: string;
  department_id?: string;
  departments?: { name: string };
  manager?: { full_name: string };
}

export interface Department {
  id: string;
  name: string;
}

export interface Course {
  id: string;
  title: string;
  description?: string;
  status: 'active' | 'archived';
  department_id: string;
  cert_validity_months: number;
  enrollment_duration_months: number;
  departments?: { name: string };
  course_resources?: CourseResource[];
}

export interface CourseResource {
  id: string;
  course_id: string;
  file_url: string;
  file_type: 'pdf' | 'video' | 'document' | 'link' | 'other';
  resource_type: 'file' | 'link';
  title: string;
  created_at: string;
}

export interface CourseProgress {
  id: string;
  user_id: string;
  course_id: string;
  resource_id: string;
  completed: boolean;
  completed_at?: string;
}

export interface CompletionStatus {
  totalResources: number;
  completedResources: number;
  allCompleted: boolean;
}

export interface Enrollment {
  id: string;
  trainee_id: string;
  course_id: string;
  status: 'pending' | 'enrolled' | 'rejected' | 'completed';
  manager_feedback?: string;
  requested_at: string;
  reviewed_at?: string;
  expires_at?: string;
  courses?: { id: string; title: string; departments?: { name: string }; enrollment_duration_months?: number };
  profiles?: { id: string; full_name: string; email: string };
}

export interface Certification {
  id: string;
  trainee_id: string;
  course_id: string;
  name: string | null;
  issued_date: string;
  expiry_date: string;
  certificate_url?: string;
  courses?: { title: string };
  profiles?: { full_name: string };
}

export interface Notification {
  id: string;
  user_id: string;
  message: string;
  type: 'new_enrollment' | 'status_update' | 'expiry_warning';
  is_read: boolean;
  created_at: string;
}

export interface ComplianceStatus {
  status: 'green' | 'yellow' | 'red';
  active: number;
  expiringSoon: number;
  expired: number;
  certifications: Certification[];
}

export interface TeamMember {
  id: string;
  full_name: string;
  email: string;
  status: 'green' | 'yellow' | 'red';
  certifications: Certification[];
}

export interface CreateUserPayload {
  email: string;
  password: string;
  full_name: string;
  role: 'trainee' | 'manager' | 'admin';
  department_id?: string;
  manager_id?: string;
  job_title?: string;
  phone?: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_name: string | null;
  action: string;
  target_type: string | null;
  target_id: string | null;
  target_name: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface ChatRoom {
  id: string;
  name: string;
  type: 'public' | 'department';
  department_id: string | null;
  created_at: string;
}

export interface ChatMessage {
  id: string;
  room_id: string;
  sender_id: string;
  message: string;
  created_at: string;
  profiles?: { full_name: string };
}

export const supabaseRealtime = createClient(
  import.meta.env.VITE_SUPABASE_URL!,
  import.meta.env.VITE_SUPABASE_ANON_KEY!,
  {
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  }
);