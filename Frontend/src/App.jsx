import { BrowserRouter, Routes, Route } from 'react-router-dom'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import PatientDashboard from './pages/PatientDashboard'
import DoctorDashboard from './pages/DoctorDashboard'
import ReceptionistDashboard from './pages/ReceptionistDashboard'
import BookAppointmentPage from './pages/BookAppointmentPage'
import WritePrescriptionPage from './pages/WritePrescriptionPage'
import ProtectedRoute from './components/ProtectedRoute'
import UpdatePrescriptionPage from './pages/UpdatePrescriptionPage'
import VerifyEmail from './pages/VerifyEmail';
import PasswordResetRequest from './pages/PasswordResetRequest';
import PasswordResetConfirm from './pages/PasswordResetConfirm';
import PaymentSuccess from './pages/PaymentSuccess';

function App() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/verify-email/:uid/:token" element={<VerifyEmail />} />
                <Route path="/password-reset-request" element={<PasswordResetRequest />} />
                <Route path="/password-reset-confirm/:uid/:token" element={<PasswordResetConfirm />} />
                <Route
                    path="/patient-dashboard"
                    element={
                        <ProtectedRoute allowedRole="patient">
                            <PatientDashboard />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/doctor-dashboard"
                    element={
                        <ProtectedRoute allowedRole="doctor">
                            <DoctorDashboard />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/receptionist-dashboard"
                    element={
                        <ProtectedRoute allowedRole="receptionist">
                            <ReceptionistDashboard />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/book-appointment"
                    element={
                        <ProtectedRoute allowedRole="patient">
                            <BookAppointmentPage />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/write-prescription/:appointmentId"
                    element={
                        <ProtectedRoute allowedRole="doctor">
                            <WritePrescriptionPage />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/write-prescription-walkin/:patientId"
                    element={
                        <ProtectedRoute allowedRole="doctor">
                            <WritePrescriptionPage />
                        </ProtectedRoute>
                    }
                />

                <Route 
                    path="/update-prescription/:prescriptionId" 
                    element={
                        <ProtectedRoute allowedRole="doctor">
                            <UpdatePrescriptionPage />
                        </ProtectedRoute>
                    } 
                />
                {/* Payment Success Route */}
                <Route
                    path="/payment/success"
                    element={
                        <ProtectedRoute allowedRole="patient">
                            <PaymentSuccess />
                        </ProtectedRoute>
                    }
                />
            </Routes>
        </BrowserRouter>
    )
}

export default App