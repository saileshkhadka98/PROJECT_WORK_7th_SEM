import NotificationBell from '../components/NotificationBell';
import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import API from '../services/api'
import useQueueSocket from '../services/useQueueSocket'
import PatientVisitHistory from '../components/PatientVisitHistory';
import PrescriptionDetailModal from '../components/PrescriptionDetailModal';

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

    const [selectedPrescription, setSelectedPrescription] = useState(null);

    const [tokenForm, setTokenForm] = useState({
        guest_name: '',
        doctor: '',
        urgency: 'normal',
        phone: '',
        address: '',
    })

    const [patientSearch, setPatientSearch] = useState('')
    const [patientId, setPatientId] = useState(null)
    const [searchMessage, setSearchMessage] = useState('')
    const [message, setMessage] = useState('')

    const profileRef = useRef(null)
    const selectedDoctorRef = useRef(null)

    // ── NEW: Appointments state ────────────────────────────────────────────────
    const [appointments, setAppointments] = useState([])
    const [apptLoading, setApptLoading] = useState(false)

    const { queueData, connected } = useQueueSocket( selectedDoctor?.id ? String(selectedDoctor.id) : null, "queues"  );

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


    // Deep-link to open specific medical records[cite: 1]
    const handleOpenPrescription = async (id) => {
        try {
            const res = await API.get(`/medical/prescriptions/${id}/`);
            setSelectedPrescription(res.data);
        } catch (err) {
            setMessage("Failed to load record ❌");
        }
    };

    // ── NEW: Fetch all appointments when tab is opened ─────────────────────────
    const fetchAppointments = async () => {
        setApptLoading(true)
        try {
            const res = await API.get('/appointments/all-appointments/')
            setAppointments(res.data)
        } catch (err) {
            console.error(err)
        } finally {
            setApptLoading(false)
        }
    }

    useEffect(() => {
        const handleSync = () => {
            console.log("🏢 Receptionist Sync: Updating all data...");
            fetchData();
            fetchAppointments();
        };

        window.addEventListener("syncDashboard", handleSync);
        return () => window.removeEventListener("syncDashboard", handleSync);
    }, [doctors, appointments]);

    const handleTabChange = (tab) => {
        setActiveTab(tab)
        if (tab === 'appointments' && appointments.length === 0) {
            fetchAppointments()
        }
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
            const res = await API.get(`/auth/patient-search/?username=${username}`);
            setPatientId(res.data.id)
            setSearchMessage(`✅ Found: ${res.data.username}`)
        } catch (err) {
            setPatientId(null)
            setSearchMessage('Walk-in patient')
        }
    }

    // Add this new function to handle walk-ins
    const handleQuickRegister = async () => {
        // 1. Validate required fields before making the API call
        if (!tokenForm.guest_name || !tokenForm.phone) {
            setSearchMessage("Name and Phone are required for registration! ⚠️");
            return;
        }

        try {
            // 2. Send raw data to the backend
            // The backend logic we wrote will handle slugifying the name into a username
            const response = await API.post('/auth/quick-register/', {
                name: tokenForm.guest_name,
                phone: tokenForm.phone,
                address: tokenForm.address,
            });

            // 3. Update state with the backend response
            // Note: Use response.data.patient_id to match the 'patient_id' key from your Django view
            setPatientId(response.data.patient_id); 
            setSearchMessage(`✅ Registered: ${response.data.username}`);
        
        } catch (err) {
            console.error("Quick registration failed", err);
            // Display specific error if available, otherwise a generic message
            const errorMsg = err.response?.data?.error || "Registration failed. Try a different name.";
            setSearchMessage(`❌ ${errorMsg}`);
        }

        // Optional: Clear status message after 4 seconds
        setTimeout(() => setSearchMessage(''), 4000);
    };

    // ── UPDATED: handleIssueToken with Fee logic ──────────────────────────────────
    const handleIssueToken = async (e) => {
        e.preventDefault()

        if (!tokenForm.guest_name || !tokenForm.doctor) {
            setMessage('Please fill all required fields ❌')
            setTimeout(() => setMessage(''), 3000)
            return
        }

        // Logic to get the fee from the selected doctor object
        const currentDoc = doctors.find(d => d.id === Number(tokenForm.doctor));
        const fee = currentDoc?.consultation_fee || 500.00;

        try {
            await API.post('/queues/issue/', {
                guest_name: tokenForm.guest_name,
                doctor: Number(tokenForm.doctor),
                urgency: tokenForm.urgency,
                patient: patientId || null,
                // These fields were added in your recent migrations
                fee_amount: fee, 
                fee_paid: true     
            })

            setMessage('Token issued & Payment received! ')
            setShowIssueToken(false)

            setTokenForm((prev) => ({
                ...prev,
                guest_name: '',
                urgency: 'normal',
                phone: '',
                address: '',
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

                    {/* ── NEW sidebar tab ──────────────────────────────────── */}
                    <button
                        onClick={() => handleTabChange('appointments')}
                        className={`w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 ${activeTab === 'appointments' ? 'bg-purple-700 text-white' : 'text-purple-300 hover:bg-purple-800'}`}
                    >
                        Appointments
                    </button>

                    {/* ── NEW: Patient Records Tab ── */}
                    <button onClick={() => setActiveTab('history')} className={`w-full text-left px-4 py-3 rounded-lg flex items-center gap-3 transition ${activeTab === 'history' ? 'bg-purple-700' : 'hover:bg-purple-800 text-purple-300'}`}>
                         Patient Records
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
                <div className="mb-4 flex justify-between items-start"> {/* Add flex justify-between */}
                    <div>
                      <h2 className="text-2xl font-bold text-gray-800">
                          Welcome, {username}! 
                      </h2>
                      <p className="text-gray-500 mt-1">
                          Manage patient queue and tokens
                      </p>
                  </div>

                  {/* --- ADD THIS LINE --- */}
                  <NotificationBell userId={profile?.id} />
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
                    {/* ── NEW stat card ──────────────────────────────────────── */}
                    <div className="bg-blue-50 rounded-xl shadow-sm p-5 border-l-4 border-blue-500">
                        <div className="flex justify-between items-center">
                            <div>
                                <p className="text-gray-500 text-sm">Appointments</p>
                                <p className="text-3xl font-bold text-blue-800 mt-1">{appointments.length}</p>
                            </div>
                            <span className="text-3xl">🗓️</span>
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

                {/* ── NEW: History Tab utilizing the shared component[cite: 1, 2] ── */}
                {activeTab === 'history' && (
                    <PatientVisitHistory 
                        isStaff={true} 
                        onViewPrescription={handleOpenPrescription} 
                    />
                )}


                {/* ── NEW: Appointments Tab ─────────────────────────────────── */}
                {activeTab === 'appointments' && (
                    <div className="bg-white rounded-xl shadow-sm p-6">
                        <div className="flex justify-between items-center mb-6">
                            <div>
                                <h3 className="text-lg font-bold text-gray-800">All Appointments</h3>
                                <p className="text-gray-500 text-sm mt-1">
                                    Pending and confirmed appointments across all doctors
                                </p>
                            </div>
                            <button
                                onClick={fetchAppointments}
                                className="bg-purple-100 text-purple-700 px-4 py-2 rounded-lg hover:bg-purple-200 transition font-semibold text-sm"
                            >
                                🔄 Refresh
                            </button>
                        </div>

                        {apptLoading ? (
                            <div className="text-center py-12">
                                <div className="w-10 h-10 border-4 border-purple-700 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                                <p className="text-gray-500">Loading appointments...</p>
                            </div>
                        ) : appointments.length === 0 ? (
                            <div className="text-center py-12">
                                <p className="text-6xl mb-4">🗓️</p>
                                <p className="text-gray-500 text-lg font-semibold">No appointments found</p>
                                <p className="text-gray-400 text-sm mt-2">
                                    Pending and confirmed appointments will appear here
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {appointments.map((apt) => (
                                    <div
                                        key={apt.id}
                                        className={`rounded-xl p-4 border-l-4 flex justify-between items-center
                                            ${apt.status === 'confirmed' ? 'border-emerald-400 bg-emerald-50' : 'border-yellow-400 bg-yellow-50'}
                                        `}
                                    >
                                        <div>
                                            <div className="flex items-center gap-3 flex-wrap mb-1">
                                                <p className="font-bold text-gray-800">
                                                    👤 {apt.patient_name}
                                                </p>
                                                <span className="text-gray-400 text-xs">→</span>
                                                <p className="font-semibold text-gray-700">
                                                    🩺 Dr. {apt.doctor_name}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-4 flex-wrap">
                                                <p className="text-gray-500 text-sm">
                                                    📅 {apt.slot_date}
                                                </p>
                                                <p className="text-gray-500 text-sm">
                                                    🕐 {apt.slot_time}
                                                </p>
                                                {apt.symptoms && (
                                                    <p className="text-gray-400 text-sm">
                                                        🤒 {apt.symptoms}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold flex-shrink-0 ml-4
                                            ${apt.status === 'confirmed' ? 'bg-emerald-200 text-emerald-800' : 'bg-yellow-200 text-yellow-800'}
                                        `}>
                                            {apt.status === 'confirmed' ? '✅ Confirmed' : '⏳ Pending'}
                                        </span>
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
                <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 transition-all">
                    <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md mx-4">
                        <h3 className="text-lg font-bold text-gray-800 mb-6">
                            Issue Queue Token
                        </h3>
                        <form onSubmit={handleIssueToken}>
                            <div className="mb-4">
                                <label className="block text-gray-700 mb-2 text-sm font-semibold">
                                    Patient Name / Username
                                </label>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        value={tokenForm.guest_name}
                                        onChange={(e) => {
                                            setTokenForm({
                                                ...tokenForm,
                                                guest_name: e.target.value
                                            });
                                            handlePatientSearch(e.target.value);
                                        }}
                                        className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-purple-500"
                                        placeholder="Enter patient name or username"
                                        required
                                    />

                                    {/* Quick Register Button - Only shows if patient is NOT found */}
                                    {!patientId && tokenForm.guest_name && (
                                        <button
                                            type="button"
                                            onClick={handleQuickRegister}
                                            className="bg-blue-600 text-white px-3 py-2 rounded-lg text-xs font-bold hover:bg-blue-700 transition shrink-0"
                                        >
                                            Quick Reg
                                        </button>
                                    )}
                                </div>
                                {searchMessage && (
                                    <p className={`text-xs mt-1 font-medium ${patientId ? 'text-green-600' : 'text-amber-600'}`}>
                                        {searchMessage}
                                    </p>
                                )}
                            </div>

                            {/* Registration Fields: Only show if patient is NOT yet registered */}
                            {!patientId && (
                                <div className="bg-gray-50 p-3 rounded-lg mb-4 border border-gray-200">
                                    <div className="mb-3">
                                        <label className="block text-gray-700 mb-1 text-xs font-semibold">
                                            Phone Number
                                        </label>
                                        <input
                                            type="text"
                                            value={tokenForm.phone}
                                            onChange={(e) => setTokenForm({ ...tokenForm, phone: e.target.value })}
                                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-purple-500"
                                            placeholder="Enter phone number"
                                            required={!patientId}
                                        />
                                    </div>
                                    <div className="mb-1">
                                        <label className="block text-gray-700 mb-1 text-xs font-semibold">
                                            Address
                                        </label>
                                        <input
                                            type="text"
                                            value={tokenForm.address}
                                            onChange={(e) => setTokenForm({ ...tokenForm, address: e.target.value })}
                                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-purple-500"
                                            placeholder="Enter address"
                                        />
                                    </div>
                                </div>
                            )}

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

                            <div className="mb-6">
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

                            {/* Validation Message */}
                            {!patientId && tokenForm.guest_name && (
                                <p className="text-[10px] text-red-500 mb-4 bg-red-50 p-2 rounded border border-red-100">
                                    ⚠️ Patient record not found. Use <strong>Quick Reg</strong> to create an account before issuing a token.
                                </p>
                            )}

                            <div className="flex gap-3">
                                <button
                                    type="submit"
                                    disabled={!patientId} // 🟢 Prevents issuing token for unregistered patients
                                    className={`flex-1 py-2 rounded-lg font-semibold transition ${
                                        patientId 
                                        ? 'bg-purple-700 text-white hover:bg-purple-800 shadow-md' 
                                        : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                    }`}
                                >
                                    {patientId ? 'Issue & Pay' : 'Register First'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowIssueToken(false);
                                        setPatientId(null); // 🟢 Clear selected patient
                                        setSearchMessage(''); // 🟢 Clear search status[cite: 1]
                                        setTokenForm({
                                            guest_name: '',
                                            urgency: 'normal',
                                            phone: '',
                                            address: '',
                                            doctor: '',
                                            is_appointment: false,
                                        });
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
            {/* Record Detail Modal[cite: 1] */}
            {selectedPrescription && (
                <PrescriptionDetailModal 
                    prescription={selectedPrescription} 
                    onClose={() => setSelectedPrescription(null)} 
                    role="staff" 
                />
            )} 
     </div>
    
    );
}

export default ReceptionistDashboard