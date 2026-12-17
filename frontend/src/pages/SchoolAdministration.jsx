import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  UserPlus,
  Download,
  Upload,
  KeyRound,
  Trash2,
  Eye,
  EyeOff,
  History,
  AlertCircle
} from 'lucide-react';
import { adminService } from '../services/adminService';
import { authService } from '../services/authService';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import PasswordStrengthMeter from '../components/common/PasswordStrengthMeter';
import ConfirmDialog from '../components/common/ConfirmDialog';
import Pagination from '../components/common/Pagination';
import {
  validatePersonName,
  validateEmailWithDomain,
  validateIndianMobile,
  validatePasswordPolicy,
  sanitize10DigitPhoneInput,
  formatIndianPhone
} from '../utils/validators';

export default function SchoolAdministration() {
  const { isAdmin, user } = useAuth();
  const toast = useToast();

  const [admins, setAdmins] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditPage, setAuditPage] = useState(1);
  const [errorMsg, setErrorMsg] = useState('');

  // Create Admin Form
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState(null);
  const [newResetPwd, setNewResetPwd] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [backupSummary, setBackupSummary] = useState(null);

  const loadData = async () => {
    setErrorMsg('');
    try {
      const [allUsers, logs] = await Promise.all([
        authService.getAllUsers(),
        adminService.getAuditLogs(),
      ]);
      setAdmins((allUsers || []).filter((u) => u.role === 'ROLE_ADMIN'));
      setAuditLogs(logs || []);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load administration data');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (!isAdmin) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800">
        Access Restricted: Principal-only Administration &amp; Database Tools.
      </div>
    );
  }

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const nErr = validatePersonName(name, 'Admin full name', true);
    if (nErr) return setErrorMsg(nErr);
    const eErr = validateEmailWithDomain(email);
    if (eErr) return setErrorMsg(eErr);
    const pErr = validateIndianMobile(phoneNumber, 'Mobile number', true);
    if (pErr) return setErrorMsg(pErr);
    const pwdErr = validatePasswordPolicy(password, 'Password');
    if (pwdErr) return setErrorMsg(pwdErr);

    try {
      await adminService.createAccount({
        name: name.trim(),
        username: username.trim(),
        email: email.trim().toLowerCase(),
        phoneNumber,
        password,
        role: 'ROLE_ADMIN',
      });
      toast.success('Additional Admin account created.');
      setName('');
      setUsername('');
      setEmail('');
      setPhoneNumber('');
      setPassword('');
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create admin account');
    }
  };

  const handleExportBackup = async () => {
    try {
      const snapshot = await adminService.exportBackup();
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rural_school_backup_${new Date().toLocaleDateString('en-CA')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('MySQL database snapshot downloaded.');
    } catch (err) {
      toast.error(err.message || 'Backup failed');
    }
  };

  const handleRestoreUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const summary = await adminService.validateRestoreSnapshot(parsed);
        setBackupSummary(summary);
        toast.success('Backup file verified cleanly against MySQL schema.');
      } catch (err) {
        toast.error(err.message || 'Invalid backup JSON file');
      }
    };
    reader.readAsText(file);
  };

  const pagedLogs = auditLogs.slice((auditPage - 1) * 10, auditPage * 10);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          Principal Administration, Audit Logs &amp; Backup
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Create &amp; manage Administrator accounts, export/verify MySQL database backups, and inspect full school audit logs.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Create Additional Admin */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 p-5 shadow-sm space-y-4 text-xs">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
            <UserPlus className="w-4 h-4 text-blue-600" />
            <span>Create Additional Admin Account</span>
          </div>

          <form onSubmit={handleCreateAdmin} className="space-y-3">
            <div>
              <label className="block font-semibold mb-1">Full Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Vice Principal Verma"
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
                required
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Admin Username *</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. admin2"
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
                required
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Email Address *</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. admin2@ruraledu.in"
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
                required
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Indian Mobile Number (10 Digits) *</label>
              <div className="flex">
                <span className="inline-flex items-center px-2.5 rounded-l-lg border border-r-0 border-slate-300 bg-slate-100 font-bold">
                  +91
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(sanitize10DigitPhoneInput(e.target.value))}
                  placeholder="9876543210"
                  className="w-full px-3 py-2 rounded-r-lg border border-slate-300 font-mono"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Strong Password *</label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="e.g. Admin@2026"
                  className="w-full pl-3 pr-9 py-2 rounded-lg border border-slate-300"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((p) => !p)}
                  className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <PasswordStrengthMeter password={password} />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold"
            >
              Create Admin Account
            </button>
          </form>
        </div>

        {/* Admin Accounts Table + Backup Card */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900">Administrator Accounts ({admins.length})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">ID</th>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Email &amp; Mobile</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {admins.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-semibold">{a.teacherCode || a.username}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">{a.name}</td>
                      <td className="px-4 py-3">
                        <div>{a.email}</div>
                        <div className="text-[11px] font-mono text-slate-500">{formatIndianPhone(a.phoneNumber)}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${a.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}>
                          {a.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => { setResetTarget(a); setNewResetPwd(''); }}
                            className="px-2 py-1 rounded bg-blue-50 text-blue-700 font-semibold text-[11px] inline-flex items-center gap-1"
                          >
                            <KeyRound className="w-3 h-3" /> Reset Pwd
                          </button>
                          {Number(a.id) !== Number(user?.id) && (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  await authService.toggleUserActive(a.id);
                                  await loadData();
                                }}
                                className="px-2 py-1 rounded bg-slate-100 text-slate-700 font-semibold text-[11px]"
                              >
                                {a.active ? 'Deactivate' : 'Activate'}
                              </button>
                              {!a.active && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDelete(a)}
                                  className="p-1 text-red-600 hover:bg-red-50 rounded"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Database Backup & Restore */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4 text-xs">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Database Backup &amp; Snapshot Restore</h3>
              <p className="text-slate-500 mt-0.5">
                Export complete school configuration, classes, users, and holiday snapshot JSON, or verify a backup archive.
              </p>
              {backupSummary && (
                <p className="text-emerald-700 font-semibold mt-1">
                  Verified Snapshot ({backupSummary.exportedAt}) • Students: {backupSummary.studentCount}, Sessions: {backupSummary.sessionCount}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportBackup}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>Download Backup JSON</span>
              </button>
              <label className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer inline-flex items-center gap-1.5">
                <Upload className="w-4 h-4" />
                <span>Verify Restore File</span>
                <input type="file" accept=".json,application/json" className="hidden" onChange={handleRestoreUpload} />
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Global Attendance Audit Logs */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
          <History className="w-4 h-4 text-slate-700" />
          <h3 className="text-sm font-bold text-slate-900">School-Wide Attendance Audit Logs ({auditLogs.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Change</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Changed By</th>
                <th className="px-4 py-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagedLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-bold">
                    {log.studentName} <span className="font-mono text-[10px] text-slate-400">({log.admissionNumber})</span>
                  </td>
                  <td className="px-4 py-3 font-mono">
                    <span className="text-red-600">{log.previousStatus}</span> → <span className="text-emerald-600 font-bold">{log.newStatus}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{log.changeReason}</td>
                  <td className="px-4 py-3">{log.changedByName}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                    {new Date(log.changeTimestamp).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination totalItems={auditLogs.length} currentPage={auditPage} pageSize={10} onPageChange={setAuditPage} />
      </div>

      {/* Reset Password Confirm */}
      <ConfirmDialog
        open={Boolean(resetTarget)}
        variant="primary"
        title={`Reset Password for ${resetTarget?.name || ''}`}
        message="Enter a strong new password (min 8 chars, 1 uppercase, 1 special character, no spaces)."
        withInput
        inputLabel="New Strong Password"
        inputPlaceholder="e.g. Admin@2026"
        confirmLabel="Reset Password"
        onCancel={() => setResetTarget(null)}
        onConfirm={async (pwd) => {
          const pErr = validatePasswordPolicy(pwd, 'New password');
          if (pErr) return toast.error(pErr);
          try {
            await adminService.resetPassword(resetTarget.id, pwd, true);
            toast.success('Password reset cleanly.');
            setResetTarget(null);
          } catch (err) {
            toast.error(err.message || 'Reset failed');
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        variant="danger"
        title="Delete Admin Account?"
        message={`Permanently delete inactive account "${confirmDelete?.name}"?`}
        confirmLabel="Delete Account"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => {
          try {
            await adminService.deleteUser(confirmDelete.id);
            toast.success('Account deleted.');
            setConfirmDelete(null);
            await loadData();
          } catch (err) {
            toast.error(err.message || 'Cannot delete user');
          }
        }}
      />
    </div>
  );
}
