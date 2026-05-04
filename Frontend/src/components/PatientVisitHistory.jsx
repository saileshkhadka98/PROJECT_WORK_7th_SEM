import React, { useState, useEffect, useCallback } from 'react';
import API from '../services/api';

const PatientVisitHistory = ({ isStaff = false, onViewPrescription }) => {
    const [history, setHistory] = useState([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);

    const loadHistory = useCallback(async (query = "") => {
        setLoading(true);
        try {
            const url = query 
                ? `/medical/visit-history/?search=${encodeURIComponent(query)}` 
                : `/medical/visit-history/`;
            
            const res = await API.get(url);
            
            if (Array.isArray(res.data)) {
                // Filter out cancelled visits as per original requirement[cite: 5]
                const relevantData = res.data.filter(item => item.status !== "cancelled");
                setHistory(relevantData);
            } else {
                setHistory([]);
            }
        } catch (err) {
            console.error("History fetch error:", err);
            setHistory([]); 
        } finally {
            setLoading(false);
        }
    }, []); 

    useEffect(() => {
        loadHistory();
    }, [loadHistory]);

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && isStaff) {
            loadHistory(search);
        }
    };

    return (
        <div className="bg-white rounded-xl shadow-sm p-6 font-['Inter']">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
                <div>
                    <h3 className="text-xl font-bold text-gray-800">
                        {isStaff ? "Global Visit History" : "My Visit History"}
                    </h3>
                    <p className="text-sm text-gray-500">View and track past clinical consultations</p>
                </div>
                
                {isStaff && (
                    <div className="flex gap-2 w-full md:w-auto">
                        <input 
                            type="text" 
                            placeholder="Search Name or Phone..." 
                            className="flex-1 md:w-64 border border-gray-300 rounded-lg px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onKeyDown={handleKeyDown}
                        />
                        <button 
                            onClick={() => loadHistory(search)}
                            className="bg-blue-700 text-white px-5 py-2 rounded-lg text-sm font-semibold hover:bg-blue-800 transition"
                        >
                            Search
                        </button>
                    </div>
                )}
            </div>

            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="border-b-2 border-gray-100 text-gray-500 text-xs uppercase tracking-wider">
                            <th className="py-4 px-3">Date</th>
                            {isStaff && <th className="py-4 px-3">Patient</th>}
                            <th className="py-4 px-3">Doctor</th>
                            <th className="py-4 px-3">Payment</th>
                            <th className="py-4 px-3 text-center">Medical Records</th>
                        </tr>
                    </thead>
                    <tbody className="text-gray-700 text-sm">
                        {loading ? (
                            <tr>
                                <td colSpan={isStaff ? 5 : 4} className="py-12 text-center text-gray-400 italic">Fetching records...</td>
                            </tr>
                        ) : history.length === 0 ? (
                            <tr>
                                <td colSpan={isStaff ? 5 : 4} className="py-12 text-center text-gray-400 italic bg-gray-50">No records found.</td>
                            </tr>
                        ) : (
                            history.map((item) => (
                                <tr key={item.id} className="border-b border-gray-50 hover:bg-blue-50/30 transition-colors">
                                    <td className="py-4 px-3 font-medium">
                                        {new Date(item.date).toLocaleDateString()}
                                    </td>
                                    {isStaff && (
                                        <td className="py-4 px-3">
                                            <div className="font-semibold">{item.patient_name}</div>
                                            <div className="text-xs text-gray-500">{item.patient_phone}</div>
                                        </td>
                                    )}
                                    <td className="py-4 px-3 text-blue-800 font-medium">{item.doctor}</td>
                                    <td className="py-4 px-3">
                                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${item.paid ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                                            {item.paid ? '✓ PAID' : 'PENDING'}
                                        </span>
                                    </td>
                                    <td className="py-4 px-3 text-center">
                                        {/* CRITICAL FIX: Only show and trigger if has_prescription AND prescription_id is present[cite: 5] */}
                                        {item.has_prescription && item.prescription_id ? (
                                            <button 
                                                onClick={() => onViewPrescription(item.prescription_id)}
                                                className="text-blue-600 font-bold hover:underline"
                                            >
                                                <span>💊</span> View Rx
                                            </button>
                                        ) : (
                                            <span className="text-gray-400 text-xs italic">No Record</span>
                                        )}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default PatientVisitHistory;
