import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import API from '../services/api'

function WritePrescriptionPage() {
    const navigate = useNavigate()
    const { appointmentId, patientId } = useParams()
    const [loading, setLoading] = useState(false)
    const [message, setMessage] = useState('')
    const [error, setError] = useState('')
    const [medicines, setMedicines] = useState([
        { name: '', dosage: '', frequency: '', duration: '' }
    ])
    const [formData, setFormData] = useState({
        symptoms: '',
        diagnosis: '',
        instructions: '',
        follow_up_date: '',
    })

    const handleFormChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value })
    }

    const handleMedicineChange = (index, field, value) => {
        const updated = [...medicines]
        updated[index][field] = value
        setMedicines(updated)
    }

    const addMedicine = () => {
        setMedicines([
            ...medicines,
            { name: '', dosage: '', frequency: '', duration: '' }
        ])
    }

    const removeMedicine = (index) => {
        if (medicines.length === 1) return
        setMedicines(medicines.filter((_, i) => i !== index))
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setLoading(true)
        setError('')
        try {
            const payload = {
                symptoms: formData.symptoms,
                diagnosis: formData.diagnosis,
                medicines: medicines,
                instructions: formData.instructions,
                follow_up_date: formData.follow_up_date || null,
            }
            if (appointmentId) {
                payload.appointment = Number(appointmentId)
            } else if (patientId) {
                payload.patient = Number(patientId)
            }
            await API.post('/medical/write/', payload)
            setMessage('Prescription written successfully! ✅')
            setTimeout(() => {
                navigate('/doctor-dashboard')
            }, 2000)
        } catch (err) {
            setError('Failed to write prescription. Please try again.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="min-h-screen bg-gray-50 flex">

            {/* Sidebar */}
            <div className="w-64 bg-emerald-900 text-white flex flex-col min-h-screen fixed">
                <div className="p-6 border-b border-emerald-800">
                    <h1 className="text-xl font-bold">Smart Clinic</h1>
                    <p className="text-emerald-400 text-sm mt-1">Doctor Portal</p>
                </div>
                <nav className="flex-1 p-4 space-y-2">
                    <button
                        onClick={() => navigate('/doctor-dashboard')}
                        className="w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 text-emerald-300 hover:bg-emerald-800"
                    >
                        🗓️ My Schedule
                    </button>
                    <button
                        onClick={() => navigate('/doctor-dashboard')}
                        className="w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 text-emerald-300 hover:bg-emerald-800"
                    >
                        🎫 Queue View
                    </button>
                    <button
                        onClick={() => navigate('/doctor-dashboard')}
                        className="w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 text-emerald-300 hover:bg-emerald-800"
                    >
                        💊 Prescriptions
                    </button>
                </nav>
                <div className="p-4 border-t border-emerald-800">
                    <button
                        onClick={() => navigate('/doctor-dashboard')}
                        className="w-full flex items-center gap-3 px-3 py-3 rounded-lg hover:bg-emerald-800 transition"
                    >
                        <div className="w-9 h-9 bg-emerald-600 rounded-full flex items-center justify-center text-white font-bold text-lg">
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
                        Write Prescription ✍️
                    </h2>
                    <p className="text-gray-500 mt-1">
                        {appointmentId
                            ? `Appointment #${appointmentId}`
                            : `Walk-in Patient #${patientId}`
                        }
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

                <form onSubmit={handleSubmit}>
                    <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
                        <h3 className="text-lg font-bold text-gray-800 mb-4">
                            Patient Info
                        </h3>
                        <div className="mb-4">
                            <label className="block text-gray-700 font-semibold mb-2">
                                Symptoms
                            </label>
                            <textarea
                                name="symptoms"
                                value={formData.symptoms}
                                onChange={handleFormChange}
                                className="w-full border border-gray-300 rounded-lg px-3 py-3 focus:outline-none focus:border-emerald-500"
                                placeholder="Patient's symptoms..."
                                rows={3}
                                required
                            />
                        </div>
                        <div className="mb-4">
                            <label className="block text-gray-700 font-semibold mb-2">
                                Diagnosis
                            </label>
                            <textarea
                                name="diagnosis"
                                value={formData.diagnosis}
                                onChange={handleFormChange}
                                className="w-full border border-gray-300 rounded-lg px-3 py-3 focus:outline-none focus:border-emerald-500"
                                placeholder="Your diagnosis..."
                                rows={3}
                                required
                            />
                        </div>
                    </div>

                    {/* Medicines */}
                    <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-lg font-bold text-gray-800">
                                Medicines
                            </h3>
                            <button
                                type="button"
                                onClick={addMedicine}
                                className="bg-emerald-700 text-white px-4 py-2 rounded-lg hover:bg-emerald-800 transition text-sm font-semibold"
                            >
                                + Add Medicine
                            </button>
                        </div>
                        <div className="space-y-4">
                            {medicines.map((med, index) => (
                                <div key={index} className="border border-gray-100 rounded-xl p-4">
                                    <div className="flex justify-between items-center mb-3">
                                        <p className="font-semibold text-gray-700">
                                            Medicine #{index + 1}
                                        </p>
                                        {medicines.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => removeMedicine(index)}
                                                className="text-red-500 hover:text-red-700 text-sm font-semibold"
                                            >
                                                Remove
                                            </button>
                                        )}
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-gray-600 text-sm mb-1">
                                                Medicine Name
                                            </label>
                                            <input
                                                type="text"
                                                value={med.name}
                                                onChange={(e) => handleMedicineChange(index, 'name', e.target.value)}
                                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500 text-sm"
                                                placeholder="e.g. Paracetamol"
                                                required
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-gray-600 text-sm mb-1">
                                                Dosage
                                            </label>
                                            <input
                                                type="text"
                                                value={med.dosage}
                                                onChange={(e) => handleMedicineChange(index, 'dosage', e.target.value)}
                                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500 text-sm"
                                                placeholder="e.g. 500mg"
                                                required
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-gray-600 text-sm mb-1">
                                                Frequency
                                            </label>
                                            <input
                                                type="text"
                                                value={med.frequency}
                                                onChange={(e) => handleMedicineChange(index, 'frequency', e.target.value)}
                                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500 text-sm"
                                                placeholder="e.g. 3 times daily"
                                                required
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-gray-600 text-sm mb-1">
                                                Duration
                                            </label>
                                            <input
                                                type="text"
                                                value={med.duration}
                                                onChange={(e) => handleMedicineChange(index, 'duration', e.target.value)}
                                                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500 text-sm"
                                                placeholder="e.g. 5 days"
                                                required
                                            />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Instructions */}
                    <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
                        <h3 className="text-lg font-bold text-gray-800 mb-4">
                            Additional Info
                        </h3>
                        <div className="mb-4">
                            <label className="block text-gray-700 font-semibold mb-2">
                                Instructions
                            </label>
                            <textarea
                                name="instructions"
                                value={formData.instructions}
                                onChange={handleFormChange}
                                className="w-full border border-gray-300 rounded-lg px-3 py-3 focus:outline-none focus:border-emerald-500"
                                placeholder="Special instructions for patient..."
                                rows={3}
                            />
                        </div>
                        <div>
                            <label className="block text-gray-700 font-semibold mb-2">
                                Follow-up Date
                            </label>
                            <input
                                type="date"
                                name="follow_up_date"
                                value={formData.follow_up_date}
                                onChange={handleFormChange}
                                className="w-full border border-gray-300 rounded-lg px-3 py-3 focus:outline-none focus:border-emerald-500"
                            />
                        </div>
                    </div>

                    {/* Submit */}
                    <div className="flex gap-3">
                        <button
                            type="submit"
                            disabled={loading}
                            className="flex-1 bg-emerald-700 text-white py-3 rounded-lg hover:bg-emerald-800 transition font-semibold disabled:opacity-50"
                        >
                            {loading ? 'Saving...' : 'Write Prescription'}
                        </button>
                        <button
                            type="button"
                            onClick={() => navigate('/doctor-dashboard')}
                            className="flex-1 bg-gray-200 text-gray-700 py-3 rounded-lg hover:bg-gray-300 transition font-semibold"
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}

export default WritePrescriptionPage