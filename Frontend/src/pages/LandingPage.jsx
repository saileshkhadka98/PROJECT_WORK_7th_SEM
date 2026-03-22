import { Link } from 'react-router-dom'

function LandingPage() {
    return (
        <div className="min-h-screen bg-white">

            {/* Navbar */}
            <nav className="bg-blue-900 text-white px-8 py-4 flex justify-between items-center shadow-md">
                <div className="flex items-center gap-2">
                    <span className="text-2xl">🏥</span>
                    <h1 className="text-xl font-bold">Smart Clinic</h1>
                </div>
                <div className="flex gap-4">
                    <Link
                        to="/login"
                        className="bg-white text-blue-900 px-4 py-2 rounded-lg font-semibold hover:bg-gray-100 transition"
                    >
                        Login
                    </Link>
                    <Link
                        to="/register"
                        className="bg-blue-700 text-white px-4 py-2 rounded-lg font-semibold hover:bg-blue-600 transition"
                    >
                        Register
                    </Link>
                </div>
            </nav>

            {/* Hero Section */}
            <div className="text-white py-24 px-8 text-center" style={{background: 'linear-gradient(135deg, #1e3a5f 0%, #1d4ed8 50%, #0ea5e9 100%)'}}>
                <h2 className="text-4xl font-bold mb-4">
                    Smart Clinic Management System
                </h2>
                <p className="text-xl text-blue-200 mb-8 max-w-2xl mx-auto">
                    Digitizing patient queue management, appointment booking,
                    and prescription handling for clinics in Nepal.
                </p>
                <div className="flex justify-center gap-4">
                    <Link
                        to="/register"
                        className="bg-white text-blue-900 px-8 py-3 rounded-lg font-bold hover:bg-gray-100 transition shadow-lg"
                    >
                        Get Started
                    </Link>
                    <Link
                        to="/login"
                        className="border-2 border-white text-white px-8 py-3 rounded-lg font-bold hover:bg-blue-700 transition"
                    >
                        Login
                    </Link>
                </div>
            </div>

            {/* Features Section */}
            <div className="py-16 px-8 bg-gray-50">
                <h3 className="text-3xl font-bold text-center text-gray-800 mb-12">
                    Our Features
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6 max-w-6xl mx-auto">

                    <div className="bg-white p-6 rounded-xl shadow-md border border-gray-100 text-center hover:shadow-lg transition">
                        <div className="text-4xl mb-4">📅</div>
                        <h4 className="text-lg font-bold text-blue-800 mb-2">
                            Online Appointment
                        </h4>
                        <p className="text-gray-600 text-sm">
                            Book appointments online with your preferred doctor
                            and available time slot from anywhere.
                        </p>
                    </div>

                    <div className="bg-white p-6 rounded-xl shadow-md border border-gray-100 text-center hover:shadow-lg transition">
                        <div className="text-4xl mb-4">🎫</div>
                        <h4 className="text-lg font-bold text-blue-800 mb-2">
                            Smart Queue
                        </h4>
                        <p className="text-gray-600 text-sm">
                            Priority-based queue management with real-time
                            Estimated Consultation Time display.
                        </p>
                    </div>

                    <div className="bg-white p-6 rounded-xl shadow-md border border-gray-100 text-center hover:shadow-lg transition">
                        <div className="text-4xl mb-4">💊</div>
                        <h4 className="text-lg font-bold text-blue-800 mb-2">
                            Digital Prescription
                        </h4>
                        <p className="text-gray-600 text-sm">
                            Doctors issue digital prescriptions accessible
                            to patients through their dashboard.
                        </p>
                    </div>

                    <div className="bg-white p-6 rounded-xl shadow-md border border-gray-100 text-center hover:shadow-lg transition">
                        <div className="text-4xl mb-4">🩺</div>
                        <h4 className="text-lg font-bold text-blue-800 mb-2">
                            Specialist Doctors
                        </h4>
                        <p className="text-gray-600 text-sm">
                            Access both general physicians and specialist
                            doctors across multiple specializations.
                        </p>
                    </div>

                </div>
            </div>

            {/* How It Works */}
            <div className="py-16 px-8">
                <h3 className="text-3xl font-bold text-center text-gray-800 mb-12">
                    How It Works
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6 max-w-5xl mx-auto">
                    <div className="text-center">
                        <div className="bg-blue-800 text-white w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4">
                            1
                        </div>
                        <h4 className="font-bold text-gray-800 mb-2">Register</h4>
                        <p className="text-gray-600 text-sm">
                            Create your account as patient
                        </p>
                    </div>
                    <div className="text-center">
                        <div className="bg-blue-800 text-white w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4">
                            2
                        </div>
                        <h4 className="font-bold text-gray-800 mb-2">Book</h4>
                        <p className="text-gray-600 text-sm">
                            Book appointment or get walk-in token
                        </p>
                    </div>
                    <div className="text-center">
                        <div className="bg-blue-800 text-white w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4">
                            3
                        </div>
                        <h4 className="font-bold text-gray-800 mb-2">Track</h4>
                        <p className="text-gray-600 text-sm">
                            Monitor queue position and estimated wait time
                        </p>
                    </div>
                    <div className="text-center">
                        <div className="bg-blue-800 text-white w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4">
                            4
                        </div>
                        <h4 className="font-bold text-gray-800 mb-2">Consult</h4>
                        <p className="text-gray-600 text-sm">
                            See doctor and get digital prescription
                        </p>
                    </div>
                </div>
            </div>

            {/* Footer */}
            <footer className="bg-blue-900 text-white py-8 px-8 text-center">
                <div className="flex items-center justify-center gap-2 mb-2">
                    <span className="text-2xl">🏥</span>
                    <p className="font-bold text-lg">Smart Clinic</p>
                </div>
                <p className="text-blue-300 text-sm">
                    © 2026 Smart Clinic Management System - TEAM AMS
                </p>
            </footer>

        </div>
    )
}

export default LandingPage
