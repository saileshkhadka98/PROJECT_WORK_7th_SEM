// Frontend/src/components/PaymentModal.jsx
import React, { useState } from "react";
import { paymentService } from "../services/paymentService";

function PaymentModal({ isOpen, onClose, appointment }) {
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen || !appointment) return null;

  const isSelfService = appointment.id === "SELF-PAY";

  const handleKhaltiPayment = async () => {
    setIsProcessing(true);

    try {
      const response = await paymentService.initiatePayment(
        appointment.doctor_fee,
        "appointment",
        appointment.id
      );

      if (response.payment_url) {
        window.location.href = response.payment_url; // Redirect to Khalti
      } else {
        alert("Failed to get payment URL");
      }
    } catch (err) {
      console.error(err);
      alert(err.message || "Payment initiation failed. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[9999] p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
        {/* Header */}
        <div className="p-6 bg-gray-50 border-b text-center relative">
          <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600">✕</button>
          <h3 className="text-xl font-bold text-gray-800">Complete Payment</h3>
          {isSelfService && (
            <p className="text-emerald-600 text-sm mt-1">Self-Service Payment</p>
          )}
        </div>

        {/* Details */}
        <div className="p-6 space-y-6">
          <div className="bg-gray-50 rounded-xl p-5">
            <div className="flex justify-between mb-3">
              <span className="text-gray-600">Service</span>
              <span className="font-semibold">{appointment.doctor_name}</span>
            </div>
            <div className="flex justify-between text-lg font-bold border-t pt-3">
              <span>Total Amount</span>
              <span className="text-emerald-600">Rs. {appointment.doctor_fee}</span>
            </div>
          </div>

          <button
            onClick={handleKhaltiPayment}
            disabled={isProcessing}
            className="w-full bg-[#5C2D91] hover:bg-[#4a2577] text-white font-bold py-4 rounded-xl transition flex items-center justify-center gap-2 disabled:opacity-70"
          >
            {isProcessing ? (
              <>Processing<span className="animate-pulse">...</span></>
            ) : (
              <>Pay with Khalti 🟪 Rs. {appointment.doctor_fee}</>
            )}
          </button>

          <p className="text-center text-xs text-gray-500">
            You will be redirected to Khalti secure payment page
          </p>
        </div>
      </div>
    </div>
  );
}

export default PaymentModal;