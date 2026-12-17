import React, { useEffect, useState } from 'react';
import { User, KeyRound, Eye, EyeOff, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { authService } from '../../services/authService';
import { useToast } from '../../hooks/useToast';
import PasswordStrengthMeter from './PasswordStrengthMeter';
import {
  validatePersonName,
  validateIndianMobile,
  sanitize10DigitPhoneInput,
  validatePasswordPolicy,
  formatIndianPhone
} from '../../utils/validators';

export default function UserProfileModal({ open, onClose }) {
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [name, setName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [gender, setGender] = useState('');
  const [qualification, setQualification] = useState('');
  const [address, setAddress] = useState('');

  // Change Password Tab
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);

  const [tab, setTab] = useState('PROFILE'); // 'PROFILE' | 'PASSWORD'
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    (async () => {
      try {
        const me = await authService.getProfile();
        setProfile(me);
        setName(me.name || '');
        setPhoneNumber(String(me.phoneNumber || '').replace(/\D/g, '').slice(-10));
        setGender(me.gender || '');
        setQualification(me.qualification || '');
        setAddress(me.address || '');
      } catch {
        const local = authService.getCurrentUser();
        setProfile(local);
        setName(local?.name || '');
      }
    })();
  }, [open]);

  if (!open) return null;

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const nameErr = validatePersonName(name, 'Full name', true);
    if (nameErr) return setErrorMsg(nameErr);
    if (phoneNumber) {
      const phoneErr = validateIndianMobile(phoneNumber, 'Mobile number', true);
      if (phoneErr) return setErrorMsg(phoneErr);
    }

    setIsSaving(true);
    try {
      const updated = await authService.updateMyProfile({
        name: name.trim(),
        phoneNumber,
        gender,
        qualification,
        address,
      });
      setProfile(updated);
      toast.success('Personal profile updated.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update profile');
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const pwdErr = validatePasswordPolicy(newPassword, 'New password');
    if (pwdErr) return setErrorMsg(pwdErr);
    if (newPassword !== confirmPassword) {
      return setErrorMsg('New password and confirmation do not match.');
    }

    setIsSaving(true);
    try {
      await authService.changePassword(currentPassword, newPassword);
      toast.success('Password changed successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to change password');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 no-print">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200 dark:border-slate-700">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {profile?.name || 'My Profile'}
              </h3>
              <p className="text-[11px] text-slate-500 font-mono">
                {profile?.teacherCode || profile?.username} • {profile?.role === 'ROLE_ADMIN' ? 'Principal / Admin' : 'Teacher'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3 flex gap-2 border-b border-slate-100 dark:border-slate-800 text-xs">
          <button
            type="button"
            onClick={() => { setTab('PROFILE'); setErrorMsg(''); }}
            className={`px-3 py-2 font-bold border-b-2 transition ${
              tab === 'PROFILE' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500'
            }`}
          >
            Personal Profile
          </button>
          <button
            type="button"
            onClick={() => { setTab('PASSWORD'); setErrorMsg(''); }}
            className={`px-3 py-2 font-bold border-b-2 transition ${
              tab === 'PASSWORD' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500'
            }`}
          >
            Change Password
          </button>
        </div>

        <div className="p-5 text-xs space-y-4">
          {errorMsg && (
            <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {tab === 'PROFILE' ? (
            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div className="grid grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-800 p-3 rounded-xl text-[11px]">
                <div><span className="text-slate-500">Staff ID:</span> <strong className="font-mono">{profile?.teacherCode || '-'}</strong></div>
                <div><span className="text-slate-500">Username:</span> <strong className="font-mono">{profile?.username}</strong></div>
                <div><span className="text-slate-500">Email:</span> <strong>{profile?.email}</strong></div>
                <div><span className="text-slate-500">Mobile:</span> <strong>{formatIndianPhone(profile?.phoneNumber)}</strong></div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Indian Mobile Number</label>
                  <div className="flex">
                    <span className="inline-flex items-center px-2.5 rounded-l-lg border border-r-0 border-slate-300 bg-slate-100 text-slate-700 font-bold">
                      +91
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(sanitize10DigitPhoneInput(e.target.value))}
                      placeholder="10 digits (6-9)"
                      className="w-full px-3 py-2 rounded-r-lg border border-slate-300 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Gender</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  >
                    <option value="">-- Select --</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Qualification</label>
                  <input
                    type="text"
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    placeholder="e.g. M.Sc., B.Ed."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Address</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Village / Town"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-300 font-semibold">
                  Close
                </button>
                <button type="submit" disabled={isSaving} className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold">
                  {isSaving ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleChangePassword} className="space-y-3">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowPasswords((p) => !p)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline"
                >
                  {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showPasswords ? 'Hide Passwords' : 'Show Passwords'}</span>
                </button>
              </div>
              <div>
                <label className="block font-semibold mb-1">Current Password</label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">New Password</label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="e.g. School@123"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  required
                />
                <PasswordStrengthMeter password={newPassword} />
              </div>
              <div>
                <label className="block font-semibold mb-1">Confirm New Password</label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-300 font-semibold">
                  Cancel
                </button>
                <button type="submit" disabled={isSaving} className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{isSaving ? 'Updating...' : 'Update Password'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
