import { useRef } from 'react'

export default function PrescriptionDetailModal({ prescription, onClose, role }) {
    const printRef = useRef()

    if (!prescription) return null

    const issued = new Date(prescription.issued_at).toLocaleDateString(
        'en-US', { year: 'numeric', month: 'long', day: 'numeric' }
    )

    const handlePrint = () => {
        const content = printRef.current.innerHTML
        const orig = document.body.innerHTML
        document.body.innerHTML = `
            <style>
                body { font-family: Arial, sans-serif; margin: 20px; }
                table { width: 100%; border-collapse: collapse; }
                th { background: #1e40af; color: white; padding: 8px; text-align: left; }
                td { padding: 8px; border-bottom: 1px solid #e5e7eb; }
                .header { text-align: center; border-bottom: 2px solid #1e40af; padding-bottom: 12px; margin-bottom: 16px; }
                .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px; }
                .info-box { background: #f0f9ff; border: 1px solid #bae6fd; padding: 12px; border-radius: 8px; }
                .section-label { font-size: 11px; font-weight: bold; text-transform: uppercase; color: #64748b; margin-bottom: 4px; }
                .section-value { font-size: 14px; color: #1e293b; background: #f8fafc; border: 1px solid #e2e8f0; padding: 8px; border-radius: 4px; }
                .footer { border-top: 2px dashed #cbd5e1; margin-top: 24px; padding-top: 16px; display: flex; justify-content: space-between; }
                .sig-line { border-bottom: 1px solid #94a3b8; width: 160px; margin-top: 40px; margin-bottom: 4px; }
            </style>
            ${content}
        `
        window.print()
        document.body.innerHTML = orig
        window.location.reload()
    }

    const accentColor = role === 'doctor' ? 'emerald' : 'blue'

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">

                {/* Action bar */}
                <div className="flex justify-between items-center px-6 pt-5 pb-3 border-b border-gray-100">
                    <h2 className="text-lg font-bold text-gray-800">
                        Prescription Detail
                    </h2>
                    <div className="flex gap-2">
                        <button
                            onClick={handlePrint}
                            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold transition"
                        >
                            🖨️ Print / Save PDF
                        </button>
                        <button
                            onClick={onClose}
                            className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg text-sm font-semibold transition"
                        >
                            ✕ Close
                        </button>
                    </div>
                </div>

                {/* Printable area */}
                <div ref={printRef} className="px-6 pb-6 pt-4">

                    {/* Clinic header */}
                    <div className="header text-center border-b-2 border-blue-700 pb-4 mb-5">
                        <h1 className="text-2xl font-bold text-blue-800 tracking-wide">
                            SMART CLINIC
                        </h1>
                        <p className="text-sm text-gray-500">Smart Clinic Management System</p>
                        <p className="text-xs text-gray-400 mt-1">Pokhara, Nepal</p>
                    </div>

                    {/* Rx title + date */}
                    <div className="flex justify-between items-start mb-5">
                        <div>
                            <h2 className="text-base font-bold text-gray-800 uppercase tracking-widest">
                                Medical Prescription
                            </h2>
                            <p className="text-xs text-gray-400 mt-1">
                                Rx — Digitally generated prescription
                            </p>
                        </div>
                        <div className="text-right">
                            <p className="text-xs text-gray-500">Date Issued</p>
                            <p className="text-sm font-semibold text-gray-700">{issued}</p>
                            <p className="text-xs text-gray-400 mt-1">
                                Rx #{String(prescription.id).padStart(5, '0')}
                            </p>
                        </div>
                    </div>

                    {/* Patient + Doctor info grid */}
                    <div className="info-grid grid grid-cols-2 gap-4 mb-5">
                        <div className="info-box bg-blue-50 rounded-xl p-4 border border-blue-100">
                            <p className="section-label text-xs font-semibold text-blue-500 uppercase tracking-wide mb-2">
                                Patient
                            </p>
                            <p className="text-base font-bold text-gray-800">
                                {prescription.patient_username || '—'}
                            </p>
                            {prescription.appointment && (
                                <p className="text-xs text-gray-400 mt-1">
                                    Appointment #{prescription.appointment}
                                </p>
                            )}
                            {!prescription.appointment && (
                                <p className="text-xs text-gray-400 mt-1">Walk-in visit</p>
                            )}
                        </div>
                        <div className="info-box bg-green-50 rounded-xl p-4 border border-green-100">
                            <p className="section-label text-xs font-semibold text-green-600 uppercase tracking-wide mb-2">
                                Prescribing Doctor
                            </p>
                            <p className="text-base font-bold text-gray-800">
                                Dr. {prescription.doctor_username || '—'}
                            </p>
                            {prescription.doctor_specialization && (
                                <p className="text-sm text-gray-500 mt-1">
                                    {prescription.doctor_specialization}
                                </p>
                            )}
                        </div>
                    </div>

                    <hr className="border-dashed border-gray-300 mb-5" />

                    {/* Symptoms */}
                    {prescription.symptoms && (
                        <div className="mb-4">
                            <p className="section-label text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                                Chief Complaints / Symptoms
                            </p>
                            <p className="section-value text-sm text-gray-700 bg-gray-50 rounded-lg p-3 border border-gray-200">
                                {prescription.symptoms}
                            </p>
                        </div>
                    )}

                    {/* Diagnosis */}
                    {prescription.diagnosis && (
                        <div className="mb-4">
                            <p className="section-label text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                                Diagnosis
                            </p>
                            <p className="section-value text-sm text-gray-700 bg-yellow-50 rounded-lg p-3 border border-yellow-200 font-medium">
                                {prescription.diagnosis}
                            </p>
                        </div>
                    )}

                    {/* Medicines table */}
                    <div className="mb-4">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                            Prescribed Medicines
                        </p>
                        {prescription.medicines && prescription.medicines.length > 0 ? (
                            <table className="w-full text-sm border-collapse">
                                <thead>
                                    <tr className="bg-blue-700 text-white">
                                        <th className="text-left px-3 py-2 rounded-tl-lg">#</th>
                                        <th className="text-left px-3 py-2">Medicine Name</th>
                                        <th className="text-left px-3 py-2">Dosage</th>
                                        <th className="text-left px-3 py-2">Frequency</th>
                                        <th className="text-left px-3 py-2 rounded-tr-lg">Duration</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {prescription.medicines.map((med, idx) => (
                                        <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                                            <td className="px-3 py-2 border-b border-gray-100 text-gray-400">{idx + 1}</td>
                                            <td className="px-3 py-2 border-b border-gray-100 font-semibold text-gray-800">{med.name || '—'}</td>
                                            <td className="px-3 py-2 border-b border-gray-100 text-gray-600">{med.dosage || '—'}</td>
                                            <td className="px-3 py-2 border-b border-gray-100 text-gray-600">{med.frequency || '—'}</td>
                                            <td className="px-3 py-2 border-b border-gray-100 text-gray-600">{med.duration || '—'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : (
                            <p className="text-sm text-gray-400 italic">No medicines prescribed.</p>
                        )}
                    </div>

                    {/* Instructions */}
                    {prescription.instructions && (
                        <div className="mb-4">
                            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                                Special Instructions
                            </p>
                            <p className="text-sm text-gray-700 bg-orange-50 rounded-lg p-3 border border-orange-200">
                                ⚠️ {prescription.instructions}
                            </p>
                        </div>
                    )}

                    {/* Follow-up */}
                    {prescription.follow_up_date && (
                        <div className="mb-5">
                            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                                Follow-up Date
                            </p>
                            <p className="text-sm font-semibold text-blue-700 bg-blue-50 rounded-lg p-3 border border-blue-200">
                                📅 {new Date(prescription.follow_up_date).toLocaleDateString(
                                    'en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }
                                )}
                            </p>
                        </div>
                    )}

                    {/* Signature footer */}
                    <div className="footer border-t-2 border-dashed border-gray-300 pt-5 mt-5">
                        <div className="text-center">
                            <p className="text-sm font-bold text-gray-800">
                                Dr. {prescription.doctor_username}
                            </p>
                            {prescription.doctor_specialization && (
                                <p className="text-xs text-gray-500">
                                    {prescription.doctor_specialization}
                                </p>
                            )}
                            <div className="sig-line border-b border-gray-400 w-40 mt-6 mb-1"></div>
                            <p className="text-xs text-gray-500">Doctor Signature & Stamp</p>
                        </div>
                    </div>
                    <p className="text-center text-xs text-gray-400 mt-4">
                        Digitally generated — Smart Clinic Management System | {issued} | Rx #{String(prescription.id).padStart(5, '0')}
                    </p>
                </div>
            </div>
        </div>
    )
}