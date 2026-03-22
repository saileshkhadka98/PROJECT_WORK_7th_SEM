import { Navigate } from 'react-router-dom'

function ProtectedRoute({ children, allowedRole }) {
    const token = localStorage.getItem('token')
    const role = localStorage.getItem('role')

    if (!token) {
        return <Navigate to="/login" />
    }

    if (allowedRole && role !== allowedRole) {
        if (role === 'patient') return <Navigate to="/patient-dashboard" />
        if (role === 'doctor') return <Navigate to="/doctor-dashboard" />
        if (role === 'receptionist') return <Navigate to="/receptionist-dashboard" />
        return <Navigate to="/login" />
    }

    return children
}

export default ProtectedRoute