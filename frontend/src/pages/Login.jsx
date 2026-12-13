import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Lock,
  User,
  Eye,
  EyeOff,
  AlertCircle,
  Smartphone,
  KeyRound,
  CheckCircle2,
  Clock,
  ShieldCheck
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { authService } from '../services/authService';
import {
  validateIndianMobile,
  validateDigitsOnly,
  validateEmailWithDomain
} from '../utils/validators';

export default function Login() {
  const [searchParams] = useSearchParams();
  const sessionExpired = searchParams.get('expired') === 'true';

  const [authTab, setAuthTab] = useState('PASSWORD'); // 'PASSWORD' | 'MOBILE_OTP'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Mobile OTP state
  const [mobileNumber, setMobileNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSentInfo, setOtpSentInfo] = useState(null);
  const [isSendingOtp, setIsSendingOtp] = useState(false);

  // Public auth config (Google + allowed domains)
  const [authConfig, setAuthConfig] = useState({
    googleEnabled: Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID),
    googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
    allowedEmailDomains: [],
    otpDemoMode: false,
  });

  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const googleBtnRef = useRef(null);
  const { login, loginWithMobileOtp, loginWithGoogle, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    async function loadAuthConfig() {
      if (!navigator.onLine) return;
      try {
        const cfg = await authService.getAuthConfig();
        if (cfg) {
          setAuthConfig((prev) => ({
            googleEnabled: cfg.googleEnabled || Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID),
            googleClientId: cfg.googleClientId || import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
            allowedEmailDomains: cfg.allowedEmailDomains || [],
            otpDemoMode: Boolean(cfg.otpDemoMode),
          }));
        }
      } catch (err) {
        console.warn('Could not load auth config:', err.message);
      }
    }
    loadAuthConfig();
  }, []);

  // Load Google Identity Services button when clientId is configured
  useEffect(() => {
    const clientId = authConfig.googleClientId;
    if (!clientId || !navigator.onLine) return;

    const initGoogle = () => {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response) => {
          setErrorMessage('');
          if (!response?.credential) {
            setErrorMessage('Google Sign-In did not return an ID token.');
            return;
          }
          const res = await loginWithGoogle(response.credential);
          if (res.success) {
            navigate('/dashboard');
          } else {
            setErrorMessage(res.error || 'Google Sign-In failed.');
          }
        },
      });
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: 340,
        text: 'signin_with',
      });
    };

    if (window.google?.accounts?.id) {
      initGoogle();
      return;
    }

    const existingScript = document.querySelector('script[data-gsi="true"]');
    if (existingScript) {
      existingScript.addEventListener('load', initGoogle);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.gsi = 'true';
    script.onload = initGoogle;
    document.body.appendChild(script);
  }, [authConfig.googleClientId, loginWithGoogle, navigate]);

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    const trimmedId = username.trim();
    if (!trimmedId || trimmedId.length < 3) {
      setErrorMessage('Please enter a valid username, email, or 10-digit mobile number.');
      return;
    }
    if (trimmedId.includes('@')) {
      const emailErr = validateEmailWithDomain(trimmedId, authConfig.allowedEmailDomains);
      if (emailErr) {
        setErrorMessage(emailErr);
        return;
      }
    }
    if (!password || password.length < 4) {
      setErrorMessage('Password must be at least 4 characters.');
      return;
    }

    setIsLoading(true);
    const res = await login(trimmedId, password);
    setIsLoading(false);

    if (res.success) {
      navigate('/dashboard');
    } else {
      setErrorMessage(res.error || 'Invalid credentials or server unavailable.');
    }
  };

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    const mobileErr = validateIndianMobile(mobileNumber, 'Mobile number', true);
    if (mobileErr) {
      setErrorMessage(mobileErr);
      return;
    }

    setIsSendingOtp(true);
    try {
      const data = await authService.requestMobileOtp(mobileNumber.trim());
      setOtpSentInfo(data);
      setInfoMessage(
        data?.demoOtp
          ? `OTP sent to ${data.maskedPhone}. Demo OTP: ${data.demoOtp}`
          : `A 6-digit OTP has been sent to ${data?.maskedPhone || 'your mobile number'}.`
      );
    } catch (err) {
      setErrorMessage(err.message || 'Unable to send OTP.');
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    const mobileErr = validateIndianMobile(mobileNumber, 'Mobile number', true);
    if (mobileErr) {
      setErrorMessage(mobileErr);
      return;
    }
    const otpErr = validateDigitsOnly(otpCode, 'OTP', { required: true, minLength: 6, maxLength: 6 });
    if (otpErr) {
      setErrorMessage(otpErr);
      return;
    }

    setIsLoading(true);
    const res = await loginWithMobileOtp(mobileNumber.trim(), otpCode.trim());
    setIsLoading(false);

    if (res.success) {
      navigate('/dashboard');
    } else {
      setErrorMessage(res.error || 'Invalid or expired OTP.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-900 via-slate-900 to-slate-950 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        {/* Header */}
        <div className="bg-blue-600 px-6 py-7 text-center text-white relative">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-white/10 backdrop-blur-md mb-2.5 border border-white/20 shadow-inner">
            <span className="text-3xl">🏫</span>
          </div>
          <h1 className="text-xl font-bold tracking-tight">Adarsh Gramin Vidyalaya</h1>
          <p className="text-xs text-blue-100 mt-1">
            Offline-First Automated Attendance Management System
          </p>
        </div>

        <div className="p-6 sm:p-7">
          {/* Session Expiry Banner */}
          {sessionExpired && (
            <div className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs">
              <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>Your session has expired for security. Please sign in again.</span>
            </div>
          )}

          {/* Error / Info Messages */}
          {errorMessage && (
            <div className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {infoMessage && (
            <div className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{infoMessage}</span>
            </div>
          )}

          {/* Sign-In Mode Switcher */}
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl mb-5 text-xs">
            <button
              type="button"
              onClick={() => {
                setAuthTab('PASSWORD');
                setErrorMessage('');
              }}
              className={`py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition ${
                authTab === 'PASSWORD'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Password Login</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('MOBILE_OTP');
                setErrorMessage('');
              }}
              className={`py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition ${
                authTab === 'MOBILE_OTP'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Mobile OTP</span>
            </button>
          </div>

          {/* Tab 1: Username / Email / Mobile + Password */}
          {authTab === 'PASSWORD' ? (
            <form onSubmit={handlePasswordLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Username, Email, or Mobile Number
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Username, school email, or 10-digit mobile"
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-9 pr-10 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                    aria-label="Toggle Password Visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-lg shadow-md hover:shadow-lg transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Signing In...</span>
                  </>
                ) : (
                  'Sign In to Portal'
                )}
              </button>
            </form>
          ) : (
            /* Tab 2: Mobile Number + OTP Sign-In */
            <form onSubmit={otpSentInfo ? handleVerifyOtp : handleRequestOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Registered Mobile Number
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={14}
                    value={mobileNumber}
                    onChange={(e) => {
                      setMobileNumber(e.target.value.replace(/[^0-9+\-\s]/g, ''));
                      setOtpSentInfo(null);
                      setOtpCode('');
                    }}
                    placeholder="10-digit mobile (e.g. 9826022334)"
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
              </div>

              {otpSentInfo && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    6-Digit Numeric OTP
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <KeyRound className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="Enter 6-digit OTP"
                      className="w-full pl-9 pr-3 py-2 text-sm tracking-widest font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    />
                  </div>
                </div>
              )}

              {!otpSentInfo ? (
                <button
                  type="submit"
                  disabled={isSendingOtp}
                  className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-lg shadow-md transition disabled:opacity-50"
                >
                  {isSendingOtp ? 'Sending OTP...' : 'Send Login OTP'}
                </button>
              ) : (
                <div className="space-y-2">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-lg shadow-md transition disabled:opacity-50"
                  >
                    {isLoading ? 'Verifying OTP...' : 'Verify OTP & Sign In'}
                  </button>
                  <button
                    type="button"
                    onClick={handleRequestOtp}
                    disabled={isSendingOtp}
                    className="w-full py-1.5 text-xs text-blue-600 font-semibold hover:underline"
                  >
                    Resend OTP
                  </button>
                </div>
              )}
            </form>
          )}

          {/* Google Sign-In Section */}
          <div className="mt-5 pt-5 border-t border-slate-100">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider text-center mb-3">
              Or Continue With Google
            </div>

            {authConfig.googleClientId ? (
              <div className="flex justify-center">
                <div ref={googleBtnRef}></div>
              </div>
            ) : (
              <button
                type="button"
                disabled
                className="w-full py-2 px-3 rounded-lg border border-slate-200 bg-slate-50 text-slate-500 text-xs font-medium flex items-center justify-center gap-2 cursor-not-allowed"
                title="Set GOOGLE_CLIENT_ID and VITE_GOOGLE_CLIENT_ID to activate Google OAuth"
              >
                <ShieldCheck className="w-4 h-4 text-slate-400" />
                <span>Google Sign-In (Set GOOGLE_CLIENT_ID in .env to enable)</span>
              </button>
            )}
          </div>

          {/* Allowed Mail Domains & Security Notice */}
          <div className="mt-5 pt-3 border-t border-slate-100 text-center space-y-1">
            <p className="text-[11px] text-slate-500">
              Sign in with your school-issued Administrator or Teacher account.
            </p>
            {authConfig.allowedEmailDomains?.length > 0 && (
              <p className="text-[10px] text-slate-400">
                Permitted mail domains: {authConfig.allowedEmailDomains.join(', ')}
              </p>
            )}
          </div>
        </div>

        <div className="bg-slate-50 px-6 py-3 border-t border-slate-100 text-center text-[11px] text-slate-500">
          Offline PWA & JWT Session Protection enabled
        </div>
      </div>
    </div>
  );
}
