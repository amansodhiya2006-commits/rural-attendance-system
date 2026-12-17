import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './hooks/useAuth';
import { ThemeProvider } from './hooks/useTheme';
import { LanguageProvider } from './hooks/useLanguage';
import { ToastProvider } from './hooks/useToast';
import DashboardLayout from './layouts/DashboardLayout';

import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import ClassManagement from './pages/ClassManagement';
import StudentManagement from './pages/StudentManagement';
import AttendanceSession from './pages/AttendanceSession';
import ManualAttendance from './pages/ManualAttendance';
import QRAttendance from './pages/QRAttendance';
import AttendanceCorrection from './pages/AttendanceCorrection';
import LeaveApplications from './pages/LeaveApplications';
import Reports from './pages/Reports';
import SyncCenter from './pages/SyncCenter';
import HolidayManagement from './pages/HolidayManagement';
import AcademicYearManagement from './pages/AcademicYearManagement';
import SchoolAdministration from './pages/SchoolAdministration';

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                {/* Public Route */}
                <Route path="/login" element={<Login />} />

                {/* Protected Routes inside DashboardLayout */}
                <Route path="/" element={<DashboardLayout />}>
                  <Route index element={<Navigate to="/dashboard" replace />} />
                  <Route path="dashboard" element={<Dashboard />} />
                  <Route path="classes" element={<ClassManagement />} />
                  <Route path="students" element={<StudentManagement />} />
                  <Route path="attendance/session" element={<AttendanceSession />} />
                  <Route path="attendance/manual" element={<ManualAttendance />} />
                  <Route path="attendance/qr" element={<QRAttendance />} />
                  <Route path="attendance/correction" element={<AttendanceCorrection />} />
                  <Route path="attendance/leaves" element={<LeaveApplications />} />
                  <Route path="reports" element={<Reports />} />
                  <Route path="sync" element={<SyncCenter />} />
                  <Route path="holidays" element={<HolidayManagement />} />
                  <Route path="academic-years" element={<AcademicYearManagement />} />
                  <Route path="admin/tools" element={<SchoolAdministration />} />
                </Route>

                {/* Catch-all Fallback */}
                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
