import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import API from '../services/api'; // Using your existing API service

const VerifyEmail = () => {
    const { uid, token } = useParams();
    const navigate = useNavigate();
    const [status, setStatus] = useState('verifying'); // verifying, success, error

    useEffect(() => {
        const verifyAccount = async () => {
            try {
                // This calls the VerifyEmailView you added to Django earlier
                await API.post('/auth/verify-email/', { uid, token });
                setStatus('success');
                // Automatically send them to login after 3 seconds of success
                setTimeout(() => navigate('/login'), 3500);
            } catch (err) {
                console.error("Verification failed:", err.response?.data);
                setStatus('error');
            }
        };

        if (uid && token) {
            verifyAccount();
        }
    }, [uid, token, navigate]);

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans">
            <div className="bg-white rounded-2xl shadow-xl p-10 max-w-md w-full text-center border border-slate-100">
                
                {status === 'verifying' && (
                    <div className="space-y-4">
                        <div className="w-16 h-16 border-4 border-blue-100 border-t-blue-600 rounded-full animate-spin mx-auto"></div>
                        <h2 className="text-2xl font-bold text-slate-800">Confirming Activation</h2>
                        <p className="text-slate-500">Please wait while we verify your credentials with Smart Clinic...</p>
                    </div>
                )}

                {status === 'success' && (
                    <div className="space-y-4">
                        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <span className="material-icons text-green-600 text-4xl">verified_user</span>
                        </div>
                        <h2 className="text-2xl font-bold text-slate-800">Account Verified!</h2>
                        <p className="text-slate-600">Your account is now active. You can now access the queue and book appointments.</p>
                        <p className="text-sm text-blue-600 font-medium">Redirecting to login page...</p>
                    </div>
                )}

                {status === 'error' && (
                    <div className="space-y-4">
                        <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <span className="material-icons text-red-600 text-4xl">report_problem</span>
                        </div>
                        <h2 className="text-2xl font-bold text-slate-800">Link Invalid</h2>
                        <p className="text-slate-600">This link may have expired or has already been used.</p>
                        <Link 
                            to="/register" 
                            className="inline-block mt-4 text-blue-700 font-bold hover:underline"
                        >
                            Try Registering Again
                        </Link>
                    </div>
                )}
            </div>
        </div>
    );
};

export default VerifyEmail;