import type {
  AIReport,
  ChatMessage,
  CheckIn,
  CheckInDraft,
  PhotoAngle,
  UserProfile
} from '../types/domain';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'include',
    ...init
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof data?.error === 'string' && data.error
        ? data.error
        : 'No pudimos completar esta acción. Intentá nuevamente.';
    throw new Error(message);
  }
  return data as T;
}

function buildCheckInFormData(draft: CheckInDraft): FormData {
  const fd = new FormData();
  fd.append('date', draft.date);
  fd.append('weightKg', String(draft.weightKg));
  if (typeof draft.bodyFatPct === 'number') {
    fd.append('bodyFatPct', String(draft.bodyFatPct));
  }
  if (typeof draft.energy === 'number') {
    fd.append('energy', String(draft.energy));
  }
  if (draft.notes) {
    fd.append('notes', draft.notes);
  }
  fd.append('measurements', JSON.stringify(draft.measurements));
  if (draft.removePhotos.length > 0) {
    fd.append('removePhotos', JSON.stringify(draft.removePhotos));
  }

  for (const angle of ['front', 'side', 'back'] as const) {
    const blob = draft.newPhotos[angle];
    if (blob) {
      fd.append(angle, blob, `${angle}.jpg`);
    }
  }
  return fd;
}

export const api = {
  async me(): Promise<UserProfile | null> {
    const res = await fetch('/api/auth/me', { credentials: 'include' });
    if (res.status === 401) return null;
    if (!res.ok) throw new Error('No se pudo verificar tu sesión.');
    const data = (await res.json()) as { user: UserProfile };
    return data.user;
  },

  async login(email: string, password: string): Promise<UserProfile> {
    const data = await request<{ user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    return data.user;
  },

  async register(payload: {
    name: string;
    email: string;
    password: string;
    inviteCode: string;
  }): Promise<UserProfile> {
    const data = await request<{ user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    return data.user;
  },

  async logout(): Promise<void> {
    await request('/api/auth/logout', { method: 'POST' });
  },

  async updateProfile(patch: Partial<UserProfile>): Promise<UserProfile> {
    const data = await request<{ user: UserProfile }>('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch)
    });
    return data.user;
  },

  async listCheckins(): Promise<CheckIn[]> {
    const data = await request<{ checkins: CheckIn[] }>('/api/checkins');
    return data.checkins;
  },

  async saveCheckin(draft: CheckInDraft): Promise<CheckIn> {
    const body = buildCheckInFormData(draft);
    if (draft.id) {
      const data = await request<{ checkin: CheckIn }>(`/api/checkins/${draft.id}`, {
        method: 'PUT',
        body
      });
      return data.checkin;
    }
    const data = await request<{ checkin: CheckIn }>('/api/checkins', {
      method: 'POST',
      body
    });
    return data.checkin;
  },

  async deleteCheckin(id: number): Promise<void> {
    await request(`/api/checkins/${id}`, { method: 'DELETE' });
  },

  async listReports(): Promise<AIReport[]> {
    const data = await request<{ reports: AIReport[] }>('/api/ai/reports');
    return data.reports;
  },

  async analyzeTrends(): Promise<AIReport> {
    const data = await request<{ report: AIReport }>('/api/ai/analyze-trends', {
      method: 'POST'
    });
    return data.report;
  },

  async analyzePhotos(
    beforeId: number,
    afterId?: number,
    angle?: PhotoAngle
  ): Promise<AIReport> {
    const data = await request<{ report: AIReport }>('/api/ai/analyze-photos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ beforeId, afterId, angle })
    });
    return data.report;
  },

  async listChat(): Promise<ChatMessage[]> {
    const data = await request<{ messages: ChatMessage[] }>('/api/ai/chat');
    return data.messages;
  },

  async sendChat(message: string): Promise<{
    userMessage: ChatMessage;
    assistantMessage: ChatMessage;
  }> {
    return request('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message })
    });
  },

  async clearChat(): Promise<void> {
    await request('/api/ai/chat', { method: 'DELETE' });
  },

  async clearHistory(): Promise<void> {
    await request('/api/account/history', { method: 'DELETE' });
  }
};
