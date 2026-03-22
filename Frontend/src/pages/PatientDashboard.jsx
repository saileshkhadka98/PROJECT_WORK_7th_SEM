import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import API from '../services/api'

function PatientDashboard() {
    const navigate = useNavigate()
    const username = localStorage.getItem('username')
    const [token, setToken] = useState(null)
    const [appointments, setAppointments] = useState([])
    const [prescriptions, setPrescriptions] = useState([])
    const [loading, setLoading] = useState(true)
    const [activeTab, setActiveTab] = useState('appointments')
    const [profile, setProfile] = useState(null)
    const [showProfile, setShowProfile] = useState(false)
    const profileRef = useRef(null)

    useEffect(() => {
        fetchData()
    }, [])

    useEffect(() => {
         const interval = setInterval(() => {
             fetchData()
         }, 10000)
         return () => clearInterval(interval)
    }, [])

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (profileRef.current && !profileRef.current.contains(e.target)) {
                setShowProfile(false)
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        return () => document.removeEventListener('mousedown', handleClickOutside)
    }, [])

    const fetchData = async () => {
        try {
            const tokenRes = await API.get('/queues/my-token/')
            if (tokenRes.data.token_number) setToken(tokenRes.data)
        } catch (err) { console.error(err) }
        try {
            const aptRes = await API.get('/appointments/patient-appointments/')
            setAppointments(aptRes.data)
        } catch (err) { console.error(err) }
        try {
            const presRes = await API.get('/medical/patient-prescriptions/')
            setPrescriptions(presRes.data)
        } catch (err) { console.error(err) }
        try {
            const profileRes = await API.get('/auth/me/')
            setProfile(profileRes.data)
        } catch (err) { console.error(err) }
        setLoading(false)
    }

    const handleLogout = () => {
        localStorage.clear()
        navigate('/login')
    }

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-blue-800 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-600">Loading your dashboard...</p>
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-gray-50 flex">

            {/* Sidebar */}
            <div className="w-64 bg-blue-900 text-white flex flex-col min-h-screen fixed">
                <div className="p-6 border-b border-blue-700">
                    <h1 className="text-xl font-bold">Smart Clinic</h1>
                    <p className="text-blue-300 text-sm mt-1">Patient Portal</p>
                </div>

                <nav className="flex-1 p-4 space-y-2">
                    <button
                        onClick={() => setActiveTab('appointments')}
                        className={`w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 ${activeTab === 'appointments' ? 'bg-blue-700 text-white' : 'text-blue-300 hover:bg-blue-800'}`}
                    >
                        🗓️ Appointments
                    </button>
                    <button
                        onClick={() => setActiveTab('prescriptions')}
                        className={`w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 ${activeTab === 'prescriptions' ? 'bg-blue-700 text-white' : 'text-blue-300 hover:bg-blue-800'}`}
                    >
                        💊 Prescriptions
                    </button>
                    <button
                        onClick={() => setActiveTab('queue')}
                        className={`w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 ${activeTab === 'queue' ? 'bg-blue-700 text-white' : 'text-blue-300 hover:bg-blue-800'}`}
                    >
                        🎫 My Queue Token
                    </button>
                    <button
                        onClick={() => navigate('/book-appointment')}
                        className="w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 bg-green-700 text-white hover:bg-green-800 mt-4"
                    >
                        ➕ Book Appointment
                    </button>
                </nav>

                {/* Profile Button */}
                <div className="p-4 border-t border-blue-700 relative" ref={profileRef}>
                    {showProfile && (
                        <div className="absolute bottom-20 left-4 right-4 bg-white rounded-xl shadow-xl overflow-hidden z-50">
                            <div className="bg-blue-800 p-4 flex items-center gap-3">
                                <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-xl">
                                    {username ? username[0].toUpperCase() : 'U'}
                                </div>
                                <div>
                                    <p className="text-white font-bold text-sm">{profile?.username}</p>
                                    <p className="text-blue-300 text-xs capitalize">{profile?.role}</p>
                                </div>
                            </div>
                            <div className="p-3 space-y-2">
                                <div className="flex items-center gap-2 text-gray-600 text-sm">
                                    <span>📧</span>
                                    <span className="truncate">{profile?.email}</span>
                                </div>
                                <div className="flex items-center gap-2 text-gray-600 text-sm">
                                    <span>👤</span>
                                    <span className="capitalize">{profile?.role}</span>
                                </div>
                            </div>
                            <div className="border-t border-gray-100 p-2">
                                <button
                                    onClick={handleLogout}
                                    className="w-full text-left px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg transition text-sm font-semibold flex items-center gap-2"
                                >
                                    🚪 Logout
                                </button>
                            </div>
                        </div>
                    )}
                    <button
                        onClick={() => setShowProfile(!showProfile)}
                        className="w-full flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-blue-800 transition"
                    >
                        <div className="w-9 h-9 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
                            {username ? username[0].toUpperCase() : 'U'}
                        </div>
                        <div className="text-left overflow-hidden">
                            <p className="text-white font-semibold text-sm truncate">{username}</p>
                            <p className="text-blue-300 text-xs">Patient</p>
                        </div>
                    </button>
                </div>
            </div>

            {/* Main Content */}
            <div className="ml-64 flex-1 p-8">

                {/* Header */}
                <div className="mb-8">
                    <h2 className="text-2xl font-bold text-gray-800">
                        Welcome back, {username}! 👋
                    </h2>
                    <p className="text-gray-500 mt-1">
                        Here's your health summary
                    </p>
                </div>

                {/* Stats Cards */}
                <div className="grid grid-cols-3 gap-6 mb-8">
                    <div className="bg-blue-50 rounded-xl shadow-sm p-6 border-l-4 border-blue-500">
                        <div className="flex justify-between items-center">
                            <div>
                                <p className="text-gray-500 text-sm">Total Appointments</p>
                                <p className="text-3xl font-bold text-blue-800 mt-1">
                                    {appointments.length}
                                </p>
                            </div>
                            <span className="text-4xl">🗓️</span>
                        </div>
                    </div>
                    <div className="bg-green-50 rounded-xl shadow-sm p-6 border-l-4 border-green-500">
                        <div className="flex justify-between items-center">
                            <div>
                                <p className="text-gray-500 text-sm">Prescriptions</p>
                                <p className="text-3xl font-bold text-green-800 mt-1">
                                    {prescriptions.length}
                                </p>
                            </div>
                            <span className="text-4xl">💊</span>
                        </div>
                    </div>
                    <div className="bg-purple-50 rounded-xl shadow-sm p-6 border-l-4 border-purple-500">
                        <div className="flex justify-between items-center">
                            <div>
                                <p className="text-gray-500 text-sm">Queue Status</p>
                                <p className="text-3xl font-bold text-purple-800 mt-1">
                                    {token ? token.status : 'None'}
                                </p>
                            </div>
                            <span className="text-4xl">🎫</span>
                        </div>
                    </div>
                </div>

                {/* Active Token Banner */}
                {token && (
                    <div className="bg-gradient-to-r from-blue-800 to-blue-600 text-white rounded-xl p-6 mb-8 shadow-md">
                        <h3 className="text-lg font-bold mb-4">
                            🎫 Active Queue Token
                        </h3>
                        <div className="grid grid-cols-3 gap-4">
                            <div className="bg-blue-700 rounded-lg p-4 text-center">
                                <p className="text-blue-200 text-xs mb-1">Token Number</p>
                                <p className="text-3xl font-bold">{token.token_number}</p>
                            </div>
                            <div className="bg-blue-700 rounded-lg p-4 text-center">
                                <p className="text-blue-200 text-xs mb-1">Status</p>
                                <p className="text-2xl font-bold capitalize">{token.status}</p>
                            </div>
                            <div className="bg-blue-700 rounded-lg p-4 text-center">
                                <p className="text-blue-200 text-xs mb-1">Est. Wait Time</p>
                                <p className="text-2xl font-bold">{token.ect_minutes} mins</p>
                            </div>
                        </div>
                    </div>
                )}

                {/* Appointments Tab */}
                {activeTab === 'appointments' && (
                    <div className="bg-white rounded-xl shadow-sm p-6">
                        <h3 className="text-lg font-bold text-gray-800 mb-6">
                            My Appointments
                        </h3>
                        {appointments.length === 0 ? (
                            <div className="text-center py-12">
                                <p className="text-6xl mb-4">📅</p>
                                <p className="text-gray-500 text-lg font-semibold">
                                    No appointments yet
                                </p>
                                <p className="text-gray-400 text-sm mt-2">
                                    Click "Book Appointment" from the sidebar
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {appointments.map((apt) => (
                                    <div key={apt.id} className={`rounded-xl p-4 hover:shadow-md transition border-l-4
                                        ${apt.status === 'confirmed' ? 'border-green-500 bg-green-50' : ''}
                                        ${apt.status === 'pending' ? 'border-yellow-500 bg-yellow-50' : ''}
                                        ${apt.status === 'cancelled' ? 'border-red-500 bg-red-50' : ''}
                                        ${apt.status === 'completed' ? 'border-blue-500 bg-blue-50' : ''}
                                    `}>
                                        <div className="flex justify-between items-center">
                                            <div>
                                                <p className="font-semibold text-gray-800">
                                                    Appointment #{apt.id}
                                                </p>
                                                <p className="text-gray-500 text-sm mt-1">
                                                    🩺 {apt.doctor_name}
                                                </p>
                                                <p className="text-gray-500 text-sm">
                                                    🤒 {apt.symptoms || 'No symptoms noted'}
                                                </p>
                                                <p className="text-gray-500 text-sm">
                                                    📅 {new Date(apt.created_at).toLocaleDateString()}
                                                </p>
                                            </div>
                                            <span className={`px-4 py-1 rounded-full text-sm font-semibold
                                                ${apt.status === 'confirmed' ? 'bg-green-100 text-green-700' : ''}
                                                ${apt.status === 'pending' ? 'bg-yellow-100 text-yellow-700' : ''}
                                                ${apt.status === 'cancelled' ? 'bg-red-100 text-red-700' : ''}
                                                ${apt.status === 'completed' ? 'bg-blue-100 text-blue-700' : ''}
                                            `}>
                                                {apt.status}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* Prescriptions Tab */}
                {activeTab === 'prescriptions' && (
                    <div className="bg-white rounded-xl shadow-sm p-6">
                        <h3 className="text-lg font-bold text-gray-800 mb-6">
                            My Prescriptions
                        </h3>
                        {prescriptions.length === 0 ? (
                            <div className="text-center py-12">
                                <p className="text-6xl mb-4">💊</p>
                                <p className="text-gray-500 text-lg font-semibold">
                                    No prescriptions yet
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {prescriptions.map((presc) => (
                                    <div key={presc.id} className="border border-gray-100 rounded-xl p-4 hover:shadow-md transition">
                                        <div className="flex justify-between items-start">
                                            <div className="flex-1">
                                                <p className="font-semibold text-gray-800">
                                                    {presc.diagnosis}
                                                </p>
                                                <p className="text-gray-500 text-sm mt-1">
                                                    {presc.instructions}
                                                </p>
                                                <div className="mt-3 space-y-1">
                                                    {presc.medicines.map((med, index) => (
                                                        <div key={index} className="bg-blue-50 rounded-lg px-3 py-2 text-sm text-blue-800">
                                                            💊 {med.name} {med.dosage} — {med.frequency} for {med.duration}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                            <div className="ml-4 text-right">
                                                <p className="text-xs text-gray-400">Follow-up</p>
                                                <p className="text-sm font-semibold text-gray-700">
                                                    {presc.follow_up_date || 'None'}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* Queue Token Tab */}
                {activeTab === 'queue' && (
                    <div className="bg-white rounded-xl shadow-sm p-6">
                        <h3 className="text-lg font-bold text-gray-800 mb-6">
                            My Queue Token
                        </h3>
                        {token ? (
                            <div className="text-center py-8">
                                <div className="bg-blue-50 rounded-xl p-8 max-w-sm mx-auto">
                                    <p className="text-blue-800 font-bold text-6xl mb-4">
                                        {token.token_number}
                                    </p>
                                    <p className="text-gray-600 mb-2">
                                        Status: <span className="font-semibold capitalize">{token.status}</span>
                                    </p>
                                    <p className="text-gray-600">
                                        Est. Wait: <span className="font-semibold text-blue-800">{token.ect_minutes} minutes</span>
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <div className="text-center py-12">
                                <p className="text-6xl mb-4">🎫</p>
                                <p className="text-gray-500 text-lg font-semibold">
                                    No active token in queue
                                </p>
                            </div>
                        )}
                    </div>
                )}

            </div>
        </div>
    )
}

export default PatientDashboard
