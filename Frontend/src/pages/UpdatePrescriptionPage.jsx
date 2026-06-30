import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import API from '../services/api';
import DashboardLayout from '../components/DashboardLayout';

function UpdatePrescriptionPage() {
    const navigate = useNavigate();
    const { prescriptionId } = useParams();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [patientName, setPatientName] = useState('');
    const [medicines, setMedicines] = useState([{ name: '', dosage: '', frequency: '', duration: '' }]);
    const [formData, setFormData] = useState({
        symptoms: '',
        diagnosis: '',
        instructions: '',
        follow_up_date: '',
    });
    const [profile, setProfile] = useState(null);

    useEffect(() => {
        fetchProfile();
        fetchPrescription();
    }, [prescriptionId]);

    const fetchProfile = async () => {
        try {
            const res = await API.get('/auth/me/');
            setProfile(res.data);
        } catch (err) {
            console.error(err);
        }
    };

    const fetchPrescription = async () => {
        try {
            const res = await API.get('/medical/doctor-prescriptions/');
            const found = res.data.find(p => String(p.id) === String(prescriptionId));
            if (!found) {
                setError('Prescription not found.');
                setLoading(false);
                return;
            }
            setPatientName(found.patient_username || 'Walk-in');
            setFormData({
                symptoms: found.symptoms || '',
                diagnosis: found.diagnosis || '',
                instructions: found.instructions || '',
                follow_up_date: found.follow_up_date || '',
            });
            setMedicines(
                found.medicines && found.medicines.length > 0
                    ? found.medicines
                    : [{ name: '', dosage: '', frequency: '', duration: '' }]
            );
        } catch (err) {
            setError('Failed to load prescription.');
        } finally {
            setLoading(false);
        }
    };

    const handleFormChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleMedicineChange = (index, field, value) => {
        const updated = [...medicines];
        updated[index][field] = value;
        setMedicines(updated);
    };

    const addMedicine = () => {
        setMedicines([...medicines, { name: '', dosage: '', frequency: '', duration: '' }]);
    };

    const removeMedicine = (index) => {
        if (medicines.length === 1) return;
        setMedicines(medicines.filter((_, i) => i !== index));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError('');
        setMessage('');
        try {
            await API.put(`/medical/update/${prescriptionId}/`, {
                symptoms: formData.symptoms,
                diagnosis: formData.diagnosis,
                medicines: medicines,
                instructions: formData.instructions,
                follow_up_date: formData.follow_up_date || null,
            });
            setMessage('Prescription updated successfully! ✅');
            setTimeout(() => navigate('/doctor-dashboard'), 2000);
        } catch (err) {
            setError('Failed to update prescription. Please try again.');
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-emerald-700 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-600">Loading prescription...</p>
                </div>
            </div>
        );
    }

    return (
        <DashboardLayout
            role="doctor"
            profile={profile}
            sidebarContent={
                <>
                    <div className="p-6 border-b border-emerald-800">
                        <h1 className="text-xl font-bold">Smart Clinic</h1>
                        <p className="text-emerald-400 text-sm mt-1">Doctor Portal</p>
                    </div>
                    <nav className="flex-1 p-4 space-y-2">
                        <button onClick={() => navigate('/doctor-dashboard')} className="w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 text-emerald-300 hover:bg-emerald-800">🗓 My Schedule</button>
                        <button onClick={() => navigate('/doctor-dashboard')} className="w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 text-emerald-300 hover:bg-emerald-800">🎫 Queue View</button>
                        <button onClick={() => navigate('/doctor-dashboard')} className="w-full text-left px-4 py-3 rounded-lg transition flex items-center gap-3 text-emerald-300 hover:bg-emerald-800">💊 Prescriptions</button>
                    </nav>
                </>
            }
        >
            <div className="max-w-3xl mx-auto">
                <div className="mb-8">
                    <h2 className="text-2xl font-bold text-gray-800">Edit / Follow-up Prescription ✏️</h2>
                    <p className="text-gray-500 mt-1">
                        Patient: <span className="font-semibold text-gray-700">{patientName}</span> · Rx #{String(prescriptionId).padStart(5, '0')}
                    </p>
                </div>

                {message && <div className="bg-green-100 text-green-700 p-4 rounded-xl mb-6 font-semibold">{message}</div>}
                {error && <div className="bg-red-100 text-red-700 p-4 rounded-xl mb-6 font-semibold">{error}</div>}

                <form onSubmit={handleSubmit}>
                    <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
                        <h3 className="text-lg font-bold text-gray-800 mb-4">Clinical Notes</h3>
                        <div className="mb-4">
                            <label className="block text-gray-700 font-semibold mb-2">Symptoms</label>
                            <textarea name="symptoms" value={formData.symptoms} onChange={handleFormChange} className="w-full border border-gray-300 rounded-lg px-3 py-3 focus:outline-none focus:border-emerald-500" placeholder="Patient's symptoms..." rows={3} required />
                        </div>
                        <div>
                            <label className="block text-gray-700 font-semibold mb-2">Diagnosis</label>
                            <textarea name="diagnosis" value={formData.diagnosis} onChange={handleFormChange} className="w-full border border-gray-300 rounded-lg px-3 py-3 focus:outline-none focus:border-emerald-500" placeholder="Your diagnosis..." rows={3} required />
                        </div>
                    </div>

                    <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-lg font-bold text-gray-800">Medicines</h3>
                            <button type="button" onClick={addMedicine} className="bg-emerald-700 text-white px-4 py-2 rounded-lg hover:bg-emerald-800 transition text-sm font-semibold">+ Add Medicine</button>
                        </div>
                        <div className="space-y-4">
                            {medicines.map((med, index) => (
                                <div key={index} className="border border-gray-100 rounded-xl p-4">
                                    <div className="flex justify-between items-center mb-3">
                                        <p className="font-semibold text-gray-700">Medicine #{index + 1}</p>
                                        {medicines.length > 1 && (
                                            <button type="button" onClick={() => removeMedicine(index)} className="text-red-500 hover:text-red-700 text-sm font-semibold">Remove</button>
                                        )}
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        {[
                                            { key: 'name', label: 'Medicine Name', placeholder: 'e.g. Paracetamol' },
                                            { key: 'dosage', label: 'Dosage', placeholder: 'e.g. 500mg' },
                                            { key: 'frequency', label: 'Frequency', placeholder: 'e.g. 3 times daily' },
                                            { key: 'duration', label: 'Duration', placeholder: 'e.g. 5 days' },
                                        ].map(({ key, label, placeholder }) => (
                                            <div key={key}>
                                                <label className="block text-gray-600 text-sm mb-1">{label}</label>
                                                <input type="text" value={med[key]} onChange={(e) => handleMedicineChange(index, key, e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-emerald-500 text-sm" placeholder={placeholder} required />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
                        <h3 className="text-lg font-bold text-gray-800 mb-4">Additional Info</h3>
                        <div className="mb-4">
                            <label className="block text-gray-700 font-semibold mb-2">Instructions</label>
                            <textarea name="instructions" value={formData.instructions} onChange={handleFormChange} className="w-full border border-gray-300 rounded-lg px-3 py-3 focus:outline-none focus:border-emerald-500" placeholder="Special instructions for patient..." rows={3} />
                        </div>
                        <div>
                            <label className="block text-gray-700 font-semibold mb-2">Follow-up Date</label>
                            <input type="date" name="follow_up_date" value={formData.follow_up_date} onChange={handleFormChange} className="w-full border border-gray-300 rounded-lg px-3 py-3 focus:outline-none focus:border-emerald-500" />
                        </div>
                    </div>

                    <div className="flex gap-3">
                        <button type="submit" disabled={saving} className="flex-1 bg-emerald-700 text-white py-3 rounded-lg hover:bg-emerald-800 transition font-semibold disabled:opacity-50">
                            {saving ? 'Saving...' : '✅ Save Updated Prescription'}
                        </button>
                        <button type="button" onClick={() => navigate('/doctor-dashboard')} className="flex-1 bg-gray-200 text-gray-700 py-3 rounded-lg hover:bg-gray-300 transition font-semibold">Cancel</button>
                    </div>
                </form>
            </div>
        </DashboardLayout>
    );
}

export default UpdatePrescriptionPage;