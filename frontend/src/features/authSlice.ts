import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

interface User {
  id?: number;
  name: any;
  email: string;
  role: 'SUPER_ADMIN' | 'STAFF' | 'STUDENT';
  first_name: string;
  last_name: string;
  categories?: string[];
  category_name?: string | null;
  phone?: string;
  profile_photo?: string;
  student_type?: string | null;
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  loginPath: string;
}

const formatUserName = (u: any) => {
  if (!u) return null;
  let first = (u.first_name || '').trim();
  let last = (u.last_name || '').trim();

  // Strip email if present in names
  if (last.includes('@')) {
    last = '';
    u.last_name = '';
  }
  if (first.includes('@')) {
    first = first.split('@')[0];
    u.first_name = first;
  }

  let clean = `${first} ${last}`.trim();
  clean = clean.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '').trim();

  if (!clean) {
    clean = u.role === 'SUPER_ADMIN' ? 'Admin' : u.role === 'STAFF' ? 'Mentor' : 'Student';
  }
  u.name = clean;
  return u;
};

const getStoredUser = (): User | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('user');
    if (!raw || raw === 'undefined' || raw === 'null') return null;
    return formatUserName(JSON.parse(raw));
  } catch {
    return null;
  }
};

const getStoredToken = (key: string): string | null => {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const rawStoredUser = getStoredUser();
const storedUser = rawStoredUser;
if (typeof window !== 'undefined' && storedUser) {
  try {
    localStorage.setItem('user', JSON.stringify(storedUser));
  } catch {}
}
const storedLoginPath = (typeof window !== 'undefined' && getStoredToken('loginPath')) || '/login';

const initialState: AuthState = {
  user: storedUser,
  accessToken: getStoredToken('accessToken'),
  refreshToken: getStoredToken('refreshToken'),
  isAuthenticated: !!getStoredToken('accessToken'),
  loginPath: storedLoginPath,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    loginSuccess(state, action: PayloadAction<{ user: User; access: string; refresh: string; loginPath: string }>) {
      const u = formatUserName({ ...action.payload.user });
      state.user = u;
      state.accessToken = action.payload.access;
      state.refreshToken = action.payload.refresh;
      state.isAuthenticated = true;
      state.loginPath = action.payload.loginPath;

      localStorage.setItem('user', JSON.stringify(u));
      localStorage.setItem('accessToken', action.payload.access);
      localStorage.setItem('refreshToken', action.payload.refresh);
      localStorage.setItem('loginPath', action.payload.loginPath);
    },
    updateUser(state, action: PayloadAction<Partial<User>>) {
      if (state.user) {
        const updated = formatUserName({ ...state.user, ...action.payload });
        state.user = updated;
        localStorage.setItem('user', JSON.stringify(updated));
      }
    },
    logout(state) {
      state.user = null;
      state.accessToken = null;
      state.refreshToken = null;
      state.isAuthenticated = false;
      // keep loginPath in state so redirect works, but clear other auth data

      localStorage.removeItem('user');
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      // Do NOT clear loginPath — needed for post-logout redirect
      
      // Clear any polling intervals by dispatching a custom event
      window.dispatchEvent(new Event('auth-logout'));
    }
  }
});

export const { loginSuccess, updateUser, logout } = authSlice.actions;
export default authSlice.reducer;
export type { User };
