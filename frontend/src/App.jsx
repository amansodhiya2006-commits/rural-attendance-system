import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './hooks/useAuth';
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

export default function App() {
  return (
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
          </Route>

          {/* Catch-all Fallback */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
