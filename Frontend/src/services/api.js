import axios from 'axios';

const API = axios.create({
    baseURL: 'http://127.0.0.1:8000/api',
});

API.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    
    // CHECK: Only add the token if it exists AND we aren't logging in or registering
    const isAuthRoute = config.url.includes('/auth/login/') || config.url.includes('/auth/register/');

    if (token && !isAuthRoute) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    
    return config;
}, (error) => {
    return Promise.reject(error);
});

export default API;