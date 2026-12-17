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
  ShieldCheck,
  QrCode,
  Database,
  FileSpreadsheet,
  Mail,
  WifiOff,
  Sun,
  Moon,
  Languages
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { useTheme } from '../hooks/useTheme';
import { useLanguage } from '../hooks/useLanguage';
import { authService } from '../services/authService';
import { getCachedOfflineUsersSummary } from '../offline/offlineAuth';
import {
  validateIndianMobile,
  validateDigitsOnly,
  validateEmailWithDomain,
  sanitize10DigitPhoneInput
} from '../utils/validators';

export default function Login() {
  const [searchParams] = useSearchParams();
  const sessionExpired = searchParams.get('expired') === 'true';
  const { isDark, toggleTheme } = useTheme();
  const { language, toggleLanguage, t } = useLanguage();

  const [authTab, setAuthTab] = useState('PASSWORD'); // 'PASSWORD' | 'EMAIL_OTP' | 'MOBILE_OTP'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Mobile OTP state
  const [mobileNumber, setMobileNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSentInfo, setOtpSentInfo] = useState(null);
  const [isSendingOtp, setIsSendingOtp] = useState(false);

  // Email OTP state
  const [otpEmail, setOtpEmail] = useState('');
  const [emailOtpCode, setEmailOtpCode] = useState('');
  const [emailOtpSentInfo, setEmailOtpSentInfo] = useState(null);
  const [isSendingEmailOtp, setIsSendingEmailOtp] = useState(false);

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
  const [offlineUsers, setOfflineUsers] = useState([]);

  const googleBtnRef = useRef(null);
  const { login, loginWithMobileOtp, loginWithEmailOtp, loginWithGoogle, isAuthenticated } = useAuth();
  const { isOnline } = useNetworkStatus();
  const navigate = useNavigate();

  useEffect(() => {
    getCachedOfflineUsersSummary()
      .then((list) => setOfflineUsers(list || []))
      .catch(() => {});
  }, [isOnline]);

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
      const containerWidth = googleBtnRef.current.parentElement?.clientWidth || 360;
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: Math.min(400, Math.max(260, containerWidth)),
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
      if (data?.demoOtp) {
        setInfoMessage(
          `Demo OTP for ${data.maskedPhone}: ${data.demoOtp} (${data.notice || 'Configure Twilio credentials in .env for real SMS delivery'})`
        );
      } else {
        setInfoMessage(
          `A 6-digit OTP has been sent via Twilio SMS to ${data?.maskedPhone || 'your mobile number'}.`
        );
      }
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

  const handleRequestEmailOtp = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    const emailErr = validateEmailWithDomain(otpEmail, authConfig.allowedEmailDomains);
    if (emailErr) {
      setErrorMessage(emailErr);
      return;
    }

    setIsSendingEmailOtp(true);
    try {
      const data = await authService.requestEmailOtp(otpEmail.trim().toLowerCase());
      setEmailOtpSentInfo(data);
      if (data?.demoOtp) {
        setInfoMessage(
          `Demo OTP for ${data.maskedEmail}: ${data.demoOtp} (${data.notice || 'Configure SMTP in .env for real email delivery'})`
        );
      } else {
        setInfoMessage(
          `A 6-digit OTP has been sent to ${data?.maskedEmail || otpEmail.trim()} via Nodemailer.`
        );
      }
    } catch (err) {
      setErrorMessage(err.message || 'Unable to send email OTP.');
    } finally {
      setIsSendingEmailOtp(false);
    }
  };

  const handleVerifyEmailOtp = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    const emailErr = validateEmailWithDomain(otpEmail, authConfig.allowedEmailDomains);
    if (emailErr) {
      setErrorMessage(emailErr);
      return;
    }
    const otpErr = validateDigitsOnly(emailOtpCode, 'Email OTP', { required: true, minLength: 6, maxLength: 6 });
    if (otpErr) {
      setErrorMessage(otpErr);
      return;
    }

    setIsLoading(true);
    const res = await loginWithEmailOtp(otpEmail.trim().toLowerCase(), emailOtpCode.trim());
    setIsLoading(false);

    if (res.success) {
      navigate('/dashboard');
    } else {
      setErrorMessage(res.error || 'Invalid or expired email OTP.');
    }
  };

  return (
    <div className="min-h-screen w-full bg-white grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand & System Overview Panel (Full-Height Desktop) */}
      <div className="hidden lg:flex lg:col-span-5 xl:col-span-6 flex-col justify-between bg-gradient-to-br from-blue-800 via-blue-900 to-slate-900 text-white p-10 xl:p-14">
        <div>
          <div className="inline-flex items-center gap-3 mb-8">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-white/15 border border-white/20 shadow-inner">
              <span className="text-2xl" aria-hidden="true">🏫</span>
            </div>
            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-blue-200">
                School Attendance Portal
              </span>
              <h1 className="text-xl font-bold tracking-tight text-white">
                Adarsh Gramin Vidyalaya
              </h1>
            </div>
          </div>

          <h2 className="text-3xl xl:text-4xl font-bold leading-tight text-white max-w-xl">
            Offline-First Automated Attendance Management System
          </h2>
          <p className="mt-4 text-sm xl:text-base text-blue-100 max-w-lg leading-relaxed">
            Designed for rural schools so teachers can mark attendance reliably with or without internet connectivity and synchronize automatically once reconnected.
          </p>

          <div className="mt-10 space-y-5 max-w-lg">
            <div className="flex items-start gap-3.5">
              <div className="p-2.5 rounded-lg bg-white/10 border border-white/15 shrink-0">
                <Database className="w-5 h-5 text-blue-200" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">Offline Storage &amp; Auto-Sync</h3>
                <p className="text-xs text-blue-100/90 mt-0.5 leading-relaxed">
                  Records save immediately to IndexedDB on your device and sync idempotently to MySQL when connectivity returns.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="p-2.5 rounded-lg bg-white/10 border border-white/15 shrink-0">
                <QrCode className="w-5 h-5 text-blue-200" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">QR Badge &amp; Manual Attendance</h3>
                <p className="text-xs text-blue-100/90 mt-0.5 leading-relaxed">
                  Scan student QR badges via camera offline or mark class lists manually with draft saving and teacher verification.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="p-2.5 rounded-lg bg-white/10 border border-white/15 shrink-0">
                <FileSpreadsheet className="w-5 h-5 text-blue-200" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">Audit History &amp; Reports</h3>
                <p className="text-xs text-blue-100/90 mt-0.5 leading-relaxed">
                  Track attendance corrections with full audit logs and export daily or monthly reports to PDF and Excel.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-8 border-t border-white/15 flex items-center justify-between text-xs text-blue-200">
          <span>Role-Based Access: Administrator &amp; Teacher</span>
          <span>PWA + JWT Protected</span>
        </div>
      </div>

      {/* Right Full-Screen Login Workspace */}
      <div className="lg:col-span-7 xl:col-span-6 flex flex-col justify-between min-h-screen bg-white dark:bg-slate-900 transition-colors">
        {/* Compact School Header on Mobile/Tablet */}
        <div className="lg:hidden bg-blue-700 px-6 py-6 text-center text-white">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-white/15 border border-white/20 mb-2">
            <span className="text-2xl" aria-hidden="true">🏫</span>
          </div>
          <h1 className="text-lg font-bold tracking-tight">Adarsh Gramin Vidyalaya</h1>
          <p className="text-xs text-blue-100 mt-0.5">
            Offline-First Automated Attendance Management System
          </p>
        </div>

        <div className="flex justify-end items-center gap-2 px-6 pt-4">
          <button
            type="button"
            onClick={toggleLanguage}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
          >
            <Languages className="w-3.5 h-3.5 text-blue-600" />
            <span>{language === 'en' ? 'EN / हिन्दी' : 'हिन्दी / EN'}</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
            aria-label="Toggle Theme"
          >
            {isDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{isDark ? t('lightMode') : t('darkMode')}</span>
          </button>
        </div>

        <div className="flex-1 flex items-center justify-center px-6 py-8 sm:px-10 lg:px-14">
          <div className="w-full max-w-md">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                {t('loginWelcome')}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                {t('loginSubtitle')}
              </p>
            </div>

            {/* Offline Mode Notice & Cached Accounts Info */}
            {!isOnline && (
              <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs space-y-1">
                <div className="flex items-center gap-2 font-bold">
                  <WifiOff className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Offline Mode Active</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  You can sign in with <strong>Password</strong> for any account that previously signed in online on this device.
                </p>
                {offlineUsers.filter((u) => u.canOfflineLogin).length > 0 && (
                  <p className="text-[11px] text-amber-800 font-medium">
                    Offline ready on this device:{' '}
                    {offlineUsers
                      .filter((u) => u.canOfflineLogin)
                      .map((u) => `${u.username} (${u.classesCount} classes, ${u.studentsCount} students)`)
                      .join(' • ')}
                  </p>
                )}
              </div>
            )}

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
            <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl mb-5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setAuthTab('PASSWORD');
                  setErrorMessage('');
                  setInfoMessage('');
                }}
                className={`py-2.5 px-2 rounded-lg font-semibold flex items-center justify-center gap-1 transition ${
                  authTab === 'PASSWORD'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <User className="w-3.5 h-3.5 shrink-0" />
                <span>Password</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('EMAIL_OTP');
                  setErrorMessage('');
                  setInfoMessage('');
                }}
                className={`py-2.5 px-2 rounded-lg font-semibold flex items-center justify-center gap-1 transition ${
                  authTab === 'EMAIL_OTP'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span>Email OTP</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('MOBILE_OTP');
                  setErrorMessage('');
                  setInfoMessage('');
                }}
                className={`py-2.5 px-2 rounded-lg font-semibold flex items-center justify-center gap-1 transition ${
                  authTab === 'MOBILE_OTP'
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                <span>Mobile OTP</span>
              </button>
            </div>

            {/* Tab 1: Username / Email / Mobile + Password */}
            {authTab === 'PASSWORD' && (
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
                      className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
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
                      className="w-full pl-9 pr-10 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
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
                  className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-lg shadow-sm hover:shadow transition disabled:opacity-50 flex items-center justify-center gap-2"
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
            )}

            {/* Tab 2: Email + Nodemailer OTP Sign-In */}
            {authTab === 'EMAIL_OTP' && (
              <form onSubmit={emailOtpSentInfo ? handleVerifyEmailOtp : handleRequestEmailOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Registered School / Permitted Email
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      type="email"
                      value={otpEmail}
                      onChange={(e) => {
                        setOtpEmail(e.target.value);
                        setEmailOtpSentInfo(null);
                        setEmailOtpCode('');
                      }}
                      placeholder="e.g. sunita@ruraledu.in"
                      className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    />
                  </div>
                </div>

                {emailOtpSentInfo && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      6-Digit Email OTP
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <KeyRound className="w-4 h-4" />
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={emailOtpCode}
                        onChange={(e) => setEmailOtpCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="Enter 6-digit OTP"
                        className="w-full pl-9 pr-3 py-2.5 text-sm tracking-widest font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        required
                      />
                    </div>
                  </div>
                )}

                {!emailOtpSentInfo ? (
                  <button
                    type="submit"
                    disabled={isSendingEmailOtp}
                    className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-lg shadow-sm transition disabled:opacity-50"
                  >
                    {isSendingEmailOtp ? 'Sending Email OTP...' : 'Send Email OTP'}
                  </button>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-lg shadow-sm transition disabled:opacity-50"
                    >
                      {isLoading ? 'Verifying OTP...' : 'Verify Email OTP & Sign In'}
                    </button>
                    <button
                      type="button"
                      onClick={handleRequestEmailOtp}
                      disabled={isSendingEmailOtp}
                      className="w-full py-1.5 text-xs text-blue-600 font-semibold hover:underline"
                    >
                      Resend Email OTP
                    </button>
                  </div>
                )}
              </form>
            )}

            {/* Tab 3: Mobile Number + OTP Sign-In */}
            {authTab === 'MOBILE_OTP' && (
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
                      maxLength={10}
                      value={mobileNumber}
                      onChange={(e) => {
                        setMobileNumber(sanitize10DigitPhoneInput(e.target.value));
                        setOtpSentInfo(null);
                        setOtpCode('');
                      }}
                      placeholder="10-digit mobile starting 7/8/9"
                      className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                        className="w-full pl-9 pr-3 py-2.5 text-sm tracking-widest font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        required
                      />
                    </div>
                  </div>
                )}

                {!otpSentInfo ? (
                  <button
                    type="submit"
                    disabled={isSendingOtp}
                    className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-lg shadow-sm transition disabled:opacity-50"
                  >
                    {isSendingOtp ? 'Sending OTP...' : 'Send Login OTP'}
                  </button>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-lg shadow-sm transition disabled:opacity-50"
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
            <div className="mt-6 pt-5 border-t border-slate-100">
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
                  className="w-full py-2.5 px-3 rounded-lg border border-slate-200 bg-slate-50 text-slate-500 text-xs font-medium flex items-center justify-center gap-2 cursor-not-allowed"
                  title="Set GOOGLE_CLIENT_ID and VITE_GOOGLE_CLIENT_ID to activate Google OAuth"
                >
                  <ShieldCheck className="w-4 h-4 text-slate-400" />
                  <span>Google Sign-In (Set GOOGLE_CLIENT_ID in .env to enable)</span>
                </button>
              )}
            </div>

            {/* Allowed Mail Domains & Security Notice */}
            <div className="mt-6 pt-4 border-t border-slate-100 text-center space-y-1">
              <p className="text-xs text-slate-500">
                Sign in with your school-issued Administrator or Teacher account. Contact your Principal to register a new Teacher account.
              </p>
              {authConfig.allowedEmailDomains?.length > 0 && (
                <p className="text-[11px] text-slate-400">
                  Permitted mail domains: {authConfig.allowedEmailDomains.join(', ')}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="bg-slate-50 px-6 py-3.5 border-t border-slate-100 text-center text-xs text-slate-500">
          Offline PWA &amp; JWT Session Protection enabled
        </div>
      </div>
    </div>
  );
}
