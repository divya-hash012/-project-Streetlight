import { Eye, EyeOff, KeyRound, Shield } from 'lucide-react';
import { useState } from 'react';
import type { AuthUser } from '../shared/types';
import { api } from '../lib/api';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../lib/firebase';

interface AdminLoginPageProps {
  onSuccess: (admin: AuthUser) => void;
  onNavigateCitizenLogin: () => void;
}

export function AdminLoginPage({ onSuccess, onNavigateCitizenLogin }: AdminLoginPageProps) {
  const [email, setEmail] = useState(BOOTSTRAPPED_ADMIN_EMAIL);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setError('Please enter a valid administrator email address.');
      return;
    }

    if (!password) {
      setError('Please enter the administrator password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.loginAdmin({ email: trimmedEmail, password });
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid administrator email or password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-14rem)] bg-slate-50 py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="bg-gradient-to-r from-blue-900 via-indigo-950 to-violet-950 text-white px-8 py-7 space-y-2">
          <div className="h-10 w-10 rounded-xl bg-violet-500/20 border border-violet-400/40 flex items-center justify-center mb-3">
            <Shield className="h-5 w-5 text-violet-300" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Administrator Login</h1>
          <p className="text-xs text-blue-100/85 leading-relaxed">
            Restricted access for the authorized municipal streetlight administrator.
          </p>
        </div>

        <div className="p-8 space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-900"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="admin-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Administrator Email
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={BOOTSTRAPPED_ADMIN_EMAIL}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter administrator password"
                  className="w-full px-3.5 py-2.5 pr-10 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-violet-700 hover:from-blue-600 hover:to-violet-600 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? 'Verifying...' : 'Sign In to Admin Dashboard'}</span>
            </button>

            <div className="pt-4 border-t border-slate-200 text-center">
              <button
                type="button"
                onClick={onNavigateCitizenLogin}
                className="text-xs font-medium text-violet-700 hover:text-violet-600 underline underline-offset-2 cursor-pointer"
              >
                Not an administrator? Go to Citizen Login
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
