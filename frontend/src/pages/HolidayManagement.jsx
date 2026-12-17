import React, { useEffect, useState } from 'react';
import {
  CalendarOff,
  Plus,
  Trash2,
  Edit2,
  Building2,
  Save,
  AlertCircle,
  CheckCircle2,
  Ban
} from 'lucide-react';
import { holidayService } from '../services/holidayService';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { sanitize10DigitPhoneInput, validateIndianMobile, formatIndianPhone } from '../utils/validators';

const HOLIDAY_TYPES = [
  { value: 'NATIONAL_HOLIDAY', label: 'National Holiday' },
  { value: 'PUBLIC_HOLIDAY', label: 'Public / Festival Holiday' },
  { value: 'SCHOOL_VACATION', label: 'School Vacation' },
  { value: 'DISCARDED_DAY', label: 'Discarded Day (No Attendance)' },
];

const WEEKDAYS = ['SUNDAY', 'SATURDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'];

export default function HolidayManagement() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [holidays, setHolidays] = useState([]);
  const [school, setSchool] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Add/Edit Holiday Form
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState(() => new Date().toLocaleDateString('en-CA'));
  const [endDate, setEndDate] = useState(() => new Date().toLocaleDateString('en-CA'));
  const [holidayType, setHolidayType] = useState('PUBLIC_HOLIDAY');
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [description, setDescription] = useState('');
  const [savingHoliday, setSavingHoliday] = useState(false);

  // Weekly Off & School Settings
  const [weeklyOffSet, setWeeklyOffSet] = useState(['SUNDAY']);
  const [schoolName, setSchoolName] = useState('');
  const [schoolAddress, setSchoolAddress] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const [hList, settings] = await Promise.all([
        holidayService.getHolidays(),
        holidayService.getSchoolSettings(),
      ]);
      setHolidays(hList || []);
      if (settings) {
        setSchool(settings);
        setSchoolName(settings.schoolName || '');
        setSchoolAddress(settings.address || '');
        setDistrict(settings.district || '');
        setStateName(settings.state || '');
        setContactNumber(String(settings.contactNumber || '').replace(/\D/g, '').slice(-10));
        setWeeklyOffSet(
          (settings.weeklyOffDays || 'SUNDAY')
            .split(',')
            .map((d) => d.trim().toUpperCase())
            .filter(Boolean)
        );
        if (settings.activeAcademicYear) setAcademicYear(settings.activeAcademicYear);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load holiday configuration');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (!isAdmin) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800">
        Access Restricted: Only the Principal (Administrator) can manage holidays, weekly off days, and school settings.
      </div>
    );
  }

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    const today = new Date().toLocaleDateString('en-CA');
    setStartDate(today);
    setEndDate(today);
    setHolidayType('PUBLIC_HOLIDAY');
    setDescription('');
  };

  const handleSaveHoliday = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!title.trim()) return setErrorMsg('Holiday title is required.');
    setSavingHoliday(true);
    try {
      const payload = {
        title: title.trim(),
        startDate,
        endDate: endDate || startDate,
        holidayType,
        academicYear,
        description: description.trim(),
      };
      if (editingId) {
        await holidayService.updateHoliday(editingId, payload);
        toast.success('Holiday updated.');
      } else {
        await holidayService.createHoliday(payload);
        toast.success('Holiday / Discarded Day saved and excluded from working days.');
      }
      resetForm();
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save holiday');
    } finally {
      setSavingHoliday(false);
    }
  };

  const handleDiscardToday = async () => {
    const today = new Date().toLocaleDateString('en-CA');
    setErrorMsg('');
    try {
      await holidayService.createHoliday({
        title: 'Holiday / Discarded Attendance Day',
        startDate: today,
        endDate: today,
        holidayType: 'DISCARDED_DAY',
        academicYear,
        description: 'Discarded by Principal — teachers cannot mark attendance today',
      });
      toast.success(`Today (${today}) marked as Holiday / Discarded Day.`);
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to discard today');
    }
  };

  const toggleWeekday = (day) => {
    setWeeklyOffSet((prev) =>
      prev.includes(day) ? (prev.length > 1 ? prev.filter((d) => d !== day) : prev) : [...prev, day]
    );
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (contactNumber) {
      const pErr = validateIndianMobile(contactNumber, 'School contact number', false);
      if (pErr) return setErrorMsg(pErr);
    }
    setSavingSettings(true);
    try {
      await holidayService.updateSchoolSettings({
        schoolName: schoolName.trim(),
        address: schoolAddress.trim(),
        district: district.trim(),
        state: stateName.trim(),
        contactNumber: contactNumber || null,
        weeklyOffDays: weeklyOffSet.join(','),
      });
      toast.success('Weekly off & school settings saved.');
      await loadData();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save school settings');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Holiday &amp; Working-Day Management
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Principal-only control: National holidays, school vacations, weekly off days, and discarded dates excluded from attendance &amp; reports.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDiscardToday}
          className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition self-start sm:self-auto"
        >
          <Ban className="w-4 h-4" />
          <span>Mark Today as Holiday / Discard</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Add / Edit Holiday Form */}
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
            <CalendarOff className="w-4 h-4 text-blue-600" />
            <span>{editingId ? 'Edit Holiday / Vacation' : 'Add Holiday / Discard Date'}</span>
          </div>

          <form onSubmit={handleSaveHoliday} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Holiday / Reason Title *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Diwali Vacation / National Holiday"
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
                required
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Type</label>
              <select
                value={holidayType}
                onChange={(e) => setHolidayType(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold"
              >
                {HOLIDAY_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Start Date *</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    if (endDate < e.target.value) setEndDate(e.target.value);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">End Date</label>
                <input
                  type="date"
                  min={startDate}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">Description (Optional)</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Official circular or vacation details"
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>

            <div className="flex gap-2 pt-1">
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-3 py-2 rounded-lg border border-slate-300 font-semibold"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={savingHoliday}
                className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>{savingHoliday ? 'Saving...' : editingId ? 'Update Holiday' : 'Save Holiday'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Holidays Table */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Configured Holidays &amp; Discarded Dates ({holidays.length})
            </h3>
            <span className="text-[11px] text-slate-500">Excluded automatically from attendance &amp; %</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Holiday Title</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Dates</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-400">Loading holidays...</td>
                  </tr>
                ) : holidays.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-400">No holidays configured yet.</td>
                  </tr>
                ) : (
                  holidays.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-50 transition">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{h.title}</div>
                        {h.description && <div className="text-[11px] text-slate-500">{h.description}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                          {h.holidayType?.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px]">
                        {h.startDate === h.endDate ? h.startDate : `${h.startDate} → ${h.endDate}`}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(h.id);
                              setTitle(h.title);
                              setStartDate(h.startDate);
                              setEndDate(h.endDate);
                              setHolidayType(h.holidayType);
                              setDescription(h.description || '');
                            }}
                            className="p-1.5 rounded text-slate-600 hover:bg-slate-100"
                            title="Edit Holiday"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(h)}
                            className="p-1.5 rounded text-red-600 hover:bg-red-50"
                            title="Delete Holiday"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Weekly Off Days & School Profile Settings */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 p-5 shadow-sm space-y-4 text-xs"
      >
        <div className="flex items-center gap-2 font-bold text-sm text-slate-900 border-b border-slate-100 pb-3">
          <Building2 className="w-4 h-4 text-indigo-600" />
          <span>Weekly Off Days &amp; School Profile Settings</span>
        </div>

        <div>
          <label className="block font-semibold mb-2">Weekly Off Days (Automatically excluded from attendance)</label>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((day) => {
              const selected = weeklyOffSet.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleWeekday(day)}
                  className={`px-3 py-1.5 rounded-lg font-bold border transition ${
                    selected
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block font-semibold mb-1">School Name</label>
            <input
              type="text"
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
              required
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Contact Mobile (10 Digits)</label>
            <div className="flex">
              <span className="inline-flex items-center px-2.5 rounded-l-lg border border-r-0 border-slate-300 bg-slate-100 font-bold">
                +91
              </span>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={contactNumber}
                onChange={(e) => setContactNumber(sanitize10DigitPhoneInput(e.target.value))}
                placeholder="10 digits"
                className="w-full px-3 py-2 rounded-r-lg border border-slate-300 font-mono"
              />
            </div>
            {school?.contactNumber && (
              <span className="text-[10px] text-slate-400">Saved: {formatIndianPhone(school.contactNumber)}</span>
            )}
          </div>
          <div>
            <label className="block font-semibold mb-1">District</label>
            <input
              type="text"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">State</label>
            <input
              type="text"
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>
        </div>

        <div>
          <label className="block font-semibold mb-1">School Address</label>
          <input
            type="text"
            value={schoolAddress}
            onChange={(e) => setSchoolAddress(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingSettings}
            className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" />
            <span>{savingSettings ? 'Saving...' : 'Save Weekly Off & School Settings'}</span>
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        variant="danger"
        title="Delete Holiday?"
        message={deleteTarget ? `Remove "${deleteTarget.title}" (${deleteTarget.startDate}) from holiday calendar?` : ''}
        confirmLabel="Delete Holiday"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          try {
            await holidayService.deleteHoliday(deleteTarget.id);
            toast.success('Holiday deleted.');
            setDeleteTarget(null);
            await loadData();
          } catch (err) {
            toast.error(err.message || 'Delete failed');
          }
        }}
      />
    </div>
  );
}
