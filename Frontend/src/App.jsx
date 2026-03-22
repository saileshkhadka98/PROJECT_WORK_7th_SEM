import { BrowserRouter, Routes, Route } from 'react-router-dom'
import LandingPage from './pages/LandingPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import PatientDashboard from './pages/PatientDashboard'
import DoctorDashboard from './pages/DoctorDashboard'
import ReceptionistDashboard from './pages/ReceptionistDashboard'
import BookAppointmentPage from './pages/BookAppointmentPage'
import WritePrescriptionPage from './pages/WritePrescriptionPage'

function App() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/patient-dashboard" element={<PatientDashboard />} />
                <Route path="/doctor-dashboard" element={<DoctorDashboard />} />
                <Route path="/receptionist-dashboard" element={<ReceptionistDashboard />} />
                <Route path="/book-appointment" element={<BookAppointmentPage />}/>
                <Route path="/write-prescription/:appointmentId" element={<WritePrescriptionPage />}/>
            </Routes>
        </BrowserRouter>
    )
}

export default App