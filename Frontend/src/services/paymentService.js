// src/services/paymentService.js
import API from './api';

export const paymentService = {
    initiatePayment: async (amount, service_type, service_id) => {
        try {
            const token = localStorage.getItem('token');
            console.log('Token present:', !!token);
            console.log('Sending payment request:', { amount, service_type, service_id });
            
            const response = await API.post('/payments/initiate/', {
                amount: Number(amount),
                service_type,
                service_id: Number(service_id)
            });
            
            console.log('Payment response:', response.data);
            return response.data;
        } catch (error) {
            console.error('Payment error details:', {
                status: error.response?.status,
                data: error.response?.data,
                message: error.message
            });
            throw error;
        }
    }
};