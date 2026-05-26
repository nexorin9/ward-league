import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import SeasonOverview from './pages/SeasonOverview';
import DepartmentList from './pages/DepartmentList';
import DeptDetail from './pages/DeptDetail';
import ReportPreview from './pages/ReportPreview';
import ReportList from './pages/ReportList';
import Settings from './pages/Settings';

const App: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<SeasonOverview />} />
        <Route path="departments" element={<DepartmentList />} />
        <Route path="dept/:deptId" element={<DeptDetail />} />
        <Route path="reports" element={<ReportList />} />
        <Route path="report/:deptId" element={<ReportPreview />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
};

export default App;