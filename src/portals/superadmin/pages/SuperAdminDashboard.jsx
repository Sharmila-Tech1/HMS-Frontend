import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { HMSProvider, useHMS } from '../context/HMSContext.jsx';
import { Header } from '../components/Header.jsx';
import { Sidebar } from '../components/Sidebar.jsx';
import { DashboardOverview } from '../components/DashboardOverview.jsx';
import { PatientManagementView } from '../components/PatientManagementView.jsx';
import { DoctorManagementView } from '../components/DoctorManagementView.jsx';
import { RolesManagementView } from '../components/RolesManagementView.jsx';
import { UserManagementView } from '../components/UserManagementView.jsx';
import { WardBedManagementView } from '../components/WardBedManagementView.jsx';
import { AppointmentsView } from '../components/AppointmentsView.jsx';
import { PharmacyView } from '../components/PharmacyView.jsx';
import { AuditLogsView } from '../components/AuditLogsView.jsx';
import { ModulePlaceholder } from '../components/ModulePlaceholder.jsx';
import { PatientRegistrationModal } from '../components/PatientRegistrationModal.jsx';
import { DoctorRegistrationModal } from '../components/DoctorRegistrationModal.jsx';
import { PharmacistRegistrationModal } from '../components/PharmacistRegistrationModal.jsx';
import { PharmacistDetailModal } from '../components/PharmacistDetailModal.jsx';
import { PatientDetailModal } from '../components/PatientDetailModal.jsx';
import { PatientEditModal } from '../components/PatientEditModal.jsx';
import { DoctorDetailModal } from '../components/DoctorDetailModal.jsx';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { ErrorBoundary } from '../../../components/common/ErrorBoundary.jsx';

const SuperAdminDashboardContent = () => {
  const {
    activeModule,
    toast,
    dismissToast,
    selectedPharmacistForDetail,
    setSelectedPharmacistForDetail,
    patientToEdit,
    setPatientToEdit
  } = useHMS();
  const navigate = useNavigate();

  useEffect(() => {
    const token = sessionStorage.getItem('authToken');
    const raw = sessionStorage.getItem('authUser');
    let userRole = null;
    try {
      const parsed = raw ? JSON.parse(raw) : null;
      userRole = String(parsed?.role || parsed?.roleName || '')
        .toLowerCase()
        .replace(/[\s-]+/g, '_');
    } catch { }

    if (!token) {
      navigate('/login', { replace: true });
    } else if (userRole && userRole !== 'super_admin' && userRole !== 'superadmin') {
      navigate(`/portal/${userRole}`, { replace: true });
    }
  }, [navigate]);

  const renderActiveModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return <DashboardOverview />;
      case 'users':
        return <UserManagementView />;
      case 'patients':
        return <PatientManagementView />;
      case 'doctors':
        return <DoctorManagementView />;
      case 'roles':
        return <RolesManagementView />;
      case 'beds':
        return <WardBedManagementView />;
      case 'appointments':
        return <AppointmentsView />;
      case 'pharmacy':
        return <PharmacyView />;
      case 'audit':
        return <AuditLogsView />;
      default:
        return <ModulePlaceholder title={`Module: ${activeModule}`} />;
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-100 text-slate-900">
      {/* Super Admin Navigation Sidebar */}
      <Sidebar />

      {/* Main Workspace Frame */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Top Header */}
        <Header />

        {/* Scrollable Viewport Canvas */}
        <main
          data-scroll-container="superadmin"
          className="flex-1 overflow-y-auto p-3 sm:p-5 md:p-6 lg:p-8 min-w-0"
        >
          <div className="max-w-7xl mx-auto space-y-4 sm:space-y-6 min-w-0 w-full">
            <ErrorBoundary key={activeModule}>
              {renderActiveModule()}
            </ErrorBoundary>
          </div>
        </main>
      </div>

      {/* Primary Modals */}
      <PatientRegistrationModal />
      <DoctorRegistrationModal />
      <PharmacistRegistrationModal />
      <PharmacistDetailModal
        isOpen={Boolean(selectedPharmacistForDetail)}
        onClose={() => setSelectedPharmacistForDetail(null)}
        pharmacist={selectedPharmacistForDetail}
      />
      <PatientDetailModal onOpenEdit={setPatientToEdit} />
      <DoctorDetailModal />
      {patientToEdit && (
        <PatientEditModal
          patient={patientToEdit}
          onClose={() => setPatientToEdit(null)}
        />
      )}

      {/* Toast Alert Feedback */}
      {toast && (
        <div className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-50 animate-in fade-in slide-in-from-bottom-5 duration-200 max-w-[calc(100vw-1.5rem)] sm:max-w-md">
          <div className="flex items-start gap-3 p-3.5 sm:p-4 bg-slate-900 text-white rounded-xl shadow-2xl border border-slate-800">
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            ) : toast.type === 'warning' ? (
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            ) : (
              <Info className="w-5 h-5 text-teal-400 shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <h4 className="text-xs font-bold text-white">{toast.title}</h4>
              <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">{toast.message}</p>
            </div>
            <button
              onClick={dismissToast}
              className="p-1 text-slate-400 hover:text-white rounded-md transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const SuperAdminDashboard = () => {
  return (
    <HMSProvider>
      <SuperAdminDashboardContent />
    </HMSProvider>
  );
};

export default SuperAdminDashboard;
