import React from 'react';
import { useNavigate } from 'react-router-dom';
import { PatientProvider } from '../context/PatientContext';
import PatientRegister from '../components/PatientRegister';

const PatientRegisterPage = () => {
  const navigate = useNavigate();

  return (
    <PatientProvider>
      <div className="min-h-screen bg-[#F0FDF4]/30 flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
        <PatientRegister onClose={() => navigate('/login')} />
      </div>
    </PatientProvider>
  );
};

export default PatientRegisterPage;
