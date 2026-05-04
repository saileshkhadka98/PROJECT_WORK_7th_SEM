import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import API from '../services/api';

const PasswordResetConfirm = () => {
    const { uid, token } = useParams();
    const [newPassword, setNewPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false); // Toggle state
    const [status, setStatus] = useState({ type: '', message: '' });
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleReset = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            await API.post('/auth/password-reset-confirm/', {
                uid: uid,
                token: token,
                new_password: newPassword
            });
            setStatus({ type: 'success', message: 'Password reset successful! Redirecting to login...' });
            setTimeout(() => navigate('/'), 3000);
        } catch (error) {
            setStatus({ type: 'error', message: 'This link is invalid or has expired.' });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans">
            <div className="bg-white rounded-2xl shadow-2xl p-10 max-w-md w-full border border-slate-100">
                <div className="mb-8 text-center">
                    <h3 className="text-2xl font-bold text-slate-800 tracking-tight">Set New Password</h3>
                    <p className="text-slate-500 mt-2 text-sm">Please enter your new secure password below.</p>
                </div>

                {status.message && (
                    <div className={`p-4 rounded-xl mb-6 text-sm ${
                        status.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
                    }`}>
                        {status.message}
                    </div>
                )}

                <form onSubmit={handleReset} className="space-y-6">
                    <div>
                        <label className="block text-slate-700 mb-2 text-xs font-bold uppercase tracking-wider">
                            New Password
                        </label>
                        <div className="relative">
                            <input
                                type={showPassword ? "text" : "password"}
                                placeholder="••••••••"
                                className="w-full border border-slate-200 rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all outline-none bg-slate-50/50"
                                onChange={(e) => setNewPassword(e.target.value)}
                                required
                            />
                            {/* Visibility Toggle Button */}
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600 transition-colors flex items-center"
                            >
                                <span className="material-icons text-[20px] select-none">
                                    {showPassword ? "visibility" : "visibility_off"}
                                </span>
                            </button>
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-blue-600 text-white py-4 rounded-xl font-bold shadow-lg shadow-blue-100 hover:bg-blue-700 transform active:scale-[0.98] transition-all disabled:opacity-70 flex items-center justify-center"
                    >
                        {loading ? "Updating..." : "Reset Password"}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default PasswordResetConfirm;