// Frontend/src/pages/PaymentSuccess.jsx
import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import API from '../services/api';

const PaymentSuccess = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const [status, setStatus] = useState("verifying");

    useEffect(() => {
        const verifyPayment = async () => {
            const pidx = searchParams.get('pidx');

            if (!pidx) {
                setStatus("error");
                return;
            }

            try {
                // Call your backend verification endpoint
                const res = await API.get(`/payments/khalti/verify/?pidx=${pidx}`);
                
                if (res.data.status === "success") {
                    setStatus("success");
                    setTimeout(() => navigate('/patient-dashboard'), 3000);
                } else {
                    setStatus("failed");
                }
            } catch (err) {
                console.error(err);
                setStatus("error");
            }
        };

        verifyPayment();
    }, [searchParams, navigate]);

    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
            <div className="bg-white rounded-2xl shadow-xl p-10 max-w-md w-full text-center">
                {status === "verifying" && (
                    <>
                        <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-6"></div>
                        <h2 className="text-2xl font-bold text-gray-800">Verifying Payment</h2>
                        <p className="text-gray-600 mt-3">Please wait while we confirm your transaction...</p>
                    </>
                )}

                {status === "success" && (
                    <>
                        <div className="text-6xl mb-6">🎉</div>
                        <h2 className="text-3xl font-bold text-emerald-600">Payment Successful!</h2>
                        <p className="text-gray-600 mt-4">Your payment has been verified successfully.</p>
                        <p className="text-sm text-gray-500 mt-6">Redirecting to dashboard...</p>
                    </>
                )}

                {(status === "failed" || status === "error") && (
                    <>
                        <div className="text-6xl mb-6">❌</div>
                        <h2 className="text-2xl font-bold text-red-600">Payment Verification Failed</h2>
                        <p className="text-gray-600 mt-3">We couldn't verify your payment. Please contact support if amount was deducted.</p>
                        <button 
                            onClick={() => navigate('/patient-dashboard')}
                            className="mt-8 bg-gray-800 text-white px-8 py-3 rounded-xl"
                        >
                            Go to Dashboard
                        </button>
                    </>
                )}
            </div>
        </div>
    );
};

export default PaymentSuccess;