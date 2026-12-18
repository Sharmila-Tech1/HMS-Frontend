// Fictional demo data for the Staff Operations portal. No real patient/employee data.

export const STAFF_PROFILE = {
  name: 'Ananya Sharma',
  role: 'Hospital Operations Staff',
  employeeId: 'ST-1042',
  department: 'Administration & Operations',
  shift: '08:00 AM - 04:00 PM',
  email: 'ananya.sharma@lunarhospitals.demo',
  phone: '+91 98765 43210',
};

export const DEPARTMENT_NAMES = [
  'OPD',
  'Emergency',
  'Cardiology',
  'Radiology',
  'Laboratory',
  'Pharmacy',
  'IPD',
  'Billing',
  'Nursing',
];

export const DOCTORS = [
  { id: 'DR-01', name: 'Dr. Rohan Mehta', department: 'Cardiology' },
  { id: 'DR-02', name: 'Dr. Kavita Rao', department: 'OPD' },
  { id: 'DR-03', name: 'Dr. Imran Sheikh', department: 'Emergency' },
  { id: 'DR-04', name: 'Dr. Priya Nair', department: 'Radiology' },
  { id: 'DR-05', name: 'Dr. Arjun Verma', department: 'Laboratory' },
  { id: 'DR-06', name: 'Dr. Sneha Kulkarni', department: 'IPD' },
];

export const VISIT_TYPES = ['New Patient', 'Follow-up', 'Emergency', 'Routine Checkup'];

export const APPOINTMENT_STATUSES = ['Waiting', 'Checked In', 'In Consultation', 'Completed', 'Cancelled'];
export const OPD_STATUSES = ['Waiting', 'Checked In', 'In Consultation', 'Completed'];
export const ADMISSION_STATUSES = ['Pending', 'Admitted', 'Discharge Pending', 'Discharged'];
export const TASK_STATUSES = ['Pending', 'In Progress', 'Completed', 'Overdue'];
export const TASK_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];

export const INITIAL_PATIENTS = [
  { id: 'PT-1001', name: 'Ramesh Iyer', age: 54, gender: 'Male', phone: '9876500001', department: 'Cardiology', visitType: 'Follow-up', doctor: 'Dr. Rohan Mehta', status: 'Checked In', lastVisit: '2026-09-18' },
  { id: 'PT-1002', name: 'Sunita Deshmukh', age: 32, gender: 'Female', phone: '9876500002', department: 'OPD', visitType: 'New Patient', doctor: 'Dr. Kavita Rao', status: 'Waiting', lastVisit: '2026-09-22' },
  { id: 'PT-1003', name: 'Arvind Kumar', age: 45, gender: 'Male', phone: '9876500003', department: 'Emergency', visitType: 'Emergency', doctor: 'Dr. Imran Sheikh', status: 'In Consultation', lastVisit: '2026-09-22' },
  { id: 'PT-1004', name: 'Meena Pillai', age: 61, gender: 'Female', phone: '9876500004', department: 'Radiology', visitType: 'Routine Checkup', doctor: 'Dr. Priya Nair', status: 'Completed', lastVisit: '2026-09-20' },
  { id: 'PT-1005', name: 'Faisal Ahmed', age: 29, gender: 'Male', phone: '9876500005', department: 'Laboratory', visitType: 'Routine Checkup', doctor: 'Dr. Arjun Verma', status: 'Waiting', lastVisit: '2026-09-22' },
  { id: 'PT-1006', name: 'Lakshmi Narayanan', age: 70, gender: 'Female', phone: '9876500006', department: 'IPD', visitType: 'Follow-up', doctor: 'Dr. Sneha Kulkarni', status: 'Checked In', lastVisit: '2026-09-21' },
  { id: 'PT-1007', name: 'Vikram Singh', age: 38, gender: 'Male', phone: '9876500007', department: 'OPD', visitType: 'New Patient', doctor: 'Dr. Kavita Rao', status: 'Completed', lastVisit: '2026-09-19' },
  { id: 'PT-1008', name: 'Anjali Gupta', age: 26, gender: 'Female', phone: '9876500008', department: 'Cardiology', visitType: 'Follow-up', doctor: 'Dr. Rohan Mehta', status: 'Waiting', lastVisit: '2026-09-22' },
  { id: 'PT-1009', name: 'Suresh Reddy', age: 49, gender: 'Male', phone: '9876500009', department: 'Emergency', visitType: 'Emergency', doctor: 'Dr. Imran Sheikh', status: 'Checked In', lastVisit: '2026-09-22' },
  { id: 'PT-1010', name: 'Divya Krishnan', age: 34, gender: 'Female', phone: '9876500010', department: 'Radiology', visitType: 'Routine Checkup', doctor: 'Dr. Priya Nair', status: 'Waiting', lastVisit: '2026-09-22' },
  { id: 'PT-1011', name: 'Manoj Tiwari', age: 58, gender: 'Male', phone: '9876500011', department: 'IPD', visitType: 'Follow-up', doctor: 'Dr. Sneha Kulkarni', status: 'In Consultation', lastVisit: '2026-09-22' },
  { id: 'PT-1012', name: 'Pooja Malhotra', age: 41, gender: 'Female', phone: '9876500012', department: 'Laboratory', visitType: 'Routine Checkup', doctor: 'Dr. Arjun Verma', status: 'Completed', lastVisit: '2026-09-17' },
];

export const INITIAL_APPOINTMENTS = [
  { id: 'AP-2001', time: '09:00 AM', patient: 'Ramesh Iyer', patientId: 'PT-1001', department: 'Cardiology', doctor: 'Dr. Rohan Mehta', visitType: 'Follow-up', status: 'Checked In' },
  { id: 'AP-2002', time: '09:30 AM', patient: 'Sunita Deshmukh', patientId: 'PT-1002', department: 'OPD', doctor: 'Dr. Kavita Rao', visitType: 'New Patient', status: 'Waiting' },
  { id: 'AP-2003', time: '10:00 AM', patient: 'Arvind Kumar', patientId: 'PT-1003', department: 'Emergency', doctor: 'Dr. Imran Sheikh', visitType: 'Emergency', status: 'In Consultation' },
  { id: 'AP-2004', time: '10:15 AM', patient: 'Meena Pillai', patientId: 'PT-1004', department: 'Radiology', doctor: 'Dr. Priya Nair', visitType: 'Routine Checkup', status: 'Completed' },
  { id: 'AP-2005', time: '10:45 AM', patient: 'Faisal Ahmed', patientId: 'PT-1005', department: 'Laboratory', doctor: 'Dr. Arjun Verma', visitType: 'Routine Checkup', status: 'Waiting' },
  { id: 'AP-2006', time: '11:00 AM', patient: 'Lakshmi Narayanan', patientId: 'PT-1006', department: 'IPD', doctor: 'Dr. Sneha Kulkarni', visitType: 'Follow-up', status: 'Checked In' },
  { id: 'AP-2007', time: '11:30 AM', patient: 'Vikram Singh', patientId: 'PT-1007', department: 'OPD', doctor: 'Dr. Kavita Rao', visitType: 'New Patient', status: 'Cancelled' },
  { id: 'AP-2008', time: '12:00 PM', patient: 'Anjali Gupta', patientId: 'PT-1008', department: 'Cardiology', doctor: 'Dr. Rohan Mehta', visitType: 'Follow-up', status: 'Waiting' },
  { id: 'AP-2009', time: '12:30 PM', patient: 'Suresh Reddy', patientId: 'PT-1009', department: 'Emergency', doctor: 'Dr. Imran Sheikh', visitType: 'Emergency', status: 'Checked In' },
  { id: 'AP-2010', time: '01:15 PM', patient: 'Divya Krishnan', patientId: 'PT-1010', department: 'Radiology', doctor: 'Dr. Priya Nair', visitType: 'Routine Checkup', status: 'Waiting' },
];

export const INITIAL_OPD_QUEUE = [
  { id: 'OPD-01', token: 'T-101', patient: 'Sunita Deshmukh', department: 'OPD', doctor: 'Dr. Kavita Rao', arrivalTime: '09:10 AM', waitTime: '12 min', status: 'Waiting' },
  { id: 'OPD-02', token: 'T-102', patient: 'Faisal Ahmed', department: 'Laboratory', doctor: 'Dr. Arjun Verma', arrivalTime: '09:20 AM', waitTime: '25 min', status: 'Waiting' },
  { id: 'OPD-03', token: 'T-103', patient: 'Ramesh Iyer', department: 'Cardiology', doctor: 'Dr. Rohan Mehta', arrivalTime: '08:55 AM', waitTime: '5 min', status: 'Checked In' },
  { id: 'OPD-04', token: 'T-104', patient: 'Arvind Kumar', department: 'Emergency', doctor: 'Dr. Imran Sheikh', arrivalTime: '09:00 AM', waitTime: '—', status: 'In Consultation' },
  { id: 'OPD-05', token: 'T-105', patient: 'Meena Pillai', department: 'Radiology', doctor: 'Dr. Priya Nair', arrivalTime: '08:40 AM', waitTime: '—', status: 'Completed' },
  { id: 'OPD-06', token: 'T-106', patient: 'Divya Krishnan', department: 'Radiology', doctor: 'Dr. Priya Nair', arrivalTime: '09:30 AM', waitTime: '30 min', status: 'Waiting' },
];

export const INITIAL_ADMISSIONS = [
  { id: 'AD-3001', patient: 'Lakshmi Narayanan', ward: 'General Ward B', room: 'B-204', department: 'IPD', doctor: 'Dr. Sneha Kulkarni', admissionDate: '2026-09-20', status: 'Admitted' },
  { id: 'AD-3002', patient: 'Manoj Tiwari', ward: 'ICU', room: 'ICU-03', department: 'Cardiology', doctor: 'Dr. Rohan Mehta', admissionDate: '2026-09-21', status: 'Admitted' },
  { id: 'AD-3003', patient: 'Arvind Kumar', ward: 'Emergency Bay', room: 'EB-02', department: 'Emergency', doctor: 'Dr. Imran Sheikh', admissionDate: '2026-09-22', status: 'Pending' },
  { id: 'AD-3004', patient: 'Pooja Malhotra', ward: 'General Ward A', room: 'A-108', department: 'Laboratory', doctor: 'Dr. Arjun Verma', admissionDate: '2026-09-17', status: 'Discharge Pending' },
  { id: 'AD-3005', patient: 'Vikram Singh', ward: 'General Ward A', room: 'A-112', department: 'OPD', doctor: 'Dr. Kavita Rao', admissionDate: '2026-09-15', status: 'Discharged' },
];

export const INITIAL_TASKS = [
  { id: 'TK-4001', title: 'Restock IV fluids in Ward B', description: 'Coordinate with pharmacy to restock IV fluids before evening shift.', department: 'IPD', priority: 'High', dueTime: 'Today, 04:00 PM', assignedStaff: 'Ananya Sharma', status: 'Pending' },
  { id: 'TK-4002', title: 'Prepare discharge summary for AD-3004', description: 'Compile discharge documents for Pooja Malhotra.', department: 'Laboratory', priority: 'Medium', dueTime: 'Today, 02:00 PM', assignedStaff: 'Ananya Sharma', status: 'In Progress' },
  { id: 'TK-4003', title: 'Sanitize OPD waiting area', description: 'Routine sanitation of OPD waiting lounge.', department: 'OPD', priority: 'Low', dueTime: 'Today, 11:00 AM', assignedStaff: 'Ravi Kumar', status: 'Completed' },
  { id: 'TK-4004', title: 'Escalate lab report delay', description: 'Lab reports for Emergency Bay pending beyond SLA.', department: 'Laboratory', priority: 'Urgent', dueTime: 'Today, 10:00 AM', assignedStaff: 'Ananya Sharma', status: 'Overdue' },
  { id: 'TK-4005', title: 'Bed assignment for AD-3003', description: 'Assign a bed for pending Emergency admission.', department: 'Emergency', priority: 'High', dueTime: 'Today, 01:00 PM', assignedStaff: 'Neha Joshi', status: 'Pending' },
  { id: 'TK-4006', title: 'Update department roster', description: 'Update Cardiology weekly duty roster.', department: 'Cardiology', priority: 'Low', dueTime: 'Tomorrow, 09:00 AM', assignedStaff: 'Ananya Sharma', status: 'Pending' },
];

export const INITIAL_ALERTS = [
  { id: 'AL-01', severity: 'critical', message: 'Emergency queue is high — 4 patients waiting over 20 minutes.', time: '10 min ago' },
  { id: 'AL-02', severity: 'warning', message: 'Admission AD-3003 pending bed assignment.', time: '25 min ago' },
  { id: 'AL-03', severity: 'warning', message: 'Discharge documents pending for AD-3004.', time: '1 hr ago' },
  { id: 'AL-04', severity: 'info', message: 'Lab report ready for Faisal Ahmed (PT-1005).', time: '2 hr ago' },
  { id: 'AL-05', severity: 'critical', message: 'Overdue staff task: Escalate lab report delay.', time: '3 hr ago' },
];

export const INITIAL_ACTIVITIES = [
  { id: 'AC-01', type: 'registration', message: 'Patient Sunita Deshmukh registered under OPD.', time: '5 min ago' },
  { id: 'AC-02', type: 'checkin', message: 'Ramesh Iyer checked in for Cardiology appointment.', time: '18 min ago' },
  { id: 'AC-03', type: 'admission', message: 'Admission created for Manoj Tiwari — ICU-03.', time: '40 min ago' },
  { id: 'AC-04', type: 'discharge', message: 'Discharge processed for Vikram Singh.', time: '1 hr ago' },
  { id: 'AC-05', type: 'task', message: 'Task "Sanitize OPD waiting area" completed.', time: '1.5 hr ago' },
  { id: 'AC-06', type: 'report', message: 'Daily Operations report generated.', time: '2 hr ago' },
];

export const DEPARTMENT_OVERVIEW = [
  { id: 'DEP-OPD', name: 'OPD', todayPatients: 42, currentActivity: 'High footfall — 9 in queue', pendingTasks: 3, assignedStaff: 6, status: 'Busy' },
  { id: 'DEP-ER', name: 'Emergency', todayPatients: 11, currentActivity: '2 critical cases in bay', pendingTasks: 2, assignedStaff: 5, status: 'Critical' },
  { id: 'DEP-CARD', name: 'Cardiology', todayPatients: 18, currentActivity: 'Normal consultation flow', pendingTasks: 1, assignedStaff: 4, status: 'Normal' },
  { id: 'DEP-RAD', name: 'Radiology', todayPatients: 14, currentActivity: 'Scanner 2 under maintenance', pendingTasks: 1, assignedStaff: 3, status: 'Busy' },
  { id: 'DEP-LAB', name: 'Laboratory', todayPatients: 27, currentActivity: 'Sample backlog clearing', pendingTasks: 2, assignedStaff: 5, status: 'Busy' },
  { id: 'DEP-PHARM', name: 'Pharmacy', todayPatients: 35, currentActivity: 'Normal dispensing flow', pendingTasks: 0, assignedStaff: 4, status: 'Normal' },
  { id: 'DEP-IPD', name: 'IPD', todayPatients: 9, currentActivity: '2 discharges pending', pendingTasks: 2, assignedStaff: 8, status: 'Normal' },
  { id: 'DEP-BILL', name: 'Billing', todayPatients: 31, currentActivity: 'Normal operations', pendingTasks: 0, assignedStaff: 3, status: 'Normal' },
  { id: 'DEP-NURSE', name: 'Nursing', todayPatients: 0, currentActivity: 'Shift handover at 04:00 PM', pendingTasks: 1, assignedStaff: 14, status: 'Normal' },
];

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}
