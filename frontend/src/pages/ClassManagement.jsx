import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Plus,
  Search,
  UserCheck,
  Edit2,
  Check,
  X,
  Users,
  AlertCircle,
  Eye,
  EyeOff,
  Trash2,
  KeyRound,
  RefreshCw,
  User
} from 'lucide-react';
import { classService } from '../services/classService';
import { authService } from '../services/authService';
import { adminService } from '../services/adminService';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { useToast } from '../hooks/useToast';
import Pagination from '../components/common/Pagination';
import ConfirmDialog from '../components/common/ConfirmDialog';
import PasswordStrengthMeter from '../components/common/PasswordStrengthMeter';
import {
  SCHOOL_CLASS_NAMES,
  SCHOOL_SECTIONS,
  RECOGNIZED_DEGREES,
  validateClassFields,
  validatePersonName,
  validateQualification,
  validateEmailWithDomain,
  validateIndianMobile,
  validatePasswordPolicy,
  formatIndianPhone,
  sanitize10DigitPhoneInput,
  USERNAME_REGEX
} from '../utils/validators';

export default function ClassManagement() {
  const { isAdmin } = useAuth();
  const { t } = useLanguage();
  const toast = useToast();
  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [allTeacherUsers, setAllTeacherUsers] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [confirmState, setConfirmState] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [isAssignClassToTeacherOpen, setIsAssignClassToTeacherOpen] = useState(false);
  const [isTeacherModalOpen, setIsTeacherModalOpen] = useState(false);
  const [selectedClass, setSelectedClass] = useState(null);
  const [selectedTeacherObj, setSelectedTeacherObj] = useState(null);
  const [selectedClassForTeacherId, setSelectedClassForTeacherId] = useState('');
  const [modalError, setModalError] = useState('');
  const [allowedDomains, setAllowedDomains] = useState(['ruraledu.in', 'gmail.com', 'edu.in', 'gov.in']);

  // Form Fields
  const [className, setClassName] = useState('Class 1');
  const [section, setSection] = useState('A');
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [selectedTeacherId, setSelectedTeacherId] = useState('');

  // Teacher Form Fields
  const [teacherSearch, setTeacherSearch] = useState('');
  const [editingTeacher, setEditingTeacher] = useState(null);
  const [viewTeacherModal, setViewTeacherModal] = useState(null);
  const [resetPwdTeacher, setResetPwdTeacher] = useState(null);
  const [newResetPassword, setNewResetPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [teacherCode, setTeacherCode] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [teacherUsername, setTeacherUsername] = useState('');
  const [teacherEmail, setTeacherEmail] = useState('');
  const [teacherPhone, setTeacherPhone] = useState('');
  const [teacherGender, setTeacherGender] = useState('Female');
  const [teacherQualification, setTeacherQualification] = useState('');
  const [teacherAddress, setTeacherAddress] = useState('');
  const [teacherJoiningDate, setTeacherJoiningDate] = useState(new Date().toISOString().split('T')[0]);
  const [teacherPassword, setTeacherPassword] = useState('');
  const [showTeacherPassword, setShowTeacherPassword] = useState(false);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const data = await classService.getAllClasses();
      setClasses(data || []);
      if (isAdmin && navigator.onLine) {
        const [teacherList, allUsers, authCfg] = await Promise.all([
          authService.getTeachers(),
          authService.getAllUsers().catch(() => []),
          authService.getAuthConfig().catch(() => null),
        ]);
        setTeachers(teacherList || []);
        setAllTeacherUsers((allUsers || []).filter((u) => u.role === 'ROLE_TEACHER'));
        if (authCfg?.allowedEmailDomains?.length) {
          setAllowedDomains(authCfg.allowedEmailDomains);
        }
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load classes');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setSelectedClass(null);
    setClassName('Class 1');
    setSection('A');
    setAcademicYear('2026-2027');
    setIsModalOpen(true);
    setErrorMessage('');
    setModalError('');
  };

  const openEditModal = (c) => {
    setSelectedClass(c);
    setClassName(c.className);
    setSection(c.section);
    setAcademicYear(c.academicYear);
    setIsModalOpen(true);
    setErrorMessage('');
    setModalError('');
  };

  const openAssignModal = async (c) => {
    setSelectedClass(c);
    setIsAssignModalOpen(true);
    setErrorMessage('');
    setModalError('');
    try {
      const latestTeachers = await authService.getTeachers();
      setTeachers(latestTeachers || []);
      setSelectedTeacherId(latestTeachers?.[0]?.id || '');
    } catch {
      setSelectedTeacherId(teachers[0]?.id || '');
    }
  };

  const openAssignClassToTeacherModal = (teacher) => {
    setSelectedTeacherObj(teacher);
    setSelectedClassForTeacherId(classes[0]?.id || '');
    setModalError('');
    setIsAssignClassToTeacherOpen(true);
  };

  const generateStrongInitialPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let suffix = '';
    for (let i = 0; i < 4; i += 1) {
      suffix += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return `School@${suffix}9`;
  };

  const openTeacherModal = async () => {
    setEditingTeacher(null);
    setTeacherCode('TCH-...');
    setTeacherName('');
    setTeacherUsername('');
    setTeacherEmail('');
    setTeacherPhone('');
    setTeacherGender('Female');
    setTeacherQualification('');
    setTeacherAddress('');
    setTeacherJoiningDate(new Date().toISOString().split('T')[0]);
    setTeacherPassword(generateStrongInitialPassword());
    setShowTeacherPassword(true);
    setModalError('');
    setIsTeacherModalOpen(true);
    try {
      const nextCode = await authService.getNextTeacherId('ROLE_TEACHER');
      setTeacherCode(nextCode || '');
    } catch {
      setTeacherCode('');
    }
  };

  const openEditTeacherModal = (teacher) => {
    setEditingTeacher(teacher);
    setTeacherCode(teacher.teacherCode || '');
    setTeacherName(teacher.name || '');
    setTeacherUsername(teacher.username || '');
    setTeacherEmail(teacher.email || '');
    setTeacherPhone(sanitize10DigitPhoneInput(teacher.phoneNumber || ''));
    setTeacherGender(teacher.gender || 'Female');
    setTeacherQualification(teacher.qualification || '');
    setTeacherAddress(teacher.address || '');
    setTeacherJoiningDate(teacher.joiningDate || '');
    setTeacherPassword('');
    setShowTeacherPassword(false);
    setModalError('');
    setIsTeacherModalOpen(true);
  };

  const handleSaveClass = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setModalError('');

    const classErr = validateClassFields({ className, section, academicYear });
    if (classErr) return setModalError(classErr);

    try {
      if (selectedClass) {
        await classService.updateClass(selectedClass.id, {
          schoolId: selectedClass.schoolId,
          className: className.trim(),
          section: section.trim(),
          academicYear: academicYear.trim(),
        });
        setSuccessMessage('Class updated successfully.');
      } else {
        await classService.createClass({
          schoolId: 1, // Default primary school ID
          className: className.trim(),
          section: section.trim(),
          academicYear: academicYear.trim(),
        });
        setSuccessMessage('Class created successfully.');
        toast.success('Class created successfully.');
      }
      setIsModalOpen(false);
      await loadData();
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setModalError(err.message || 'Failed to save class');
      toast.error(err.message || 'Failed to save class');
    }
  };

  const handleCreateTeacher = async (e) => {
    e.preventDefault();
    setModalError('');

    const nameErr = validatePersonName(teacherName, 'Teacher full name', true);
    if (nameErr) return setModalError(nameErr);

    const trimmedUser = teacherUsername.trim();
    if (!editingTeacher && (!trimmedUser || trimmedUser.length < 3 || !USERNAME_REGEX.test(trimmedUser))) {
      return setModalError('Username must be 3+ characters (letters, numbers, dots, underscores, or hyphens).');
    }

    const emailErr = validateEmailWithDomain(teacherEmail, allowedDomains);
    if (emailErr) return setModalError(emailErr);

    const phoneErr = validateIndianMobile(teacherPhone, 'Mobile number', true);
    if (phoneErr) return setModalError(phoneErr);

    const qualErr = validateQualification(teacherQualification, true);
    if (qualErr) return setModalError(qualErr);

    if (!editingTeacher) {
      const pwdErr = validatePasswordPolicy(teacherPassword, 'Initial password');
      if (pwdErr) return setModalError(pwdErr);
    }

    try {
      if (editingTeacher) {
        await adminService.updateUserProfile(editingTeacher.id, {
          name: teacherName.trim(),
          email: teacherEmail.trim().toLowerCase(),
          phoneNumber: teacherPhone.trim(),
          gender: teacherGender,
          qualification: teacherQualification.trim() || null,
          address: teacherAddress.trim() || null,
          joiningDate: teacherJoiningDate || null,
        });
        setSuccessMessage('Teacher profile updated successfully.');
        toast.success('Teacher profile updated successfully.');
      } else {
        await authService.createTeacher({
          teacherCode: teacherCode && teacherCode !== 'TCH-...' ? teacherCode.trim() : undefined,
          name: teacherName.trim(),
          username: trimmedUser,
          email: teacherEmail.trim().toLowerCase(),
          phoneNumber: teacherPhone.trim(),
          gender: teacherGender,
          qualification: teacherQualification.trim() || undefined,
          address: teacherAddress.trim() || undefined,
          joiningDate: teacherJoiningDate || undefined,
          password: teacherPassword,
        });
        setSuccessMessage('Teacher account created successfully.');
        toast.success('Teacher account created successfully.');
      }
      setIsTeacherModalOpen(false);
      setEditingTeacher(null);
      await loadData();
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setModalError(err.message || 'Failed to save teacher');
    }
  };

  const handleResetTeacherPassword = async (e) => {
    e.preventDefault();
    setModalError('');
    const pwdErr = validatePasswordPolicy(newResetPassword, 'New password');
    if (pwdErr) return setModalError(pwdErr);
    try {
      await adminService.resetPassword(resetPwdTeacher.id, newResetPassword, true);
      toast.success(`Password reset for ${resetPwdTeacher.name}`);
      setResetPwdTeacher(null);
      setNewResetPassword('');
    } catch (err) {
      setModalError(err.message || 'Failed to reset password');
    }
  };

  const handleDeleteTeacher = (teacher) => {
    setConfirmState({
      variant: 'danger',
      title: 'Delete Teacher Account?',
      message: `Permanently delete ${teacher.name} (${teacher.teacherCode || teacher.username})? Teacher must not have historical attendance sessions.`,
      confirmLabel: 'Delete Permanently',
      onConfirm: async () => {
        try {
          await adminService.deleteUser(teacher.id);
          toast.success(`Deleted teacher ${teacher.name}`);
          await loadData();
        } catch (err) {
          toast.error(err.message || 'Cannot delete teacher with linked attendance records; keep deactivated.');
        } finally {
          setConfirmState(null);
        }
      },
    });
  };

  const handleAssignTeacher = async (e) => {
    e.preventDefault();
    setModalError('');
    if (!selectedTeacherId) {
      setModalError('Please choose a teacher.');
      return;
    }
    try {
      await classService.assignTeacher({
        teacherId: Number(selectedTeacherId),
        classId: selectedClass.id,
        academicYear: selectedClass.academicYear,
      });
      setSuccessMessage('Teacher assigned to class successfully.');
      setIsAssignModalOpen(false);
      await loadData();
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setModalError(err.message || 'Failed to assign teacher');
    }
  };

  const handleAssignClassToTeacher = async (e) => {
    e.preventDefault();
    setModalError('');
    if (!selectedTeacherObj || !selectedClassForTeacherId) {
      setModalError('Please choose a class.');
      return;
    }
    const cls = classes.find((c) => Number(c.id) === Number(selectedClassForTeacherId));
    try {
      await classService.assignTeacher({
        teacherId: Number(selectedTeacherObj.id),
        classId: Number(selectedClassForTeacherId),
        academicYear: cls?.academicYear || '2026-2027',
      });
      setSuccessMessage(`${selectedTeacherObj.name} assigned to ${cls?.className} - Section ${cls?.section}.`);
      setIsAssignClassToTeacherOpen(false);
      await loadData();
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setModalError(err.message || 'Failed to assign class');
    }
  };

  const handleRemoveTeacherAssignment = (classId, teacherId, teacherName) => {
    setConfirmState({
      variant: 'danger',
      title: 'Unassign Teacher?',
      message: `Remove ${teacherName} from this class assignment?`,
      confirmLabel: 'Remove Assignment',
      onConfirm: async () => {
        try {
          await classService.removeTeacherAssignment(classId, teacherId);
          setSuccessMessage(`Removed ${teacherName} from class assignment.`);
          toast.success(`Removed ${teacherName} from class assignment.`);
          if (selectedClass && Number(selectedClass.id) === Number(classId)) {
            setSelectedClass((prev) => ({
              ...prev,
              assignedTeachers: (prev?.assignedTeachers || []).filter((t) => Number(t.id) !== Number(teacherId)),
            }));
          }
          await loadData();
          setTimeout(() => setSuccessMessage(''), 3000);
        } catch (err) {
          setErrorMessage(err.message || 'Failed to remove teacher assignment');
          toast.error(err.message || 'Failed to remove teacher assignment');
        } finally {
          setConfirmState(null);
        }
      },
    });
  };

  const handleToggleTeacherActive = (teacher) => {
    setConfirmState({
      variant: teacher.active ? 'danger' : 'success',
      title: teacher.active ? 'Deactivate Teacher Account?' : 'Activate Teacher Account?',
      message: `Are you sure you want to ${teacher.active ? 'deactivate' : 'activate'} ${teacher.name} (${teacher.username})?`,
      confirmLabel: teacher.active ? 'Deactivate' : 'Activate',
      onConfirm: async () => {
        try {
          await authService.toggleUserActive(teacher.id);
          const msg = `${teacher.name} account ${teacher.active ? 'deactivated' : 'activated'}.`;
          setSuccessMessage(msg);
          toast.success(msg);
          await loadData();
          setTimeout(() => setSuccessMessage(''), 3000);
        } catch (err) {
          setErrorMessage(err.message || 'Failed to update teacher status');
          toast.error(err.message || 'Failed to update teacher status');
        } finally {
          setConfirmState(null);
        }
      },
    });
  };

  const filteredClasses = classes.filter((c) => {
    const matchesGrade = !gradeFilter || c.className === gradeFilter;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      c.className?.toLowerCase().includes(q) ||
      c.section?.toLowerCase().includes(q) ||
      c.academicYear?.includes(searchQuery);
    return matchesGrade && matchesSearch;
  });

  const totalClassPages = Math.max(1, Math.ceil(filteredClasses.length / pageSize));
  const safeClassPage = Math.min(currentPage, totalClassPages);
  const paginatedClasses = filteredClasses.slice((safeClassPage - 1) * pageSize, safeClassPage * pageSize);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">{t('classesTitle')}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t('classesSubtitle')}
          </p>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              onClick={openTeacherModal}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-semibold shadow-sm transition"
            >
              <Users className="w-4 h-4" />
              <span>{t('addTeacher')}</span>
            </button>
            <button
              onClick={openCreateModal}
              className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              <span>{t('addNewClass')}</span>
            </button>
          </div>
        )}
      </div>

      {/* Feedback Messages */}
      {successMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Grade Filter & Search Input */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <select
          value={gradeFilter}
          onChange={(e) => {
            setGradeFilter(e.target.value);
            setCurrentPage(1);
          }}
          className="sm:w-48 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Classes (1st – 12th)</option>
          {SCHOOL_CLASS_NAMES.map((cname) => (
            <option key={cname} value={cname}>
              {cname} (Sections A–D)
            </option>
          ))}
        </select>

        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search classes by name, section (A-D), or academic year..."
            className="w-full pl-9 pr-4 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Classes Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-semibold border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Class Name</th>
                <th className="px-5 py-3">Section</th>
                <th className="px-5 py-3">Academic Year</th>
                <th className="px-5 py-3 text-center">Enrolled Students</th>
                <th className="px-5 py-3">Assigned Teachers</th>
                <th className="px-5 py-3">Status</th>
                {isAdmin && <th className="px-5 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                    Loading classes...
                  </td>
                </tr>
              ) : paginatedClasses.length > 0 ? (
                paginatedClasses.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50 transition">
                    <td className="px-5 py-3.5 font-bold text-slate-900">{c.className}</td>
                    <td className="px-5 py-3.5 font-semibold text-blue-600">Section {c.section}</td>
                    <td className="px-5 py-3.5 text-slate-600">{c.academicYear}</td>
                    <td className="px-5 py-3.5 text-center font-bold text-slate-800">
                      {c.studentCount}
                    </td>
                    <td className="px-5 py-3.5">
                      {c.assignedTeachers && c.assignedTeachers.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {c.assignedTeachers.map((t) => (
                            <span
                              key={t.id}
                              className="inline-flex items-center gap-1 bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[11px] font-medium"
                            >
                              <span>{t.name}</span>
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveTeacherAssignment(c.id, t.id, t.name)}
                                  className="text-slate-400 hover:text-red-600"
                                  title={`Unassign ${t.name}`}
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              )}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">Unassigned</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          c.active
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {c.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => openAssignModal(c)}
                            className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                            title="Assign Teacher"
                          >
                            <UserCheck className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openEditModal(c)}
                            className="p-1 text-slate-600 hover:bg-slate-100 rounded"
                            title="Edit Class"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                    No classes found. Click "Add New Class" to create one.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          totalItems={filteredClasses.length}
          currentPage={safeClassPage}
          pageSize={pageSize}
          pageSizeOptions={[12, 24, 48]}
          onPageChange={setCurrentPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setCurrentPage(1);
          }}
        />
      </div>

      {/* Registered Teachers & Assignments Section (Principal/Admin) */}
      {isAdmin && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Registered Teachers &amp; Class Assignments</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Teachers can access and mark attendance only for the classes assigned to them below
              </p>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={teacherSearch}
                  onChange={(e) => setTeacherSearch(e.target.value)}
                  placeholder="Search ID, name, mobile..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:outline-none w-52"
                />
              </div>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Total Teachers: {allTeacherUsers.length}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300 uppercase text-[11px] font-semibold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-5 py-3">Teacher ID &amp; Name</th>
                  <th className="px-5 py-3">Username &amp; Qualification</th>
                  <th className="px-5 py-3">Email &amp; Mobile (+91)</th>
                  <th className="px-5 py-3">Assigned Classes</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-200">
                {(() => {
                  const tq = teacherSearch.trim().toLowerCase();
                  const filteredTeachers = allTeacherUsers.filter((tu) =>
                    !tq ||
                    tu.name?.toLowerCase().includes(tq) ||
                    tu.teacherCode?.toLowerCase().includes(tq) ||
                    tu.username?.toLowerCase().includes(tq) ||
                    tu.email?.toLowerCase().includes(tq) ||
                    tu.phoneNumber?.includes(tq)
                  );
                  return filteredTeachers.length > 0 ? (
                    filteredTeachers.map((teacher) => {
                      const assignedToThisTeacher = classes.filter((c) =>
                        (c.assignedTeachers || []).some((at) => Number(at.id) === Number(teacher.id))
                      );
                      return (
                        <tr key={teacher.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-2">
                              {teacher.teacherCode && (
                                <span className="font-mono text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 px-1.5 py-0.5 rounded">
                                  {teacher.teacherCode}
                                </span>
                              )}
                              <span className="font-bold text-slate-900 dark:text-slate-100">{teacher.name}</span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {teacher.gender || 'Staff'} {teacher.joiningDate ? `• Joined ${teacher.joiningDate}` : ''}
                            </div>
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="font-mono text-slate-700 dark:text-slate-200">{teacher.username}</div>
                            <div className="text-[11px] text-slate-400">{teacher.qualification || '—'}</div>
                          </td>
                          <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                            <div>{teacher.email}</div>
                            <div className="text-[11px] font-mono text-slate-500">{formatIndianPhone(teacher.phoneNumber)}</div>
                          </td>
                          <td className="px-5 py-3.5">
                            {assignedToThisTeacher.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {assignedToThisTeacher.map((c) => (
                                  <span
                                    key={c.id}
                                    className="inline-flex items-center gap-1 bg-blue-50 text-blue-800 border border-blue-200 px-2 py-0.5 rounded text-[11px] font-semibold"
                                  >
                                    <span>{c.className} - {c.section}</span>
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveTeacherAssignment(c.id, teacher.id, teacher.name)}
                                      className="text-blue-400 hover:text-red-600"
                                      title={`Remove from ${c.className} - ${c.section}`}
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded text-[11px] font-medium">
                                No classes assigned
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                teacher.active
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {teacher.active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              <button
                                type="button"
                                onClick={() => setViewTeacherModal({ teacher, assignedClasses: assignedToThisTeacher })}
                                className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded"
                                title="View Teacher Profile"
                              >
                                <User className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditTeacherModal(teacher)}
                                className="p-1.5 text-slate-600 hover:bg-slate-100 rounded"
                                title="Edit Teacher Profile"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setResetPwdTeacher(teacher);
                                  setNewResetPassword(generateStrongInitialPassword());
                                  setShowResetPassword(true);
                                  setModalError('');
                                }}
                                className="p-1.5 text-amber-600 hover:bg-amber-50 rounded"
                                title="Reset Teacher Password"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openAssignClassToTeacherModal(teacher)}
                                disabled={!teacher.active || classes.length === 0}
                                className="px-2 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded font-semibold text-[11px] transition disabled:opacity-40"
                              >
                                Assign Class
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleTeacherActive(teacher)}
                                className="px-2 py-1 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded font-semibold text-[11px] transition"
                              >
                                {teacher.active ? 'Deactivate' : 'Activate'}
                              </button>
                              {!teacher.active && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTeacher(teacher)}
                                  className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                                  title="Delete Inactive Teacher"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={6} className="px-5 py-6 text-center text-slate-400">
                        No teachers match your search.
                      </td>
                    </tr>
                  );
                })()}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Class Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 mb-4">
              {selectedClass ? 'Edit Class Details' : 'Create New Class'}
            </h3>

            {modalError && (
              <div className="mb-3 p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleSaveClass} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Class Name (1st to 12th)</label>
                <select
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:outline-none font-semibold"
                  required
                >
                  {SCHOOL_CLASS_NAMES.map((cname) => (
                    <option key={cname} value={cname}>
                      {cname}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Section (A, B, or C)</label>
                <select
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:outline-none font-semibold"
                  required
                >
                  {SCHOOL_SECTIONS.map((sec) => (
                    <option key={sec} value={sec}>
                      Section {sec}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Academic Year</label>
                <input
                  type="text"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  placeholder="e.g. 2026-2027"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  required
                />
              </div>

              <div className="pt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-sm"
                >
                  Save Class
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Teacher Modal */}
      {isAssignModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 mb-2">
              Assign Teacher to {selectedClass?.className} - {selectedClass?.section}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Select a registered teacher account to manage attendance for this class.
            </p>

            {modalError && (
              <div className="mb-3 p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            {selectedClass?.assignedTeachers?.length > 0 && (
              <div className="mb-4 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                <div className="font-semibold text-slate-700 mb-1.5">Currently Assigned:</div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedClass.assignedTeachers.map((t) => (
                    <span
                      key={t.id}
                      className="inline-flex items-center gap-1 bg-white border border-slate-200 text-slate-800 px-2 py-0.5 rounded font-medium"
                    >
                      <span>{t.name}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTeacherAssignment(selectedClass.id, t.id, t.name)}
                        className="text-slate-400 hover:text-red-600"
                        title={`Remove ${t.name}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleAssignTeacher} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Teacher</label>
                <select
                  value={selectedTeacherId}
                  onChange={(e) => setSelectedTeacherId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  required
                >
                  <option value="">-- Choose Teacher --</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.username})
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAssignModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-sm"
                >
                  Assign Teacher
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Assign Class to Teacher Modal */}
      {isAssignClassToTeacherOpen && selectedTeacherObj && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 mb-1">
              Assign Class to {selectedTeacherObj.name}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Choose a class that {selectedTeacherObj.name} ({selectedTeacherObj.username}) can access and manage.
            </p>

            {modalError && (
              <div className="mb-3 p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleAssignClassToTeacher} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Class</label>
                <select
                  value={selectedClassForTeacherId}
                  onChange={(e) => setSelectedClassForTeacherId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  required
                >
                  <option value="">-- Choose Class --</option>
                  {classes.filter((c) => c.active).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.className} - Section {c.section} ({c.academicYear})
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAssignClassToTeacherOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-sm"
                >
                  Assign Class
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Create / Edit Teacher Profile Modal */}
      {isTeacherModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl max-w-lg w-full p-6 border border-slate-200 dark:border-slate-700 max-h-[90vh] overflow-y-auto">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
              {editingTeacher ? 'Edit Teacher Profile' : 'Register Teacher Account'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-4">
              Allowed mail domains: {allowedDomains.join(', ')} • Indian Mobile (+91, 10 digits starting 6–9)
            </p>

            {modalError && (
              <div className="mb-3 p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleCreateTeacher} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Teacher ID (Auto-generated)
                  </label>
                  <input
                    type="text"
                    value={teacherCode}
                    readOnly
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Full Name (Letters Only)
                  </label>
                  <input
                    type="text"
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    placeholder="e.g. Kavita Verma"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Username</label>
                  <input
                    type="text"
                    value={teacherUsername}
                    onChange={(e) => setTeacherUsername(e.target.value)}
                    disabled={Boolean(editingTeacher)}
                    placeholder="e.g. kavita.verma"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:bg-slate-100 dark:disabled:bg-slate-800/60 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    required={!editingTeacher}
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Mobile Number (+91 Compulsory)
                  </label>
                  <div className="flex">
                    <span className="inline-flex items-center px-2.5 rounded-l-lg border border-r-0 border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                      +91
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={teacherPhone}
                      onChange={(e) => setTeacherPhone(sanitize10DigitPhoneInput(e.target.value))}
                      placeholder="9826012345"
                      className="w-full px-3 py-2 rounded-r-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    School / Permitted Email
                  </label>
                  <input
                    type="email"
                    value={teacherEmail}
                    onChange={(e) => setTeacherEmail(e.target.value)}
                    placeholder="e.g. kavita@ruraledu.in"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Gender</label>
                  <select
                    value={teacherGender}
                    onChange={(e) => setTeacherGender(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Qualification (Valid Degree Required) *
                  </label>
                  <input
                    type="text"
                    list="recognized-degrees-list"
                    value={teacherQualification}
                    onChange={(e) => setTeacherQualification(e.target.value)}
                    placeholder="e.g. M.Sc., B.Ed. or B.A., D.El.Ed."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    required
                  />
                  <datalist id="recognized-degrees-list">
                    {RECOGNIZED_DEGREES.map((deg) => (
                      <option key={deg} value={deg} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Joining Date</label>
                  <input
                    type="date"
                    value={teacherJoiningDate}
                    onChange={(e) => setTeacherJoiningDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Address / Village</label>
                <input
                  type="text"
                  value={teacherAddress}
                  onChange={(e) => setTeacherAddress(e.target.value)}
                  placeholder="Village, Block, District"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              {!editingTeacher && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold text-slate-700 dark:text-slate-300">
                      Initial Password (Min 8 chars, 1 Upper, 1 Special, No Spaces)
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setTeacherPassword(generateStrongInitialPassword());
                        setShowTeacherPassword(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-700"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Generate</span>
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showTeacherPassword ? 'text' : 'password'}
                      value={teacherPassword}
                      onChange={(e) => setTeacherPassword(e.target.value)}
                      placeholder="e.g. Teacher@25"
                      className="w-full pl-3 pr-9 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowTeacherPassword(!showTeacherPassword)}
                      className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600"
                      aria-label="Toggle Teacher Password"
                    >
                      {showTeacherPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <PasswordStrengthMeter password={teacherPassword} />
                </div>
              )}

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsTeacherModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-sm"
                >
                  {editingTeacher ? 'Save Changes' : 'Create Teacher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Teacher Profile Modal */}
      {viewTeacherModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{viewTeacherModal.teacher.name}</h3>
                <p className="text-xs text-blue-600 font-mono font-semibold">
                  {viewTeacherModal.teacher.teacherCode || viewTeacherModal.teacher.username}
                </p>
              </div>
              <button
                onClick={() => setViewTeacherModal(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-slate-400 text-[11px]">Username</div>
                <div className="font-mono font-semibold">{viewTeacherModal.teacher.username}</div>
              </div>
              <div>
                <div className="text-slate-400 text-[11px]">Mobile</div>
                <div className="font-mono font-semibold">{formatIndianPhone(viewTeacherModal.teacher.phoneNumber)}</div>
              </div>
              <div className="col-span-2">
                <div className="text-slate-400 text-[11px]">Email</div>
                <div className="font-medium">{viewTeacherModal.teacher.email}</div>
              </div>
              <div>
                <div className="text-slate-400 text-[11px]">Gender</div>
                <div className="font-medium">{viewTeacherModal.teacher.gender || '—'}</div>
              </div>
              <div>
                <div className="text-slate-400 text-[11px]">Qualification</div>
                <div className="font-medium">{viewTeacherModal.teacher.qualification || '—'}</div>
              </div>
              <div>
                <div className="text-slate-400 text-[11px]">Joining Date</div>
                <div className="font-medium">{viewTeacherModal.teacher.joiningDate || '—'}</div>
              </div>
              <div>
                <div className="text-slate-400 text-[11px]">Account Status</div>
                <div className="font-semibold">{viewTeacherModal.teacher.active ? 'Active' : 'Inactive'}</div>
              </div>
              <div className="col-span-2">
                <div className="text-slate-400 text-[11px]">Address</div>
                <div className="font-medium">{viewTeacherModal.teacher.address || '—'}</div>
              </div>
              <div className="col-span-2">
                <div className="text-slate-400 text-[11px] mb-1">Assigned Class Sections</div>
                <div className="flex flex-wrap gap-1.5">
                  {viewTeacherModal.assignedClasses.length > 0 ? (
                    viewTeacherModal.assignedClasses.map((c) => (
                      <span key={c.id} className="bg-blue-50 text-blue-800 px-2 py-0.5 rounded font-semibold">
                        {c.className} - {c.section}
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-400">None assigned</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reset Teacher Password Modal */}
      {resetPwdTeacher && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl max-w-md w-full p-6 border border-slate-200 dark:border-slate-700">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
              Reset Password for {resetPwdTeacher.name}
            </h3>
            <p className="text-[11px] text-slate-500 mb-3">
              User will be prompted to change password after login.
            </p>
            {modalError && (
              <div className="mb-3 p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg">
                {modalError}
              </div>
            )}
            <form onSubmit={handleResetTeacherPassword} className="space-y-3 text-xs">
              <div className="relative">
                <input
                  type={showResetPassword ? 'text' : 'password'}
                  value={newResetPassword}
                  onChange={(e) => setNewResetPassword(e.target.value)}
                  className="w-full pl-3 pr-9 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowResetPassword(!showResetPassword)}
                  className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400"
                >
                  {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <PasswordStrengthMeter password={newResetPassword} />
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetPwdTeacher(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold"
                >
                  Reset Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmState)}
        variant={confirmState?.variant || 'danger'}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel || t('confirm')}
        cancelLabel={t('cancel')}
        onConfirm={() => confirmState?.onConfirm?.()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
