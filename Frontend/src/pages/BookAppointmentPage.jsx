import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import API from '../services/api'

function BookAppointmentPage() {
    const navigate = useNavigate()
    const [doctors, setDoctors] = useState([])
    const [slots, setSlots] = useState([])
    const [selectedDoctor, setSelectedDoctor] = useState('')
    const [selectedSlot, setSelectedSlot] = useState('')
    const [symptoms, setSymptoms] = useState('')
    const [loading, setLoading] = useState(true)

    const [isBooking, setIsBooking] = useState(false)

    const [message, setMessage] = useState('')
    const [error, setError] = useState('')

    useEffect(() => {
        fetchDoctors()
    }, [])

    const fetchDoctors = async () => {
        try {
            const res = await API.get('/auth/doctors-list/')
            setDoctors(res.data)
        } catch (err) {
            console.error(err)
        }
        setLoading(false)
    }

    const fetchSlots = async (doctorId) => {
        try {
            const res = await API.get(`/appointments/slots/${doctorId}/`)

            // ADDED: Get today's date in YYYY-MM-DD format
            const today = new Date().toISOString().split('T')[0]
        
            // ADDED: Filter the response data before setting state[cite: 8]
            const upcomingSlots = res.data.filter(slot => slot.date >= today)
            
            setSlots(res.data)
        } catch (err) {
            console.error(err)
        }
    }

    const handleDoctorChange = (e) => {
        setSelectedDoctor(e.target.value)
        setSelectedSlot('')
        setSlots([])
        if (e.target.value) {
            fetchSlots(e.target.value)
        }
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError('')
        setMessage('')

        setIsBooking(true)
        try {
            await API.post('/appointments/book/', {
                time_slot: Number(selectedSlot),
                symptoms: symptoms,
            })
            setMessage('Appointment booked successfully! ✅')
            setTimeout(() => {
                navigate('/patient-dashboard')
            }, 1500)
        } catch (err) {
            setError('Failed to book appointment. Slot may already be taken.')
            setIsBooking(false)
        }
    }

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-blue-800 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-600">Loading...</p>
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
                        onClick={() => navigate('/patient-dashboard')}
                        className="w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 text-blue-300 hover:bg-blue-800"
                    >
                        🗓️ Appointments
                    </button>
                    <button
                        onClick={() => navigate('/patient-dashboard')}
                        className="w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 text-blue-300 hover:bg-blue-800"
                    >
                        💊 Prescriptions
                    </button>
                    <button
                        onClick={() => navigate('/patient-dashboard')}
                        className="w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 text-blue-300 hover:bg-blue-800"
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
                <div className="p-4 border-t border-blue-700">
                    <button
                        onClick={() => navigate('/patient-dashboard')}
                        className="w-full flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-blue-800 transition"
                    >
                        <div className="w-9 h-9 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold text-lg">
                            ←
                        </div>
                        <div className="text-left">
                            <p className="text-white font-semibold text-sm">
                                Back to Dashboard
                            </p>
                        </div>
                    </button>
                </div>
            </div>

            {/* Main Content */}
            <div className="ml-64 flex-1 p-8">
                <div className="mb-8">
                    <h2 className="text-2xl font-bold text-gray-800">
                        Book Appointment 📅
                    </h2>
                    <p className="text-gray-500 mt-1">
                        Select a doctor and available time slot
                    </p>
                </div>

                {message && (
                    <div className="bg-green-100 text-green-700 p-4 rounded-xl mb-6 font-semibold">
                        {message}
                    </div>
                )}
                {error && (
                    <div className="bg-red-100 text-red-700 p-4 rounded-xl mb-6 font-semibold">
                        {error}
                    </div>
                )}

                <div className="bg-white rounded-xl shadow-sm p-6 max-w-2xl">
                    <form onSubmit={handleSubmit}>

                        {/* Doctor Selection */}
                        <div className="mb-6">
                            <label className="block text-gray-700 font-semibold mb-2">
                                Select Doctor
                            </label>
                            <select
                                value={selectedDoctor}
                                onChange={handleDoctorChange}
                                className="w-full border border-gray-300 rounded-lg px-3 py-3 focus:outline-none focus:border-blue-500"
                                required
                            >
                                <option value="">Choose a doctor...</option>
                                {doctors.map((doctor) => (
                                    <option key={doctor.id} value={doctor.id}>
                                        Dr. {doctor.username} — {doctor.specialization}
                                        {doctor.is_available ? ' 🟢' : ' 🔴'}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Time Slot Selection */}
                        {selectedDoctor && (
                            <div className="mb-6">
                                <label className="block text-gray-700 font-semibold mb-2">
                                    Select Time Slot
                                </label>
                                {slots.length === 0 ? (
                                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                                        <p className="text-yellow-700 text-sm">
                                            No available slots for this doctor.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-2 gap-3">
                                        {slots.map((slot) => (
                                            <button
                                                key={slot.id}
                                                type="button"
                                                onClick={() => setSelectedSlot(String(slot.id))}
                                                className={`p-3 rounded-lg border-2 text-sm font-semibold transition ${selectedSlot === String(slot.id)
                                                    ? 'border-blue-500 bg-blue-50 text-blue-800'
                                                    : 'border-gray-200 hover:border-blue-300'
                                                }`}
                                            >
                                                <p>{slot.date}</p>
                                                <p className="text-xs mt-1">
                                                    {slot.start_time} - {slot.end_time}
                                                </p>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Symptoms */}
                        <div className="mb-6">
                            <label className="block text-gray-700 font-semibold mb-2">
                                Symptoms
                            </label>
                            <textarea
                                value={symptoms}
                                onChange={(e) => setSymptoms(e.target.value)}
                                className="w-full border border-gray-300 rounded-lg px-3 py-3 focus:outline-none focus:border-blue-500"
                                placeholder="Describe your symptoms..."
                                rows={3}
                                required
                            />
                        </div>

                        {/* Submit */}
                        <div className="flex gap-3">
                            <button
                                type="submit"
                                disabled={!selectedSlot || isBooking}
                                className="flex-1 bg-blue-800 text-white py-3 rounded-lg hover:bg-blue-900 transition font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isBooking ? 'Booking...' : 'Book Appointment'}
                            </button>
                            <button
                                type="button"
                                onClick={() => navigate('/patient-dashboard')}
                                className="flex-1 bg-gray-200 text-gray-700 py-3 rounded-lg hover:bg-gray-300 transition font-semibold"
                            >
                                Cancel
                            </button>
                        </div>

                    </form>
                </div>
            </div>
        </div>
    )
}

export default BookAppointmentPage