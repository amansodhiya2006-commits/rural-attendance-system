import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import {
  QrCode,
  Camera,
  CameraOff,
  CheckCircle2,
  AlertTriangle,
  Users,
  Check,
  X,
  Volume2,
  VolumeX,
  ArrowLeft,
  List
} from 'lucide-react';
import { studentService } from '../services/studentService';
import { classService } from '../services/classService';
import { attendanceService } from '../services/attendanceService';
import { holidayService } from '../services/holidayService';
import { useNetworkStatus } from '../hooks/useNetworkStatus';

export default function QRAttendance() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isOnline } = useNetworkStatus();

  const state = location.state || {};
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState(state.classId || '');
  const [selectedDate, setSelectedDate] = useState(
    () => new Date().toLocaleDateString('en-CA')
  );
  const [period, setPeriod] = useState(state.period || 'DAILY');

  // Scanner state
  const [isScanning, setIsScanning] = useState(false);
  const [scannerError, setScannerError] = useState('');
  const [audioFeedback, setAudioFeedback] = useState(true);

  // Scanned Student List in Session
  const [rosterStudents, setRosterStudents] = useState([]);
  const [scannedMap, setScannedMap] = useState({}); // studentId -> { timestamp, method: 'QR_SCAN' }
  const [lastScannedStudent, setLastScannedStudent] = useState(null);
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sessionSavedMessage, setSessionSavedMessage] = useState('');
  const [holidayStatus, setHolidayStatus] = useState(null);

  const html5QrCodeRef = useRef(null);
  const qrRegionId = 'reader-container';

  // Load Classes if not passed from session
  useEffect(() => {
    async function initClasses() {
      const cls = await classService.getAssignedClasses();
      setClasses(cls || []);
      if (!selectedClassId && cls && cls.length > 0) {
        setSelectedClassId(cls[0].id);
      }
    }
    initClasses();
    holidayService
      .checkDateStatus(selectedDate)
      .then((res) => setHolidayStatus(res || null))
      .catch(() => {});
  }, [selectedDate]);

  // Load Class Roster
  useEffect(() => {
    if (!selectedClassId) return;
    async function loadRoster() {
      const students = await studentService.getStudentsByClass(selectedClassId);
      setRosterStudents(students || []);
    }
    loadRoster();
  }, [selectedClassId]);

  // Audio tone generator using Web Audio API
  const playBeep = () => {
    if (!audioFeedback) return;
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, audioCtx.currentTime); // 880 Hz beep
      gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.15);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.15);
    } catch (e) {
      console.warn('Audio feedback failed:', e);
    }
  };

  const playDuplicateWarningSound = () => {
    if (!audioFeedback) return;
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(320, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.3);
    } catch (e) {}
  };

  const handleScanSuccess = async (decodedText) => {
    setDuplicateWarning(null);

    // Look up student by scanned QR code
    const student = await studentService.getStudentByQr(decodedText);

    if (!student) {
      setScannerError(`Unrecognized QR Code: "${decodedText}". Not assigned to any student.`);
      return;
    }

    // Validate student belongs to current selected class
    if (Number(student.classId) !== Number(selectedClassId)) {
      setScannerError(
        `Class Mismatch: Student ${student.fullName} belongs to ${student.className} - ${student.section}, not this class.`
      );
      playDuplicateWarningSound();
      return;
    }

    // Check duplicate scan in this session
    if (scannedMap[student.id]) {
      setDuplicateWarning(
        `Already Marked: ${student.fullName} was previously scanned at ${scannedMap[student.id].time}`
      );
      playDuplicateWarningSound();
      return;
    }

    // Mark student present!
    const timeStr = new Date().toLocaleTimeString();
    setScannedMap((prev) => ({
      ...prev,
      [student.id]: {
        time: timeStr,
        method: 'QR_SCAN',
      },
    }));

    setLastScannedStudent({
      ...student,
      scanTime: timeStr,
    });

    setScannerError('');
    playBeep();
  };

  const startScanner = async () => {
    setScannerError('');
    setDuplicateWarning(null);
    try {
      if (!html5QrCodeRef.current) {
        html5QrCodeRef.current = new Html5Qrcode(qrRegionId);
      }

      await html5QrCodeRef.current.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
        },
        handleScanSuccess,
        (err) => {
          // Ignore individual frame miss
        }
      );
      setIsScanning(true);
    } catch (err) {
      console.error('Camera access error:', err);
      setScannerError(
        'Unable to access camera. Please check camera permissions in your browser or test manual attendance.'
      );
      setIsScanning(false);
    }
  };

  const stopScanner = async () => {
    if (html5QrCodeRef.current && isScanning) {
      try {
        await html5QrCodeRef.current.stop();
        setIsScanning(false);
      } catch (err) {
        console.warn('Error stopping scanner:', err);
      }
    }
  };

  // Cleanup camera stream on unmount
  useEffect(() => {
    return () => {
      if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
        html5QrCodeRef.current.stop().catch(() => {});
      }
    };
  }, []);

  const handleFinalSubmit = async () => {
    setIsSubmitting(true);
    setSessionSavedMessage('');
    try {
      // Build attendance items for all students in roster
      const items = rosterStudents.map((s) => {
        const isScanned = !!scannedMap[s.id];
        return {
          studentId: s.id,
          status: isScanned ? 'PRESENT' : 'ABSENT',
          markingMethod: isScanned ? 'QR_SCAN' : 'MANUAL',
          clientOperationId:
            typeof crypto !== 'undefined' && crypto.randomUUID
              ? `QR-REC-${selectedClassId}-${s.id}-${crypto.randomUUID()}`
              : `QR-REC-${selectedClassId}-${s.id}-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          remarks: isScanned ? `Scanned via QR badge at ${scannedMap[s.id].time}` : 'Marked absent (not scanned)',
        };
      });

      const payload = {
        classId: Number(selectedClassId),
        className: selectedClassObj?.className,
        section: selectedClassObj?.section,
        attendanceDate: selectedDate,
        period,
        sessionName: `QR Attendance Session`,
        clientSessionId: `QR-SESS-${selectedClassId}-${selectedDate}-${period}`,
        items,
      };

      const result = await attendanceService.submitAttendance(payload);
      setSessionSavedMessage(
        result.isOffline
          ? 'QR attendance saved locally in IndexedDB. Will sync when online.'
          : 'QR attendance successfully submitted to server!'
      );
      stopScanner();
    } catch (err) {
      setScannerError(err.message || 'Failed to submit QR session');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedClassObj = classes.find((c) => Number(c.id) === Number(selectedClassId));
  const presentCount = Object.keys(scannedMap).length;
  const totalStudents = rosterStudents.length;

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/attendance/session')}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-lg font-bold text-slate-900 leading-tight">
              QR Code Attendance Scanner
            </h2>
            <p className="text-xs text-slate-500">
              Hold student badge in front of camera to record instant verified attendance
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={() => setAudioFeedback(!audioFeedback)}
            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            title={audioFeedback ? 'Mute Beep Sound' : 'Enable Beep Sound'}
          >
            {audioFeedback ? <Volume2 className="w-4 h-4 text-blue-600" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
          </button>

          <button
            onClick={() =>
              navigate('/attendance/manual', {
                state: {
                  classId: selectedClassId,
                  className: selectedClassObj?.className,
                  section: selectedClassObj?.section,
                  attendanceDate: selectedDate,
                  period,
                },
              })
            }
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50"
          >
            <List className="w-3.5 h-3.5" />
            <span>Switch to Manual Sheet</span>
          </button>
        </div>
      </div>

      {/* Class and Session Control Header */}
      {holidayStatus?.isNonWorkingDay && (
        <div className="p-3 bg-purple-50 border border-purple-300 text-purple-900 rounded-xl text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-purple-600 shrink-0" />
          <span>
            Holiday / Weekly Off ({holidayStatus.title || holidayStatus.reason}): QR attendance submission is disabled today.
          </span>
        </div>
      )}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-center gap-4 text-xs">
        <div>
          <label className="block text-slate-500 font-semibold mb-1">Class</label>
          <select
            value={selectedClassId}
            onChange={(e) => {
              setSelectedClassId(e.target.value);
              setScannedMap({});
              setLastScannedStudent(null);
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-300 font-bold text-slate-800"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.className} - Section {c.section}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-slate-500 font-semibold mb-1">Date (Today Only)</label>
          <input
            type="date"
            value={selectedDate}
            min={new Date().toLocaleDateString('en-CA')}
            max={new Date().toLocaleDateString('en-CA')}
            onChange={(e) => {
              const today = new Date().toLocaleDateString('en-CA');
              setSelectedDate(today);
            }}
            className="px-3 py-1 rounded-lg border border-slate-300 bg-slate-50 font-semibold text-slate-700"
          />
        </div>

        {/* Live Counters */}
        <div className="ml-auto flex items-center gap-4 border-l border-slate-200 pl-4">
          <div className="text-center">
            <span className="text-base font-extrabold text-emerald-600">{presentCount}</span>
            <span className="text-[11px] text-slate-500 block">Scanned Present</span>
          </div>
          <div className="text-center">
            <span className="text-base font-extrabold text-slate-800">{totalStudents}</span>
            <span className="text-[11px] text-slate-500 block">Total Students</span>
          </div>
        </div>
      </div>

      {/* Main Scanner Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Camera Viewport */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-blue-600" />
                Live Camera Scanner
              </h3>
              {isScanning && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 animate-pulse">
                  ● Camera Active
                </span>
              )}
            </div>

            {/* Video Viewport Container */}
            <div className="relative rounded-xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center border border-slate-800">
              <div id={qrRegionId} className="w-full h-full"></div>

              {!isScanning && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-900/90 text-white">
                  <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center mb-3">
                    <QrCode className="w-8 h-8 text-blue-400" />
                  </div>
                  <h4 className="font-bold text-sm">Camera is inactive</h4>
                  <p className="text-xs text-slate-400 mt-1 max-w-xs">
                    Click "Start Scanner" to turn on your device camera and scan student QR badges.
                  </p>
                  <button
                    onClick={startScanner}
                    className="mt-4 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-2 shadow-lg transition"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Start Scanner</span>
                  </button>
                </div>
              )}
            </div>

            {/* Scanner Controls */}
            {isScanning && (
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={stopScanner}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-sm transition"
                >
                  <CameraOff className="w-4 h-4" />
                  <span>Stop Scanner</span>
                </button>
              </div>
            )}

            {/* Error or Duplicate Warning Feedback */}
            {duplicateWarning && (
              <div className="p-3 bg-amber-50 border border-amber-300 text-amber-900 rounded-lg text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>{duplicateWarning}</span>
              </div>
            )}

            {scannerError && (
              <div className="p-3 bg-red-50 border border-red-300 text-red-800 rounded-lg text-xs flex items-center gap-2">
                <X className="w-4 h-4 text-red-600 shrink-0" />
                <span>{scannerError}</span>
              </div>
            )}

            {sessionSavedMessage && (
              <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-lg text-xs flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{sessionSavedMessage}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Last Scanned Card & Attendance Log */}
        <div className="lg:col-span-5 space-y-4">
          {/* Last Identified Student Card */}
          {lastScannedStudent ? (
            <div className="bg-emerald-50 border-2 border-emerald-400 rounded-xl p-4 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Successfully Verified
                </span>
                <span className="text-[11px] font-mono text-emerald-700">
                  {lastScannedStudent.scanTime}
                </span>
              </div>
              <div className="pt-1">
                <h3 className="font-extrabold text-slate-900 text-base">
                  {lastScannedStudent.fullName}
                </h3>
                <p className="text-xs text-slate-600 font-mono mt-0.5">
                  Sch: {lastScannedStudent.admissionNumber} • Roll: {lastScannedStudent.rollNumber || 'N/A'}
                </p>
                <div className="mt-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-900 text-xs font-bold">
                  ● Marked Present
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-6 text-center text-slate-400 text-xs">
              <QrCode className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <span>Awaiting first QR scan...</span>
            </div>
          )}

          {/* Scanned Student List in Current Session */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[380px]">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <span className="text-xs font-bold text-slate-800">
                Session Roster ({presentCount} / {totalStudents} Present)
              </span>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {rosterStudents.map((s) => {
                const scanInfo = scannedMap[s.id];
                return (
                  <div key={s.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-slate-900">{s.fullName}</div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        {s.admissionNumber}
                      </div>
                    </div>

                    {scanInfo ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                        ✓ {scanInfo.time}
                      </span>
                    ) : (
                      <span className="text-slate-400 italic text-[11px]">Not scanned yet</span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Submission Footer Button */}
            <div className="p-3 border-t border-slate-200 bg-slate-50">
              <button
                onClick={handleFinalSubmit}
                disabled={isSubmitting || totalStudents === 0 || Boolean(holidayStatus?.isNonWorkingDay)}
                className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow transition disabled:opacity-50"
              >
                {holidayStatus?.isNonWorkingDay ? 'Disabled on Holiday' : isSubmitting ? 'Saving Session...' : `Save & Finalize Session (${presentCount} Present)`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
