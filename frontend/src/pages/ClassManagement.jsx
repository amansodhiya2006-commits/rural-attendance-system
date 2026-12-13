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
  EyeOff
} from 'lucide-react';
import { classService } from '../services/classService';
import { authService } from '../services/authService';
import { useAuth } from '../hooks/useAuth';
import {
  validateClassFields,
  validatePersonName,
  validateEmailWithDomain,
  validateIndianMobile,
  USERNAME_REGEX
} from '../utils/validators';

export default function ClassManagement() {
  const { isAdmin } = useAuth();
  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [allTeacherUsers, setAllTeacherUsers] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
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
  const [className, setClassName] = useState('');
  const [section, setSection] = useState('A');
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [selectedTeacherId, setSelectedTeacherId] = useState('');

  // Teacher Form Fields
  const [teacherName, setTeacherName] = useState('');
  const [teacherUsername, setTeacherUsername] = useState('');
  const [teacherEmail, setTeacherEmail] = useState('');
  const [teacherPhone, setTeacherPhone] = useState('');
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
    setClassName('');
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

  const openTeacherModal = () => {
    setTeacherName('');
    setTeacherUsername('');
    setTeacherEmail('');
    setTeacherPhone('');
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
      }
      setIsModalOpen(false);
      await loadData();
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setModalError(err.message || 'Failed to save class');
    }
  };

  const handleCreateTeacher = async (e) => {
    e.preventDefault();
    setModalError('');

    const nameErr = validatePersonName(teacherName, 'Teacher full name', true);
    if (nameErr) return setModalError(nameErr);

    const trimmedUser = teacherUsername.trim();
    if (!trimmedUser || trimmedUser.length < 3 || !USERNAME_REGEX.test(trimmedUser)) {
      return setModalError('Username must be 3+ characters (letters, numbers, dots, underscores, or hyphens).');
    }

    const emailErr = validateEmailWithDomain(teacherEmail, allowedDomains);
    if (emailErr) return setModalError(emailErr);

    const phoneErr = validateIndianMobile(teacherPhone, 'Mobile number', true);
    if (phoneErr) return setModalError(phoneErr);

    if (!teacherPassword || teacherPassword.length < 6) {
      return setModalError('Password must be at least 6 characters.');
    }

    try {
      await authService.createTeacher({
        name: teacherName.trim(),
        username: trimmedUser,
        email: teacherEmail.trim().toLowerCase(),
        phoneNumber: teacherPhone.trim(),
        password: teacherPassword,
      });
      setIsTeacherModalOpen(false);
      setSuccessMessage('Teacher account created successfully.');
      await loadData();
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setModalError(err.message || 'Failed to create teacher');
    }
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

  const handleRemoveTeacherAssignment = async (classId, teacherId, teacherName) => {
    try {
      await classService.removeTeacherAssignment(classId, teacherId);
      setSuccessMessage(`Removed ${teacherName} from class assignment.`);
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
    }
  };

  const handleToggleTeacherActive = async (teacher) => {
    try {
      await authService.toggleUserActive(teacher.id);
      setSuccessMessage(
        `${teacher.name} account ${teacher.active ? 'deactivated' : 'activated'}.`
      );
      await loadData();
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to update teacher status');
    }
  };

  const filteredClasses = classes.filter(
    (c) =>
      c.className?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.section?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.academicYear?.includes(searchQuery)
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Class Management</h2>
          <p className="text-xs text-slate-500 mt-1">
            Configure school grades, sections, academic years, and assign teachers
          </p>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              onClick={openTeacherModal}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-semibold shadow-sm transition"
            >
              <Users className="w-4 h-4" />
              <span>Add Teacher</span>
            </button>
            <button
              onClick={openCreateModal}
              className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Class</span>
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

      {/* Search Input */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search classes by name, section, or academic year..."
            className="w-full pl-9 pr-4 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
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
              ) : filteredClasses.length > 0 ? (
                filteredClasses.map((c) => (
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
      </div>

      {/* Registered Teachers & Assignments Section (Principal/Admin) */}
      {isAdmin && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Registered Teachers &amp; Class Assignments</h3>
              <p className="text-[11px] text-slate-500">
                Teachers can access and mark attendance only for the classes assigned to them below
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-600">
              Total Teachers: {allTeacherUsers.length}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 text-slate-600 uppercase text-[11px] font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Teacher Name</th>
                  <th className="px-5 py-3">Username</th>
                  <th className="px-5 py-3">Email &amp; Mobile</th>
                  <th className="px-5 py-3">Assigned Classes</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {allTeacherUsers.length > 0 ? (
                  allTeacherUsers.map((teacher) => {
                    const assignedToThisTeacher = classes.filter((c) =>
                      (c.assignedTeachers || []).some((at) => Number(at.id) === Number(teacher.id))
                    );
                    return (
                      <tr key={teacher.id} className="hover:bg-slate-50 transition">
                        <td className="px-5 py-3.5 font-bold text-slate-900">{teacher.name}</td>
                        <td className="px-5 py-3.5 font-mono text-slate-700">{teacher.username}</td>
                        <td className="px-5 py-3.5 text-slate-600">
                          <div>{teacher.email}</div>
                          <div className="text-[11px] text-slate-400">{teacher.phoneNumber || '-'}</div>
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
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openAssignClassToTeacherModal(teacher)}
                              disabled={!teacher.active || classes.length === 0}
                              className="px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded font-semibold text-[11px] transition disabled:opacity-40"
                            >
                              Assign Class
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleTeacherActive(teacher)}
                              className="px-2.5 py-1 bg-slate-100 text-slate-700 hover:bg-slate-200 rounded font-semibold text-[11px] transition"
                            >
                              {teacher.active ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="px-5 py-6 text-center text-slate-400">
                      No teachers registered yet. Click "Add Teacher" above to create one.
                    </td>
                  </tr>
                )}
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
                <label className="block font-semibold text-slate-700 mb-1">Class Name</label>
                <input
                  type="text"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  placeholder="e.g. Class 5, Class 6, Class 8"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Section</label>
                <input
                  type="text"
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  placeholder="e.g. A, B, C"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  required
                />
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
      {/* Create Teacher Account Modal */}
      {isTeacherModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 mb-1">Register Teacher Account</h3>
            <p className="text-[11px] text-slate-500 mb-4">
              Allowed mail domains: {allowedDomains.join(', ')}
            </p>

            {modalError && (
              <div className="mb-3 p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleCreateTeacher} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Name (Letters Only)</label>
                <input
                  type="text"
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  placeholder="e.g. Kavita Verma"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Username</label>
                  <input
                    type="text"
                    value={teacherUsername}
                    onChange={(e) => setTeacherUsername(e.target.value)}
                    placeholder="e.g. teacher3"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mobile Number (10 Digits)</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={14}
                    value={teacherPhone}
                    onChange={(e) => setTeacherPhone(e.target.value.replace(/[^0-9+\-\s]/g, ''))}
                    placeholder="e.g. 9826012345"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">School / Permitted Email</label>
                <input
                  type="email"
                  value={teacherEmail}
                  onChange={(e) => setTeacherEmail(e.target.value)}
                  placeholder="e.g. kavita@ruraledu.in"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Password (Min 6 chars)</label>
                <div className="relative">
                  <input
                    type={showTeacherPassword ? 'text' : 'password'}
                    value={teacherPassword}
                    onChange={(e) => setTeacherPassword(e.target.value)}
                    placeholder="Enter secure password"
                    className="w-full pl-3 pr-9 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:outline-none"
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
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsTeacherModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-sm"
                >
                  Create Teacher
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
