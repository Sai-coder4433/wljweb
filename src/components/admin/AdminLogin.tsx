import React, { useState } from 'react';
import { Lock, ArrowLeft, AlertCircle, Eye, EyeOff } from 'lucide-react';

interface AdminLoginProps {
  onLoginSuccess: () => void;
  onExit: () => void;
  cloudPassword?: string;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({ onLoginSuccess, onExit, cloudPassword }) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const entered = password.trim();

    const customStored =
      localStorage.getItem('wlj_admin_master_password') ||
      localStorage.getItem('wlj_admin_custom_pin');
    const validPassword = cloudPassword || customStored || '19511951';

    if (entered === validPassword || (entered === '19511951' && !customStored)) {
      sessionStorage.setItem('wlj_admin_session_token', 'auth_' + Date.now());
      onLoginSuccess();
    } else {
      setError(true);
      setErrorMessage('Incorrect password. Please enter a valid admin password.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-center items-center px-4 py-12">
      <button
        onClick={onExit}
        className="mb-6 flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Website
      </button>

      <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl shadow-sm p-6 sm:p-8">
        <div className="text-center mb-6">
          <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center mx-auto mb-3">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-lg font-semibold text-slate-900">Admin Panel Login</h1>
          <p className="text-xs text-slate-500 mt-1">Wafgaonkar Laxmi Jewellers</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(false);
                }}
                autoFocus
                placeholder="Enter admin password"
                className="w-full bg-white border border-slate-300 rounded-lg pl-3.5 pr-10 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-slate-900"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {error && (
              <p className="mt-2 text-xs text-red-600 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                {errorMessage}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-sm cursor-pointer"
          >
            Login
          </button>
        </form>
      </div>
    </div>
  );
};
