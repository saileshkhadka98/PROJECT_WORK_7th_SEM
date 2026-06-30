import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import API from '../services/api';

function RegisterPage() {
    const navigate = useNavigate();
    const [formData, setFormData] = useState({
        username: '',
        email: '',
        phone: '',
        password: '',
        password2: '',
        role: 'patient',
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    // NEW: State to track if registration was successful
    const [isRegistered, setIsRegistered] = useState(false); 

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (formData.password !== formData.password2) {
            return setError("Passwords do not match");
        }
        
        setLoading(true);
        setError('');
        try {
            const response = await API.post('/auth/register/', formData);
            
            // FIXED: Do not save tokens or navigate to dashboard yet.
            // Just set success state to show the "Check Email" UI.
            setIsRegistered(true);
            
        } catch (err) {
            if (err.response && err.response.data) {
                const errors = err.response.data;
                const firstError = Object.values(errors)[0];
                setError(Array.isArray(firstError) ? firstError[0] : firstError);
            } else {
                setError('Registration failed. Please check your details.');
            }
        } finally {
            setLoading(false);
        }
    };

    // NEW: Success UI - This prevents the dashboard from loading and triggering 401s
    if (isRegistered) {
        return (
            <div className="min-h-screen bg-gradient-to-tr from-[#e2e8f0] via-[#f1f5f9] to-[#e2e8f0] flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl shadow-2xl p-12 max-w-md w-full text-center border border-slate-100">
                    <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                        <span className="material-icons text-green-600 text-4xl">email</span>
                    </div>
                    <h2 className="text-2xl font-bold text-slate-800 mb-4 tracking-tight">Verify Your Email</h2>
                    <p className="text-slate-600 mb-6 leading-relaxed">
                        Namaste <span className="font-semibold text-blue-700">{formData.username}</span>! 
                        A verification link has been sent to <span className="font-medium text-slate-800">{formData.email}</span>.
                    </p>
                    <div className="bg-blue-50 p-4 rounded-xl mb-8 text-sm text-blue-800 text-left">
                        <strong>Note:</strong> You must activate your account via email before you can login to the Smart Clinic dashboard.
                    </div>
                    <button
                        onClick={() => navigate('/login')}
                        className="w-full bg-blue-700 text-white py-3.5 rounded-xl font-bold shadow-lg hover:bg-blue-800 transition-all"
                    >
                        Return to Login
                    </button>
                </div>
            </div>
        );
    }

    // ORIGINAL: The form only shows if isRegistered is false
    return (
        <div className="min-h-screen bg-gradient-to-tr from-[#e2e8f0] via-[#f1f5f9] to-[#e2e8f0] flex items-center justify-center p-4 font-sans">
            <div className="bg-white rounded-2xl shadow-2xl flex overflow-hidden max-w-4xl w-full border border-slate-100">
                
                {/* Left Side: Branding */}
                <div className="hidden md:flex md:w-1/2 bg-gradient-to-br from-blue-700 to-indigo-900 p-12 text-white flex-col justify-between">
                    <div>
                        <h2 className="text-3xl font-bold mb-2 tracking-tight">Join Smart Clinic</h2>
                        <p className="text-blue-100 italic opacity-90 text-sm">
                            Step into a hassle-free healthcare experience.
                        </p>
                    </div>
                    
                    <div className="space-y-5">
                        <div className="flex items-center gap-4 bg-white/10 p-4 rounded-xl backdrop-blur-md border border-white/20">
                            <span className="material-icons text-blue-200">event_note</span>
                            <span className="text-sm font-medium">Online Appointment Booking</span>
                        </div>
                        <div className="flex items-center gap-4 bg-white/10 p-4 rounded-xl backdrop-blur-md border border-white/20">
                            <span className="material-icons text-blue-200">hourglass_top</span>
                            <span className="text-sm font-medium">Live Wait-Time Updates</span>
                        </div>
                        <div className="flex items-center gap-4 bg-white/10 p-4 rounded-xl backdrop-blur-md border border-white/20">
                            <span className="material-icons text-blue-200">assignment_ind</span>
                            <span className="text-sm font-medium">Personal Health Dashboard</span>
                        </div>
                    </div>

                    <div className="space-y-1">
                        <p className="text-[10px] text-blue-200 opacity-60 uppercase tracking-widest">
                            Built for Efficiency
                        </p>
                        <p className="text-[10px] text-blue-200 opacity-60 uppercase tracking-widest font-bold">
                            Pokhara, Nepal
                        </p>
                    </div>
                </div>

                {/* Right Side: Register Form */}
                <div className="w-full md:w-1/2 p-8 lg:p-12 bg-white">
                    <div className="mb-8 text-center md:text-left">
                        <h3 className="text-2xl font-bold text-slate-800 tracking-tight">Patient Registration</h3>
                        <p className="text-slate-500 mt-2 text-sm">Create an account to start managing your visits</p>
                    </div>

                    {error && (
                        <div className="bg-red-50 border-l-4 border-red-500 text-red-700 p-4 rounded-r-lg mb-6 text-sm flex items-start gap-3">
                            <span className="material-icons text-[18px]">error_outline</span>
                            <span>{error}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-slate-700 mb-1 text-xs font-bold uppercase tracking-wider">Username</label>
                                <input
                                    type="text"
                                    name="username"
                                    value={formData.username}
                                    onChange={handleChange}
                                    placeholder="Enter your username"
                                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 outline-none transition-all bg-slate-50/50"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-slate-700 mb-1 text-xs font-bold uppercase tracking-wider">Phone</label>
                                <input
                                    type="text"
                                    name="phone"
                                    value={formData.phone}
                                    onChange={handleChange}
                                    placeholder="98XXXXXXXX"
                                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 outline-none transition-all bg-slate-50/50"
                                    required
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-slate-700 mb-1 text-xs font-bold uppercase tracking-wider">Email Address</label>
                            <input
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="name@example.com"
                                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 outline-none transition-all bg-slate-50/50"
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-slate-700 mb-1 text-xs font-bold uppercase tracking-wider">Password</label>
                            <div className="relative">
                                <input
                                    type={showPassword ? "text" : "password"}
                                    name="password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    placeholder="••••••••"
                                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 outline-none transition-all bg-slate-50/50"
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600 transition-colors h-full flex items-center"
                                >
                                    <span className="material-icons text-[20px] select-none">
                                        {showPassword ? "visibility" : "visibility_off"}
                                    </span>
                                </button>
                            </div>
                        </div>

                        <div>
                            <label className="block text-slate-700 mb-1 text-xs font-bold uppercase tracking-wider">Confirm Password</label>
                            <input
                                type="password"
                                name="password2"
                                value={formData.password2}
                                onChange={handleChange}
                                placeholder="••••••••"
                                className={`w-full border rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 transition-all bg-slate-50/50 ${
                                    formData.password2 && formData.password !== formData.password2
                                        ? "border-red-300 focus:ring-red-500"
                                        : "border-slate-200 focus:ring-blue-500"
                                }`}
                                required
                            />
                            {formData.password2 && formData.password !== formData.password2 && (
                                <p className="text-[10px] text-red-500 mt-1 font-medium italic">Passwords do not match yet</p>
                            )}
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-blue-700 text-white py-3.5 rounded-xl font-bold shadow-lg shadow-blue-100 hover:bg-blue-800 transform active:scale-[0.98] transition-all disabled:opacity-70 mt-4 flex items-center justify-center gap-3"
                        >
                            {loading ? (
                                <>
                                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                    <span>Registering...</span>
                                </>
                            ) : (
                                "Sign Up"
                            )}
                        </button>
                    </form>

                    <div className="mt-8 pt-6 border-t border-slate-100 text-center">
                        <p className="text-slate-500 text-sm">
                            Already have an account?{' '}
                            <Link to="/login" className="text-blue-700 font-bold hover:underline ml-1">
                                Login
                            </Link>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default RegisterPage;