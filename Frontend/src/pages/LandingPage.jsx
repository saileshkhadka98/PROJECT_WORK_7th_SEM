import { useRef } from 'react';
import { Link } from 'react-router-dom';

function LandingPage() {
    const homeRef = useRef(null);
    const featuresRef = useRef(null);
    const stepsRef = useRef(null);

    const scrollToSection = (elementRef) => {
        window.scrollTo({
            top: elementRef.current.offsetTop - 80,
            behavior: 'smooth',
        });
    };

    return (
        <div className="min-h-screen bg-[#F0F7FF] font-sans selection:bg-blue-200">

            {/* Navbar - Stronger blue emphasis */}
            <nav className="bg-white/95 backdrop-blur-md border-b border-blue-100 px-8 py-4 flex justify-between items-center sticky top-0 z-50 shadow-sm">
                <div 
                    onClick={() => scrollToSection(homeRef)} 
                    className="flex items-center gap-2 cursor-pointer group"
                >
                    <div className="bg-blue-600 p-1.5 rounded-lg shadow-lg shadow-blue-300 transition-transform group-hover:scale-105">
                        <span className="material-icons text-white text-xl">medical_services</span>
                    </div>
                    <h1 className="text-xl font-black tracking-tighter uppercase italic text-slate-800">
                        Smart<span className="text-blue-600">Clinic</span>
                    </h1>
                </div>

                <div className="hidden md:flex gap-8 items-center mr-auto ml-12">
                    <button onClick={() => scrollToSection(homeRef)} className="text-sm font-black text-blue-900/60 hover:text-blue-600 transition">Home</button>
                    <button onClick={() => scrollToSection(featuresRef)} className="text-sm font-black text-blue-900/60 hover:text-blue-600 transition">Features</button>
                    <button onClick={() => scrollToSection(stepsRef)} className="text-sm font-black text-blue-900/60 hover:text-blue-600 transition">Process</button>
                </div>

                <div className="flex gap-4">
                    <Link to="/login" className="px-4 py-2 text-sm font-bold text-blue-800 hover:text-blue-600 transition">Login</Link>
                    <Link to="/register" className="bg-blue-600 text-white px-6 py-2.5 rounded-xl text-sm font-bold hover:bg-blue-700 transition shadow-lg shadow-blue-200">
                        Register
                    </Link>
                </div>
            </nav>

            {/* Home Section - Deeper blue atmospheric gradients */}
            <div ref={homeRef} className="relative py-32 px-8 text-center overflow-hidden bg-gradient-to-b from-blue-100 via-blue-50/50 to-[#F0F7FF]">
                {/* Intensified blue ambient glows */}
                <div className="absolute -top-24 -left-24 w-[600px] h-[600px] bg-blue-400/20 rounded-full blur-[140px]"></div>
                <div className="absolute top-1/2 -right-24 w-[500px] h-[500px] bg-cyan-300/20 rounded-full blur-[120px]"></div>
                
                <div className="relative z-10 space-y-10">
                    <div className="inline-flex items-center gap-2 bg-blue-600/10 border border-blue-200 px-5 py-2 rounded-full shadow-sm shadow-blue-100">
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse"></span>
                        <span className="text-blue-800 text-[11px] font-black uppercase tracking-[0.2em]">Clinic Management </span>
                    </div>

                    <h2 className="text-6xl md:text-8xl font-black mb-6 tracking-tighter leading-[0.9] text-slate-900">
                        Healthcare <br/>
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-700 via-blue-600 to-blue-500">without the wait.</span>
                    </h2>
                    
                    <p className="text-lg md:text-xl text-blue-900/60 mb-12 max-w-2xl mx-auto font-bold leading-relaxed">
                        A modern, priority-based management system for Nepal's clinics. 
                        Track your queue live and access your digital health records instantly.
                    </p>
                    
                    <div className="flex justify-center gap-5">
                        <Link to="/register" className="bg-blue-600 text-white px-12 py-5 rounded-2xl font-black text-xl hover:bg-blue-700 transition-all shadow-2xl shadow-blue-300/40">
                            Book Appointment
                        </Link>
                        <button onClick={() => scrollToSection(featuresRef)} className="bg-white border-2 border-blue-200 text-blue-700 px-12 py-5 rounded-2xl font-black text-xl hover:bg-blue-50 transition shadow-sm">
                            Learn More
                        </button>
                    </div>
                </div>
            </div>

            {/* Features Section - Tinted Blue Background */}
            <div ref={featuresRef} className="py-24 px-8 bg-[#E6F0FF]">
                <h3 className="text-4xl font-black text-center text-blue-900 mb-16 tracking-tight">System Features</h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-8 max-w-7xl mx-auto">
                    <FeatureCard emoji="📅" title="Online Appointment" desc="Book slots with preferred doctors and specific time windows." />
                    <FeatureCard emoji="🎫" title="Smart Queue" desc="Priority-based management with real-time Estimated Consultation Time." />
                    <FeatureCard emoji="💊" title="Digital Rx" desc="Doctors issue digital prescriptions accessible instantly via your dashboard." />
                    <FeatureCard emoji="🩺" title="Specialists" desc="Access general physicians and specialists across multiple departments." />
                </div>
            </div>

            {/* Process Section - High Contrast White to Blue transition */}
            <div ref={stepsRef} className="py-24 px-8 bg-white border-y border-blue-100">
                <h3 className="text-4xl font-black text-center text-blue-900 mb-20 tracking-tight">How it Works</h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-12 max-w-6xl mx-auto">
                    <StepItem number="1" title="Register" desc="Create your secure patient account." />
                    <StepItem number="2" title="Book" desc="Choose your clinic and get a live digital token." />
                    <StepItem number="3" title="Track" desc="Monitor your queue position live from home." />
                    <StepItem number="4" title="Consult" desc="Visit the doctor and receive digital records." />
                </div>
            </div>

            {/* Footer - Strong Clinical Blue Branding */}
            <footer className="bg-blue-900 py-20 px-8 text-center text-white">
                <div 
                    onClick={() => scrollToSection(homeRef)}
                    className="cursor-pointer group inline-block mb-10"
                >
                    <p className="font-black text-4xl tracking-tighter italic uppercase text-white group-hover:text-blue-300 transition-colors">Smart Clinic</p>
                    <div className="w-16 h-1 bg-blue-400 mx-auto rounded-full mt-2"></div>
                </div>
                
                <div className="space-y-6">
                    <p className="text-blue-200 font-bold text-xs uppercase tracking-[0.6em]">
                        © 2026 Smart Clinic -Team AMS • Pokhara, Nepal
                    </p>
                    
                </div>
            </footer>
        </div>
    );
}

/* Helper Components with Blue Emphasis */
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