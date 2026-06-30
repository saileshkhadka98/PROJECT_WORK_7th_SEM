import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import API from "../services/api";

function LoginPage() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // States for Forgot Password toggle
  const [isForgotView, setIsForgotView] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetMessage, setResetMessage] = useState("");

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await API.post("/auth/login/", formData);
      localStorage.setItem("token", response.data.access);
      
      localStorage.setItem("role", response.data.role);
      localStorage.setItem("username", response.data.username);
      localStorage.setItem("user_id", response.data.user_id || response.data.id);

      const role = response.data.role;
      if (role === "patient") navigate("/patient-dashboard");
      else if (role === "doctor") navigate("/doctor-dashboard");
      else if (role === "receptionist") navigate("/receptionist-dashboard");
    } catch (err) {
      if (err.response && err.response.data) {
        const errors = err.response.data;
        const firstError = Object.values(errors)[0];
        setError(Array.isArray(firstError) ? firstError[0] : firstError);
      } else {
        setError("Invalid username or password");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetRequest = async (e) => {
    e.preventDefault();
    setLoading(true);
    setResetMessage("");
    try {
      await API.post("/auth/password-reset-request/", { email: resetEmail });
      setResetMessage("Check your email for the reset link!");
    } catch (err) {
      setResetMessage("Error: Email not found or server issue.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans">
      <div className="bg-white rounded-2xl shadow-2xl flex overflow-hidden max-w-4xl w-full border border-slate-100">
        
        {/* Left Side: Branding (Kept Original) */}
        <div className="hidden md:flex md:w-1/2 bg-gradient-to-br from-blue-600 to-indigo-800 p-12 text-white flex-col justify-between">
          <div>
            <h2 className="text-3xl font-bold mb-2 tracking-tight">Smart Clinic</h2>
            <p className="text-blue-100 italic opacity-90 text-sm">
              Advanced Patient Flow & Queue Optimization
            </p>
          </div>
          
          <div className="space-y-5">
            <div className="flex items-center gap-4 bg-white/10 p-4 rounded-xl backdrop-blur-md border border-white/20 transition-transform hover:scale-105">
              <span className="material-icons text-blue-200">groups</span>
              <span className="text-sm font-medium">Online Appointments Booking</span>
            </div>
            <div className="flex items-center gap-4 bg-white/10 p-4 rounded-xl backdrop-blur-md border border-white/20 transition-transform hover:scale-105">
              <span className="material-icons text-blue-200">priority_high</span>
              <span className="text-sm font-medium">Dynamic Priority-Based Queuing</span>
            </div>
            <div className="flex items-center gap-4 bg-white/10 p-4 rounded-xl backdrop-blur-md border border-white/20 transition-transform hover:scale-105">
              <span className="material-icons text-blue-200">update</span>
              <span className="text-sm font-medium">Estimated Consultation Time (ECT)</span>
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-[10px] text-blue-200 opacity-60 uppercase tracking-widest">
               © 2026 Smart Clinic Management System | Developed by Team SAM
            </p>
          </div>
        </div>

        {/* Right Side: Form Container */}
        <div className="w-full md:w-1/2 p-10 lg:p-14 bg-white">
          {!isForgotView ? (
            /* --- LOGIN VIEW --- */
            <>
              <div className="mb-10 text-center md:text-left">
                <h3 className="text-2xl font-bold text-slate-800 tracking-tight">Login</h3>
                <p className="text-slate-500 mt-2 text-sm">Enter your credentials to access the system</p>
              </div>

              {error && (
                <div className="bg-red-50 border-l-4 border-red-500 text-red-700 p-4 rounded-r-lg mb-6 text-sm flex items-start gap-3">
                  <span className="material-icons text-[18px]">error_outline</span>
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="block text-slate-700 mb-2 text-xs font-bold uppercase tracking-wider">
                    Username
                  </label>
                  <input
                    type="text"
                    name="username"
                    value={formData.username}
                    onChange={handleChange}
                    placeholder="Enter your username"
                    className="w-full border border-slate-200 rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all outline-none bg-slate-50/50"
                    required
                  />
                </div>

                <div>
                  <label className="block text-slate-700 mb-2 text-xs font-bold uppercase tracking-wider">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="Enter your password"
                      className="w-full border border-slate-200 rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all outline-none bg-slate-50/50"
                      required
                    />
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
                  {/* Correctly Placed Forgot Password Link */}
                  <div className="flex justify-end mt-2">
                    <button 
                      type="button"
                      onClick={() => setIsForgotView(true)}
                      className="text-xs font-bold text-blue-600 hover:text-blue-700 uppercase tracking-wider transition-colors"
                    >
                      Forgot Password?
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-blue-600 text-white py-4 rounded-xl font-bold shadow-lg shadow-blue-100 hover:bg-blue-700 hover:shadow-blue-200 transform active:scale-[0.98] transition-all disabled:opacity-70 mt-2 flex items-center justify-center"
                >
                  {loading ? "Authenticating..." : "Sign In"}
                </button>
              </form>
            </>
          ) : (
            /* --- RESET PASSWORD VIEW --- */
            <>
              <div className="mb-10 text-center md:text-left">
                <h3 className="text-2xl font-bold text-slate-800 tracking-tight">Reset Password</h3>
                <p className="text-slate-500 mt-2 text-sm">We'll send a recovery link to your email</p>
              </div>

              {resetMessage && (
                <div className={`p-4 rounded-xl mb-6 text-sm ${resetMessage.includes('Check') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                  {resetMessage}
                </div>
              )}

              <form onSubmit={handleResetRequest} className="space-y-6">
                <div>
                  <label className="block text-slate-700 mb-2 text-xs font-bold uppercase tracking-wider">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full border border-slate-200 rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all outline-none bg-slate-50/50"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-blue-600 text-white py-4 rounded-xl font-bold shadow-lg shadow-blue-100 hover:bg-blue-700 transition-all disabled:opacity-70"
                >
                  {loading ? "Sending..." : "Send Reset Link"}
                </button>

                <button 
                  type="button"
                  onClick={() => setIsForgotView(false)}
                  className="w-full text-slate-500 font-medium text-sm hover:text-slate-800 transition-all"
                >
                  Back to Login
                </button>
              </form>
            </>
          )}

          <div className="mt-10 pt-8 border-t border-slate-100 text-center">
            <p className="text-slate-500 text-sm">
              Don't have an account?{" "}
              <Link to="/register" className="text-blue-600 font-bold hover:underline ml-1">
                Register as a Patient
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;