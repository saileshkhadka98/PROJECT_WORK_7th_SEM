import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import API from '../services/api'
import useQueueSocket from '../services/useQueueSocket'

function ReceptionistDashboard() {
    const navigate = useNavigate()
    const username = localStorage.getItem('username')

    const [doctors, setDoctors] = useState([])
    const [selectedDoctor, setSelectedDoctor] = useState(null)
    const [loading, setLoading] = useState(true)
    const [activeTab, setActiveTab] = useState('queue')
    const [profile, setProfile] = useState(null)
    const [showProfile, setShowProfile] = useState(false)
    const [showIssueToken, setShowIssueToken] = useState(false)

    const [tokenForm, setTokenForm] = useState({
        guest_name: '',
        doctor: '',
        urgency: 'normal',
    })

    const [patientSearch, setPatientSearch] = useState('')
    const [patientId, setPatientId] = useState(null)
    const [searchMessage, setSearchMessage] = useState('')
    const [message, setMessage] = useState('')

    const profileRef = useRef(null)
    const selectedDoctorRef = useRef(null)

    const { queueData, connected } = useQueueSocket(selectedDoctor?.id)

    useEffect(() => {
        fetchData()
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
            const doctorRes = await API.get('/auth/doctors-list/')
            setDoctors(doctorRes.data)

            if (doctorRes.data.length > 0) {
                const first = doctorRes.data[0]
                setSelectedDoctor(first)
                selectedDoctorRef.current = first

                setTokenForm((prev) => ({
                    ...prev,
                    doctor: String(first.id),
                }))
            }
        } catch (err) {
            console.error(err)
        }

        try {
            const profileRes = await API.get('/auth/me/')
            setProfile(profileRes.data)
        } catch (err) {
            console.error(err)
        }

        setLoading(false)
    }

    const handleDoctorSelect = (doctor) => {
        setSelectedDoctor(null)
        setSelectedDoctor(doctor)
        selectedDoctorRef.current = doctor

        setTokenForm((prev) => ({
            ...prev,
            doctor: String(doctor.id),
        }))
    }

    const handlePatientSearch = async (username) => {
        setPatientSearch(username)

        if (!username) {
            setPatientId(null)
            setSearchMessage('')
            return
        }

        try {
            const res = await API.get(`/auth/patient-search/?username=${username}`)
            setPatientId(res.data.id)
            setSearchMessage(`✅ Found: ${res.data.username}`)
        } catch (err) {
            setPatientId(null)
            setSearchMessage('Walk-in patient')
        }
    }

    const handleIssueToken = async (e) => {
        e.preventDefault()

        if (!tokenForm.guest_name || !tokenForm.doctor) {
            setMessage('Please fill all required fields ❌')
            setTimeout(() => setMessage(''), 3000)
            return
        }

        try {
            await API.post('/queues/issue/', {
                guest_name: tokenForm.guest_name,
                doctor: Number(tokenForm.doctor),
                urgency: tokenForm.urgency,
                patient: patientId || null,
            })

            setMessage('Token issued successfully! ✅')
            setShowIssueToken(false)

            setTokenForm((prev) => ({
                ...prev,
                guest_name: '',
                urgency: 'normal',
            }))

            setPatientSearch('')
            setPatientId(null)
            setSearchMessage('')
        } catch (err) {
            setMessage('Failed to issue token ❌')
        }

        setTimeout(() => setMessage(''), 3000)
    }

    const handleCallNext = async () => {
        if (!selectedDoctorRef.current) return

        try {
            await API.post('/queues/call-next/', {
                doctor: selectedDoctorRef.current.id,
            })
            setMessage('Next patient called! ✅')
        } catch (err) {
            setMessage('Failed to call next ❌')
        }

        setTimeout(() => setMessage(''), 3000)
    }

    const handleCancelToken = async (tokenId) => {
        const confirmCancel = window.confirm(
            'Are you sure you want to cancel this token? 🗑️'
        )
        if (!confirmCancel) return

        try {
            await API.put(`/queues/cancel/${tokenId}/`)
            setMessage('Token cancelled successfully! ✅')
        } catch (err) {
            console.error('Cancellation error:', err)
            setMessage('Failed to cancel token ❌')
        }

        setTimeout(() => setMessage(''), 3000)
    }

    const handleLogout = () => {
        localStorage.clear()
        navigate('/login')
    }

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-purple-700 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-600">Loading dashboard...</p>
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-gray-50 flex">
            {/* Sidebar */}
            <div className="w-64 bg-purple-900 text-white flex flex-col min-h-screen fixed">
                <div className="p-6 border-b border-purple-800">
                    <h1 className="text-xl font-bold">Smart Clinic</h1>
                    <p className="text-purple-400 text-sm mt-1">
                        Receptionist Portal
                    </p>
                </div>

                <nav className="flex-1 p-4 space-y-2">
                    <button
                        onClick={() => setActiveTab('queue')}
                        className={`w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 ${
                            activeTab === 'queue'
                                ? 'bg-purple-700 text-white'
                                : 'text-purple-300 hover:bg-purple-800'
                        }`}
                    >
                        Queue Management
                    </button>

                    <button
                        onClick={() => setActiveTab('doctors')}
                        className={`w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 ${
                            activeTab === 'doctors'
                                ? 'bg-purple-700 text-white'
                                : 'text-purple-300 hover:bg-purple-800'
                        }`}
                    >
                        Doctors
                    </button>

                    <button
                        onClick={() => setShowIssueToken(true)}
                        className="w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 text-purple-300 hover:bg-purple-800 mt-4"
                    >
                        Issue Token
                    </button>
                </nav>

                {/* Profile Button */}
                <div
                    className="p-4 border-t border-purple-800 relative"
                    ref={profileRef}
                >
                    {showProfile && (
                        <div className="absolute bottom-20 left-4 right-4 bg-white rounded-xl shadow-xl overflow-hidden z-50">
                            <div className="bg-purple-800 p-4 flex items-center gap-3">
                                <div className="w-12 h-12 bg-purple-600 rounded-full flex items-center justify-center text-white font-bold text-xl">
                                    {username ? username[0].toUpperCase() : 'R'}
                                </div>
                                <div>
                                    <p className="text-white font-bold text-sm">
                                        {profile?.username}
                                    </p>
                                    <p className="text-purple-300 text-xs capitalize">
                                        {profile?.role}
                                    </p>
                                </div>
                            </div>

                            <div className="p-3 space-y-2">
                                <div className="flex items-center gap-2 text-gray-600 text-sm">
                                    <span>📧</span>
                                    <span className="truncate">
                                        {profile?.email}
                                    </span>
                                </div>

                                <div className="flex items-center gap-2 text-gray-600 text-sm">
                                    <span>👤</span>
                                    <span className="capitalize">
                                        {profile?.role}
                                    </span>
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
                        className="w-full flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-purple-800 transition"
                    >
                        <div className="w-9 h-9 bg-purple-600 rounded-full flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
                            {username ? username[0].toUpperCase() : 'R'}
                        </div>

                        <div className="text-left overflow-hidden">
                            <p className="text-white font-semibold text-sm truncate">
                                {username}
                            </p>
                            <p className="text-purple-400 text-xs">
                                Receptionist
                            </p>
                        </div>
                    </button>
                </div>
            </div>

            {/* Main Content */}
            <div className="ml-64 flex-1 p-8">
                {/* Header */}
                <div className="mb-4">
                    <h2 className="text-2xl font-bold text-gray-800">
                        Welcome, {username}! 👋
                    </h2>
                    <p className="text-gray-500 mt-1">
                        Manage patient queue and tokens
                    </p>
                </div>

                {/* Connection Status */}
                <div
                    className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold mb-6 ${
                        connected
                            ? 'bg-green-100 text-green-700'
                            : 'bg-red-100 text-red-700'
                    }`}
                >
                    <span
                        className={`w-2 h-2 rounded-full ${
                            connected ? 'bg-green-500' : 'bg-red-500'
                        }`}
                    ></span>
                    {connected ? 'Live Connected' : 'Reconnecting...'}
                </div>

                {/* Message Banner */}
                {message && (
                    <div
                        className={`p-4 rounded-xl mb-6 font-semibold ${
                            message.includes('✅')
                                ? 'bg-green-100 text-green-700'
                                : 'bg-red-100 text-red-700'
                        }`}
                    >
                        {message}
                    </div>
                )}

                {/* Stats Cards */}
                <div className="grid grid-cols-3 gap-6 mb-8">
                    <div className="bg-purple-50 rounded-xl shadow-sm p-6 border-l-4 border-purple-500">
                        <div className="flex justify-between items-center">
                            <div>
                                <p className="text-gray-500 text-sm">
                                    Total Doctors
                                </p>
                                <p className="text-3xl font-bold text-purple-800 mt-1">
                                    {doctors.length}
                                </p>
                            </div>
                            <span className="text-4xl">🩺</span>
                        </div>
                    </div>

                    <div className="bg-green-50 rounded-xl shadow-sm p-6 border-l-4 border-green-500">
                        <div className="flex justify-between items-center">
                            <div>
                                <p className="text-gray-500 text-sm">
                                    Available Doctors
                                </p>
                                <p className="text-3xl font-bold text-green-800 mt-1">
                                    {
                                        doctors.filter(
                                            (d) => d.is_available
                                        ).length
                                    }
                                </p>
                            </div>
                            <span className="text-4xl">🟢</span>
                        </div>
                    </div>

                    <div className="bg-blue-50 rounded-xl shadow-sm p-6 border-l-4 border-blue-500">
                        <div className="flex justify-between items-center">
                            <div>
                                <p className="text-gray-500 text-sm">
                                    In Queue
                                </p>
                                <p className="text-3xl font-bold text-blue-800 mt-1">
                                    {queueData.length}
                                </p>
                            </div>
                            <span className="text-4xl">🎫</span>
                        </div>
                    </div>
                </div>

                {/* Queue Tab */}
                {activeTab === 'queue' && (
                    <div className="bg-white rounded-xl shadow-sm p-6">
                        {/* Header */}
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-lg font-bold text-gray-800">
                                Queue Management
                            </h3>

                            <button
                                onClick={handleCallNext}
                                className="bg-purple-700 text-white px-4 py-2 rounded-lg hover:bg-purple-800 transition font-semibold"
                            >
                                Call Next Patient
                            </button>
                        </div>

                        {/* Doctor Selector */}
                        <div className="flex gap-3 mb-6 flex-wrap">
                            {doctors.map((doctor) => (
                                <button
                                    key={doctor.id}
                                    onClick={() => handleDoctorSelect(doctor)}
                                    className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                                        selectedDoctor?.id === doctor.id
                                            ? 'bg-purple-700 text-white'
                                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                    }`}
                                >
                                    Dr. {doctor.username}
                                    {doctor.is_available ? ' 🟢' : ' 🔴'}
                                </button>
                            ))}
                        </div>

                        {/* Queue List */}
                        {queueData.length === 0 ? (
                            <div className="text-center py-12">
                                <p className="text-6xl mb-4">🎫</p>
                                <p className="text-gray-500 text-lg font-semibold">
                                    No patients in queue
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {queueData.map((item, index) => (
                                    <div
                                        key={item.id}
                                        className={`rounded-xl p-4 border-l-4 transition ${
                                            item.status === 'serving'
                                                ? 'border-green-500 bg-green-50'
                                                : 'border-purple-200 bg-purple-50'
                                        }`}
                                    >
                                        <div className="flex justify-between items-center">
                                            {/* Left */}
                                            <div>
                                                <div className="flex items-center gap-2 mb-1">
                                                    <span className="bg-purple-800 text-white text-xs px-2 py-1 rounded-full font-bold">
                                                        #{index + 1}
                                                    </span>

                                                    <p className="font-bold text-gray-800 text-lg">
                                                        {item.token_number}
                                                    </p>

                                                    <p className="text-gray-600 text-sm">
                                                        {item.patient_name}
                                                    </p>

                                                    {item.status === 'serving' && (
                                                        <span className="bg-green-100 text-green-700 text-xs px-2 py-1 rounded-full font-semibold">
                                                            Now Serving
                                                        </span>
                                                    )}
                                                </div>

                                                <p className="text-gray-500 text-sm">
                                                    ⏱️ ECT: {item.ect_minutes} minutes
                                                </p>

                                                <p className="text-gray-500 text-sm capitalize">
                                                    Urgency: {item.urgency}
                                                </p>
                                            </div>

                                            {/* Right */}
                                            <div className="flex items-center gap-4">
                                                <span
                                                    className={`px-4 py-1 rounded-full text-sm font-semibold
                                                        ${item.urgency === 'emergency' ? 'bg-red-100 text-red-700' : ''}
                                                        ${item.urgency === 'normal' ? 'bg-yellow-100 text-yellow-700' : ''}
                                                        ${item.urgency === 'routine' ? 'bg-gray-100 text-gray-700' : ''}
                                                    `}
                                                >
                                                    {item.urgency}
                                                </span>

                                                <button
                                                    onClick={() =>
                                                        handleCancelToken(item.id)
                                                    }
                                                    className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-100 rounded-full transition-colors"
                                                >
                                                    🗑️
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
                {/* Doctors Tab */}
                {activeTab === 'doctors' && (
                    <div className="bg-white rounded-xl shadow-sm p-6">
                        <h3 className="text-lg font-bold text-gray-800 mb-6">
                            Doctors List
                        </h3>
                        {doctors.length === 0 ? (
                            <div className="text-center py-12">
                                <p className="text-6xl mb-4">🩺</p>
                                <p className="text-gray-500 text-lg font-semibold">
                                    No doctors found
                                </p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 gap-4">
                                {doctors.map((doctor) => (
                                    <div key={doctor.id} className="border border-gray-100 rounded-xl p-4 hover:shadow-md transition">
                                        <div className="flex items-center gap-3 mb-3">
                                            <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center text-purple-800 font-bold text-xl">
                                                {doctor.username[0].toUpperCase()}
                                            </div>
                                            <div>
                                                <p className="font-semibold text-gray-800">
                                                    Dr. {doctor.username}
                                                </p>
                                                <p className="text-gray-500 text-sm">
                                                    {doctor.specialization}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-gray-500 text-sm">
                                                🚪 Room: {doctor.room_number || 'Not assigned'}
                                            </p>
                                            <p className="text-gray-500 text-sm">
                                                ⏱️ Avg time: {doctor.avg_consultation_time} mins
                                            </p>
                                            <p className="text-gray-500 text-sm">
                                                📞 {doctor.phone || 'No contact'}
                                            </p>
                                            <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold mt-1
                                                ${doctor.is_available ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}
                                            `}>
                                                {doctor.is_available ? '🟢 Available' : '🔴 Unavailable'}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

            </div>

            {/* Issue Token Modal */}
            {showIssueToken && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md mx-4">
                        <h3 className="text-lg font-bold text-gray-800 mb-6">
                            Issue Queue Token
                        </h3>
                        <form onSubmit={handleIssueToken}>
                            <div className="mb-4">
                                <label className="block text-gray-700 mb-2 text-sm font-semibold">
                                    Patient Name / Username
                                </label>
                                <input
                                    type="text"
                                    value={tokenForm.guest_name}
                                    onChange={(e) => {
                                        setTokenForm({
                                            ...tokenForm,
                                            guest_name: e.target.value
                                        })
                                        handlePatientSearch(e.target.value)
                                    }}
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-purple-500"
                                    placeholder="Enter patient name or username"
                                    required
                                />
                                {searchMessage && (
                                    <p className={`text-xs mt-1 ${patientId ? 'text-green-600' : 'text-gray-500'}`}>
                                        {searchMessage}
                                    </p>
                                )}
                            </div>
                            <div className="mb-4">
                                <label className="block text-gray-700 mb-2 text-sm font-semibold">
                                    Doctor
                                </label>
                                <select
                                    value={tokenForm.doctor}
                                    onChange={(e) => setTokenForm({
                                        ...tokenForm,
                                        doctor: e.target.value
                                    })}
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-purple-500"
                                    required
                                >
                                    <option value="">Select Doctor</option>
                                    {doctors.map((doctor) => (
                                        <option key={doctor.id} value={String(doctor.id)}>
                                            Dr. {doctor.username} — {doctor.specialization}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="mb-4">
                                <label className="block text-gray-700 mb-2 text-sm font-semibold">
                                    Urgency
                                </label>
                                <select
                                    value={tokenForm.urgency}
                                    onChange={(e) => setTokenForm({
                                        ...tokenForm,
                                        urgency: e.target.value
                                    })}
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-purple-500"
                                >
                                    <option value="routine">Routine</option>
                                    <option value="normal">Normal</option>
                                    <option value="emergency">Emergency</option>
                                </select>
                            </div>
                            <div className="flex gap-3">
                                <button
                                    type="submit"
                                    className="flex-1 bg-purple-700 text-white py-2 rounded-lg hover:bg-purple-800 transition font-semibold"
                                >
                                    Issue Token
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowIssueToken(false)
                                        setPatientId(null)
                                        setSearchMessage('')
                                        setTokenForm(prev => ({
                                            ...prev,
                                            guest_name: '',
                                            urgency: 'normal',
                                            is_appointment: false,
                                        }))
                                    }}
                                    className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300 transition font-semibold"
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}   
     </div>
    
    )
}

export default ReceptionistDashboard