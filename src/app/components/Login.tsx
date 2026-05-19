import { useState } from 'react';
import { AlertCircle, CheckCircle, Loader2, Mail, Lock } from 'lucide-react';
import { authApi, type Session, type Profile } from '../../lib/api';
import logo from './ui/logo.png';
import loginImage from './ui/login.png';

interface LoginProps {
  onLogin: (session: Session, profile: Profile) => void;
}

type View = 'login' | 'forgot' | 'forgot-sent';

export function Login({ onLogin }: LoginProps) {
  const [view, setView] = useState<View>('login');

  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Reset state
  const [resetEmail, setResetEmail] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  // Handle login form submission
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const { session, profile } = await authApi.login(email, password);
      onLogin(session, profile);
    } catch (err: any) {
      setLoginError(err.message ?? 'Login failed. Please try again.');
    } finally {
      setLoginLoading(false);
    }
  };

  // Handle password reset
  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError('');
    setResetLoading(true);
    try {
      await authApi.resetPassword(resetEmail);
      setView('forgot-sent');
    } catch (err: any) {
      setResetError(err.message ?? 'Request failed. Please try again.');
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50 to-cyan-50 p-4">
      <div className="w-full max-w-6xl flex bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden h-[700px]">
        
        {/* Left side - Image */}
        <div className="hidden lg:flex lg:w-1/2 items-stretch bg-gradient-to-br from-[#2596be] to-[#1a7a9e] overflow-hidden relative">
          <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent z-10" />
          <img
            src={loginImage}
            alt="Training illustration"
            className="w-full h-full object-cover"
          />
        </div>

        {/* Right side - Form */}
        <div className="w-full lg:w-1/2 p-8 sm:p-12 flex flex-col">
          
          {/* Logo and title */}
          <div className="text-center mb-6 flex-shrink-0">
            <img
              src={logo}
              alt="Alba Training Portal"
              className="h-24 w-auto mx-auto mb-4 object-contain drop-shadow-sm"
            />
            <span className="text-2xl font-bold text-gray-900 tracking-tight">Alba Training Portal</span>
            <p className="text-sm text-gray-500 mt-2 max-w-sm mx-auto">
              {view === 'login' && 'Sign in to access the training dashboard'}
              {view === 'forgot' && 'Enter your email to receive a secure reset link'}
              {view === 'forgot-sent' && 'Check your inbox for next steps'}
            </p>
          </div>

          {/* Scrollable form area */}
          <div className="flex-1 overflow-y-auto">
            {/* ── Login Form ── */}
            {view === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-gray-700">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      autoComplete="email"
                      placeholder="john.doe@alba.com"
                      className="w-full pl-11 pr-4 py-3 text-sm border border-gray-200 rounded-xl bg-gray-50/50
                                 focus:outline-none focus:ring-2 focus:ring-[#2596be]/40 focus:border-[#2596be] focus:bg-white
                                 transition-all duration-200 placeholder:text-gray-400"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-gray-700">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      autoComplete="current-password"
                      placeholder="••••••••"
                      className="w-full pl-11 pr-4 py-3 text-sm border border-gray-200 rounded-xl bg-gray-50/50
                                focus:outline-none focus:ring-2 focus:ring-[#2596be]/40 focus:border-[#2596be] focus:bg-white
                                transition-all duration-200 placeholder:text-gray-400"
                    />
                  </div>
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setResetEmail(email);
                        setView('forgot');
                      }}
                      className="text-sm text-[#2596be] hover:text-[#1a7a9e] font-medium transition-colors"
                    >
                      Forgot password?
                    </button>
                  </div>
                </div>

                {/* Error Message — fixed height reserved */}
                <div className="min-h-[52px]">
                  {loginError && (
                    <div className="flex items-start gap-3 p-3 bg-red-50 border border-red-100 rounded-xl text-sm text-red-700">
                      <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                      <span>{loginError}</span>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loginLoading}
                  className="w-full py-3.5 bg-gradient-to-r from-[#2596be] to-[#1a7a9e] text-white text-sm font-semibold rounded-xl
                             hover:from-[#1f7a9c] hover:to-[#156585] disabled:opacity-60 disabled:cursor-not-allowed 
                             transition-all duration-200 shadow-lg shadow-[#2596be]/25 hover:shadow-[#2596be]/40
                             flex items-center justify-center gap-2 active:scale-[0.99]"
                >
                  {loginLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  {loginLoading ? 'Signing in…' : 'Sign in to continue'}
                </button>
              </form>
            )}

            {/* ── Forgot Password Form ── */}
            {view === 'forgot' && (
              <form onSubmit={handleReset} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-gray-700">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      required
                      autoComplete="email"
                      placeholder="john.doe@alba.com"
                      className="w-full pl-11 pr-4 py-3 text-sm border border-gray-200 rounded-xl bg-gray-50/50
                                 focus:outline-none focus:ring-2 focus:ring-[#2596be]/40 focus:border-[#2596be] focus:bg-white
                                 transition-all duration-200 placeholder:text-gray-400"
                    />
                  </div>
                </div>

                <div className="min-h-[52px]">
                  {resetError && (
                    <div className="flex items-start gap-3 p-3 bg-red-50 border border-red-100 rounded-xl text-sm text-red-700">
                      <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                      <span>{resetError}</span>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={resetLoading}
                  className="w-full py-3.5 bg-gradient-to-r from-[#2596be] to-[#1a7a9e] text-white text-sm font-semibold rounded-xl
                             hover:from-[#1f7a9c] hover:to-[#156585] disabled:opacity-60 disabled:cursor-not-allowed 
                             transition-all duration-200 shadow-lg shadow-[#2596be]/25 hover:shadow-[#2596be]/40
                             flex items-center justify-center gap-2 active:scale-[0.99]"
                >
                  {resetLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  {resetLoading ? 'Sending link…' : 'Send reset link'}
                </button>

                <button
                  type="button"
                  onClick={() => setView('login')}
                  className="w-full text-sm text-gray-500 hover:text-gray-700 font-medium text-center transition-colors py-2"
                >
                  ← Back to sign in
                </button>
              </form>
            )}

            {/* ── Reset Sent Confirmation ── */}
            {view === 'forgot-sent' && (
              <div className="space-y-6 text-center">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-green-100 to-emerald-100 mx-auto shadow-inner">
                  <CheckCircle className="w-8 h-8 text-green-600" />
                </div>
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold text-gray-900">Check your email</h3>
                  <p className="text-sm text-gray-600 leading-relaxed">
                    If an account exists for{' '}
                    <span className="font-semibold text-gray-900">{resetEmail}</span>, 
                    a password reset link has been sent.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setView('login')}
                  className="w-full py-3.5 bg-gradient-to-r from-[#2596be] to-[#1a7a9e] text-white text-sm font-semibold rounded-xl
                             hover:from-[#1f7a9c] hover:to-[#156585] transition-all duration-200 shadow-lg shadow-[#2596be]/25"
                >
                  Back to sign in
                </button>
              </div>
            )}
          </div>
          
          {/* Footer */}
          <div className="pt-4 border-t border-gray-100 text-center flex-shrink-0">
            <p className="text-xs text-gray-400">
              © {new Date().getFullYear()} Alba Training Portal. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}