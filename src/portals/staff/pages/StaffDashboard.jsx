import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { StaffSidebar } from '../components/StaffSidebar';
import { StaffTopbar } from '../components/StaffTopbar';
import { StaffProfileModal, StaffHelpModal, StaffAlertsModal } from '../components/StaffPanels';
import { PatientFormModal, AppointmentFormModal, TaskFormModal, AdmissionFormModal } from '../components/StaffForms';

import { DashboardView } from './DashboardView';
import { PatientsView } from './PatientsView';
import { AppointmentsView } from './AppointmentsView';
import { OPDView } from './OPDView';
import { AdmissionsView } from './AdmissionsView';
import { TasksView } from './TasksView';
import { DepartmentsView } from './DepartmentsView';
import { ReportsView } from './ReportsView';

import { useLocalStorageState } from '../hooks/useLocalStorageState';
import { useAuth } from '../../../features/auth/hooks/useAuth';
import {
  INITIAL_PATIENTS,
  INITIAL_APPOINTMENTS,
  INITIAL_OPD_QUEUE,
  INITIAL_ADMISSIONS,
  INITIAL_TASKS,
  INITIAL_ALERTS,
  INITIAL_ACTIVITIES,
} from '../data/staffMockData';

const StaffDashboard = () => {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [activeView, setActiveView] = useState('dashboard');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [profileOpen, setProfileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);

  const [patients, setPatients] = useLocalStorageState('staff_patients', INITIAL_PATIENTS);
  const [appointments, setAppointments] = useLocalStorageState('staff_appointments', INITIAL_APPOINTMENTS);
  const [opdQueue, setOpdQueue] = useLocalStorageState('staff_opd_queue', INITIAL_OPD_QUEUE);
  const [admissions, setAdmissions] = useLocalStorageState('staff_admissions', INITIAL_ADMISSIONS);
  const [tasks, setTasks] = useLocalStorageState('staff_tasks', INITIAL_TASKS);
  const [alerts, setAlerts] = useLocalStorageState('staff_alerts', INITIAL_ALERTS);
  const [activities, setActivities] = useState(INITIAL_ACTIVITIES);

  const addActivity = (message, type = 'task') => {
    setActivities((prev) => [{ id: `AC-${Date.now()}`, type, message, time: 'Just now' }, ...prev].slice(0, 20));
  };

  const dismissAlert = (id) => setAlerts((prev) => prev.filter((a) => a.id !== id));

  const handleNavigate = (view) => {
    setActiveView(view);
    setMobileOpen(false);
    setSearchQuery('');
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  // Quick-action modals available from the dashboard (also duplicated locally per section as "Add" buttons)
  const [qaPatientOpen, setQaPatientOpen] = useState(false);
  const [qaAppointmentOpen, setQaAppointmentOpen] = useState(false);
  const [qaTaskOpen, setQaTaskOpen] = useState(false);
  const [qaAdmissionOpen, setQaAdmissionOpen] = useState(false);

  const quickActions = {
    registerPatient: () => setQaPatientOpen(true),
    newAppointment: () => setQaAppointmentOpen(true),
    createTask: () => setQaTaskOpen(true),
    processAdmission: () => setQaAdmissionOpen(true),
  };

  const sharedViewProps = { searchQuery, setSearchQuery, onAddActivity: addActivity };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <StaffSidebar
        activeView={activeView}
        onNavigate={handleNavigate}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onOpenHelp={() => setHelpOpen(true)}
        onOpenProfile={() => setProfileOpen(true)}
        onLogout={handleLogout}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <StaffTopbar
          activeView={activeView}
          onOpenMobileNav={() => setMobileOpen(true)}
          alertsCount={alerts.length}
          onOpenAlerts={() => setAlertsOpen(true)}
          onOpenProfile={() => setProfileOpen(true)}
          searchQuery={['patients', 'appointments'].includes(activeView) ? searchQuery : undefined}
          onSearchChange={['patients', 'appointments'].includes(activeView) ? setSearchQuery : undefined}
        />

        <main className="flex-1 p-4 sm:p-6">
          {activeView === 'dashboard' && (
            <DashboardView
              patients={patients}
              appointments={appointments}
              opdQueue={opdQueue}
              admissions={admissions}
              tasks={tasks}
              alerts={alerts}
              activities={activities}
              onDismissAlert={dismissAlert}
              onNavigate={handleNavigate}
              quickActions={quickActions}
            />
          )}
          {activeView === 'patients' && (
            <PatientsView patients={patients} setPatients={setPatients} {...sharedViewProps} />
          )}
          {activeView === 'appointments' && (
            <AppointmentsView appointments={appointments} setAppointments={setAppointments} patients={patients} {...sharedViewProps} />
          )}
          {activeView === 'opd' && (
            <OPDView opdQueue={opdQueue} setOpdQueue={setOpdQueue} onAddActivity={addActivity} />
          )}
          {activeView === 'admissions' && (
            <AdmissionsView admissions={admissions} setAdmissions={setAdmissions} patients={patients} onAddActivity={addActivity} />
          )}
          {activeView === 'tasks' && (
            <TasksView tasks={tasks} setTasks={setTasks} onAddActivity={addActivity} />
          )}
          {activeView === 'departments' && <DepartmentsView />}
          {activeView === 'reports' && (
            <ReportsView patients={patients} appointments={appointments} opdQueue={opdQueue} admissions={admissions} tasks={tasks} />
          )}
        </main>
      </div>

      <StaffProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
      <StaffHelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      <StaffAlertsModal open={alertsOpen} onClose={() => setAlertsOpen(false)} alerts={alerts} onDismiss={dismissAlert} />

      <PatientFormModal
        open={qaPatientOpen}
        onClose={() => setQaPatientOpen(false)}
        onSubmit={(patient) => {
          setPatients((prev) => [patient, ...prev]);
          addActivity(`Patient ${patient.name} registered under ${patient.department}.`, 'registration');
          setQaPatientOpen(false);
        }}
      />
      <AppointmentFormModal
        open={qaAppointmentOpen}
        onClose={() => setQaAppointmentOpen(false)}
        patients={patients}
        onSubmit={(appointment) => {
          setAppointments((prev) => [appointment, ...prev]);
          addActivity(`New appointment created for ${appointment.patient} at ${appointment.time}.`, 'checkin');
          setQaAppointmentOpen(false);
        }}
      />
      <TaskFormModal
        open={qaTaskOpen}
        onClose={() => setQaTaskOpen(false)}
        onSubmit={(task) => {
          setTasks((prev) => [task, ...prev]);
          addActivity(`Task "${task.title}" created for ${task.department}.`, 'task');
          setQaTaskOpen(false);
        }}
      />
      <AdmissionFormModal
        open={qaAdmissionOpen}
        onClose={() => setQaAdmissionOpen(false)}
        patients={patients}
        onSubmit={(admission) => {
          setAdmissions((prev) => [admission, ...prev]);
          addActivity(`Admission created for ${admission.patient} — ${admission.room}.`, 'admission');
          setQaAdmissionOpen(false);
        }}
      />
    </div>
  );
};

export default StaffDashboard;
