from rest_framework import serializers
from .models import Payment

class PaymentSerializer(serializers.ModelSerializer):

    patient_name = serializers.ReadOnlyField(source='user.username')
    
    class Meta:
        model = Payment
        fields = ['id', 'amount', 'status', 'payment_method', 'created_at', 'transaction_id', 'patient_name']
        read_only_fields = ['status', 'transaction_id', 'payment_method', 'created_at', 'patient_name']