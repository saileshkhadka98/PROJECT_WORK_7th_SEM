import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';

function LandingPage() {
    const homeRef = useRef(null);
    const featuresRef = useRef(null);
    const stepsRef = useRef(null);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const scrollToSection = (elementRef) => {
        window.scrollTo({
            top: elementRef.current.offsetTop - 80,
            behavior: 'smooth',
        });
        setMobileMenuOpen(false);
    };

    return (
        <div className="min-h-screen bg-[#F0F7FF] font-sans selection:bg-blue-200">

            {/* Responsive Navbar */}
            <nav className="bg-white/95 backdrop-blur-md border-b border-blue-100 px-6 py-4 sticky top-0 z-50 shadow-sm">
                <div className="flex justify-between items-center">
                    {/* Logo */}
                    <div 
                        onClick={() => scrollToSection(homeRef)} 
                        className="flex items-center gap-2 cursor-pointer group"
                    >
                        <div className="bg-blue-600 p-2 rounded-xl">
                            <span className="material-icons text-white text-2xl">medical_services</span>
                        </div>
                        <h1 className="text-2xl font-black tracking-tighter text-slate-800">
                            Smart<span className="text-blue-600">Clinic</span>
                        </h1>
                    </div>

                    {/* Desktop Menu */}
                    <div className="hidden md:flex gap-8 items-center">
                        <button onClick={() => scrollToSection(homeRef)} className="text-sm font-semibold text-blue-900/70 hover:text-blue-600 transition">Home</button>
                        <button onClick={() => scrollToSection(featuresRef)} className="text-sm font-semibold text-blue-900/70 hover:text-blue-600 transition">Features</button>
                        <button onClick={() => scrollToSection(stepsRef)} className="text-sm font-semibold text-blue-900/70 hover:text-blue-600 transition">Process</button>
                    </div>

                    {/* Auth + Hamburger */}
                    <div className="flex items-center gap-4">
                        <Link to="/login" className="hidden sm:block px-5 py-2 text-sm font-semibold text-blue-800 hover:text-blue-600 transition">Login</Link>
                        <Link to="/register" className="bg-blue-600 text-white px-6 py-2.5 rounded-2xl text-sm font-bold hover:bg-blue-700 transition">
                            Register
                        </Link>

                        <button 
                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                            className="md:hidden text-3xl text-blue-900"
                        >
                            ☰
                        </button>
                    </div>
                </div>

                {/* Mobile Menu */}
                {mobileMenuOpen && (
                    <div className="md:hidden mt-4 pt-4 border-t border-blue-100 flex flex-col gap-4 text-lg">
                        <button onClick={() => scrollToSection(homeRef)} className="text-left py-2 text-blue-900">Home</button>
                        <button onClick={() => scrollToSection(featuresRef)} className="text-left py-2 text-blue-900">Features</button>
                        <button onClick={() => scrollToSection(stepsRef)} className="text-left py-2 text-blue-900">Process</button>
                        <Link to="/login" className="text-left py-2 text-blue-900">Login</Link>
                    </div>
                )}
            </nav>

            {/* Hero Section */}
            <div ref={homeRef} className="relative py-20 md:py-32 px-6 md:px-8 text-center overflow-hidden bg-gradient-to-b from-blue-100 via-blue-50/50 to-[#F0F7FF]">
                <div className="absolute -top-24 -left-24 w-[600px] h-[600px] bg-blue-400/20 rounded-full blur-[140px]"></div>
                <div className="absolute top-1/2 -right-24 w-[500px] h-[500px] bg-cyan-300/20 rounded-full blur-[120px]"></div>
                
                <div className="relative z-10 space-y-10 max-w-4xl mx-auto">
                    <div className="inline-flex items-center gap-2 bg-blue-600/10 border border-blue-200 px-5 py-2 rounded-full shadow-sm shadow-blue-100">
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse"></span>
                        <span className="text-blue-800 text-[11px] font-black uppercase tracking-[0.2em]">Clinic Management</span>
                    </div>

                    <h2 className="text-5xl md:text-7xl font-black mb-6 tracking-tighter leading-[0.95] text-slate-900">
                        Healthcare <br className="hidden md:block"/>
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-700 via-blue-600 to-blue-500">without the wait.</span>
                    </h2>
                    
                    <p className="text-lg md:text-xl text-blue-900/60 mb-12 max-w-2xl mx-auto font-bold leading-relaxed">
                        A modern, priority-based management system for Nepal's clinics. 
                        Track your queue live and access your digital health records instantly.
                    </p>
                    
                    <div className="flex flex-col sm:flex-row justify-center gap-5">
                        <Link to="/register" className="bg-blue-600 text-white px-10 py-4 rounded-2xl font-black text-xl hover:bg-blue-700 transition-all shadow-2xl shadow-blue-300/40">
                            Book Appointment
                        </Link>
                        <button onClick={() => scrollToSection(featuresRef)} className="bg-white border-2 border-blue-200 text-blue-700 px-10 py-4 rounded-2xl font-black text-xl hover:bg-blue-50 transition shadow-sm">
                            Learn More
                        </button>
                    </div>
                </div>
            </div>

            {/* Features Section */}
            <div ref={featuresRef} className="py-20 px-6 md:px-8 bg-[#E6F0FF]">
                <h3 className="text-4xl font-black text-center text-blue-900 mb-16 tracking-tight">System Features</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 max-w-7xl mx-auto">
                    <FeatureCard emoji="📅" title="Online Appointment" desc="Book slots with preferred doctors and specific time windows." />
                    <FeatureCard emoji="🎫" title="Smart Queue" desc="Priority-based management with real-time Estimated Consultation Time." />
                    <FeatureCard emoji="💊" title="Digital Rx" desc="Doctors issue digital prescriptions accessible instantly via your dashboard." />
                    <FeatureCard emoji="🩺" title="Specialists" desc="Access general physicians and specialists across multiple departments." />
                </div>
            </div>

            {/* Process Section */}
            <div ref={stepsRef} className="py-20 px-6 md:px-8 bg-white border-y border-blue-100">
                <h3 className="text-4xl font-black text-center text-blue-900 mb-20 tracking-tight">How it Works</h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-12 max-w-6xl mx-auto">
                    <StepItem number="1" title="Register" desc="Create your secure patient account." />
                    <StepItem number="2" title="Book" desc="Choose your clinic and get a live digital token." />
                    <StepItem number="3" title="Track" desc="Monitor your queue position live from home." />
                    <StepItem number="4" title="Consult" desc="Visit the doctor and receive digital records." />
                </div>
            </div>

            {/* Footer */}
            <footer className="bg-blue-900 py-20 px-8 text-center text-white">
                <div onClick={() => scrollToSection(homeRef)} className="cursor-pointer group inline-block mb-10">
                    <p className="font-black text-4xl tracking-tighter italic uppercase text-white group-hover:text-blue-300 transition-colors">Smart Clinic</p>
                    <div className="w-16 h-1 bg-blue-400 mx-auto rounded-full mt-2"></div>
                </div>
                <p className="text-blue-200 font-bold text-xs uppercase tracking-[0.6em]">
                    © 2026 Smart Clinic -Team AMS • Pokhara, Nepal
                </p>
            </footer>
        </div>
    );
}

/* Helper Components */
function FeatureCard({ emoji, title, desc }) {
    return (
        <div className="bg-white p-8 rounded-[2.5rem] border-2 border-blue-50 shadow-blue-100/50 hover:shadow-xl hover:border-blue-400 transition-all duration-500 text-center group">
            <div className="bg-blue-600 w-16 h-16 rounded-2xl flex items-center justify-center text-3xl mb-6 mx-auto shadow-lg shadow-blue-200">
                {emoji}
            </div>
            <h4 className="text-xl font-black text-blue-900 mb-3 tracking-tight">{title}</h4>
            <p className="text-blue-800/60 text-sm font-bold leading-relaxed px-2">{desc}</p>
        </div>
    );
}

function StepItem({ number, title, desc }) {
    return (
        <div className="text-center group">
            <div className="bg-white border-4 border-blue-600 text-blue-600 w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-black mx-auto mb-8 shadow-xl shadow-blue-100 group-hover:bg-blue-600 group-hover:text-white transition-all duration-300">
                {number}
            </div>
            <h4 className="font-black text-blue-900 text-xl mb-2 tracking-tight">{title}</h4>
            <p className="text-blue-800/50 text-sm font-bold px-4">{desc}</p>
        </div>
    );
}

export default LandingPage;