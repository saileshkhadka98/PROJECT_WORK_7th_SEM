
import requests
from django.conf import settings
from payments.serializers import PaymentSerializer
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from drf_spectacular.utils import extend_schema
from django.shortcuts import get_object_or_404
from django.contrib.contenttypes.models import ContentType

from .models import Payment
from .utils.khalti import initiate_khalti_payment
from appointments.models import Appointment  # Import your models as needed


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def initiate_payment(request):
    """Initiate Khalti Payment"""
    amount = request.data.get('amount')
    service_type = request.data.get('service_type')  # e.g., 'appointment'
    service_id = request.data.get('service_id')

    # Validation
    if not amount or not service_type:
        missing = []
        if not amount:
            missing.append('amount')
        if not service_type:
            missing.append('service_type')
        return Response({
            "error": f"Missing required fields: {', '.join(missing)}",
        }, status=400)

    try:
        # Create Payment record
        payment = Payment.objects.create(
            user=request.user,
            amount=amount,
            payment_method='khalti'
        )

        # Link with service (e.g., Appointment) - only if service_id is provided and not "SELF-PAY"
        if service_type == 'appointment' and service_id and service_id != 'SELF-PAY':
            try:
                content_type = ContentType.objects.get_for_model(Appointment)
                payment.content_type = content_type
                payment.object_id = int(service_id)
                payment.save()
            except (ValueError, Appointment.DoesNotExist):
                pass  # Payment remains without appointment link

        customer_info = {
            "name": request.user.get_full_name() or request.user.username,
            "email": request.user.email,
            "phone": getattr(request.user, 'phone', '')
        }
        # Ensure we have a phone number for Khalti (required for OTP)
        phone = customer_info.get('phone', '')
        if not phone and hasattr(request.user, 'patient_profile'):
            phone = request.user.patient_profile.phone
        # If still empty and we are in sandbox, use a test phone
        if not phone and settings.KHALTI_ENV == 'sandbox':
            phone = '9800000000'  # sandbox test phone
        customer_info['phone'] = phone

        khalti_response = initiate_khalti_payment(
            amount=float(amount),
            purchase_order_id=payment.id,
            purchase_order_name=f"Payment #{payment.id}",
            customer_info=customer_info
        )

        if 'error' in khalti_response:
            payment.delete()
            return Response({
                "error": "Failed to initiate Khalti payment",
                "khalti_error": khalti_response.get('error')
            }, status=400)

        if 'payment_url' in khalti_response:
            payment.pidx = khalti_response.get('pidx')
            payment.save()
            return Response({
                "payment_url": khalti_response['payment_url'],
                "pidx": khalti_response['pidx'],
                "payment_id": payment.id
            })
        
        payment.delete()
        return Response({"error": "Failed to get payment URL from Khalti"}, status=400)
        
    except Exception as e:
        import traceback
        print(f"Payment error: {str(e)}")
        print(traceback.format_exc())
        return Response({
            "error": "Payment initiation failed",
            "details": str(e)
        }, status=500)

@api_view(['GET'])
@permission_classes([])  
def khalti_verify(request):
    pidx = request.query_params.get('pidx')
    print(f"[KHALTI VERIFY] Received pidx: {pidx}")   

    if not pidx:
        print("[KHALTI VERIFY] No pidx provided")
        return Response({"error": "pidx is required"}, status=400)

    config = settings.KHALTI_CONFIG
    headers = {"Authorization": f"Key {config['SECRET_KEY']}"}

    try:
        verify_resp = requests.post(
            config['LOOKUP_URL'], 
            json={"pidx": pidx}, 
            headers=headers
        )
        
        print(f"[KHALTI VERIFY] Khalti Status: {verify_resp.status_code}")
        print(f"[KHALTI VERIFY] Khalti Response: {verify_resp.text[:500]}")  # limit output

        data = verify_resp.json()

        # Try to find payment
        try:
            payment = Payment.objects.get(pidx=pidx)
            print(f"[KHALTI VERIFY] Found Payment ID: {payment.id}, Current Status: {payment.status}")
        except Payment.DoesNotExist:
            print(f"[KHALTI VERIFY] ❌ Payment record with pidx={pidx} NOT FOUND!")
            return Response({"error": "Payment record not found"}, status=404)

        if data.get('status') == 'Completed':
            payment.status = 'Completed'
            payment.transaction_id = data.get('transaction_id')
            payment.save()
            print(f"[KHALTI VERIFY] ✅ Payment #{payment.id} marked as COMPLETED")

            # Update appointment
            if payment.content_type and payment.object_id:
                print(f"[KHALTI VERIFY] Updating linked appointment {payment.object_id}")
                # ... your existing appointment update code

            return Response({"status": "success", "message": "Payment completed"})
        else:
            payment.status = 'Failed'
            payment.save()
            print(f"[KHALTI VERIFY] Payment marked as FAILED")
            return Response({"status": "failed"})

    except Exception as e:
        import traceback
        print(f"[KHALTI VERIFY] ERROR: {str(e)}")
        print(traceback.format_exc())
        return Response({"error": str(e)}, status=500)
    


#payment history for patient

@extend_schema(
    tags=['payments'],
    summary="Get User's Payment History",
    description="Retrieve all payments made by the authenticated user, ordered by newest first.",
    responses={200: PaymentSerializer(many=True)}
)
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def my_payments(request):
    """Get all payments for the logged-in user"""
    payments = Payment.objects.filter(user=request.user).order_by('-created_at')
    serializer = PaymentSerializer(payments, many=True)
    return Response(serializer.data)


#payment history for receptionist 
@extend_schema(
    tags=['payments'],
    summary="Get All Payments (Receptionist)",
    description="Retrieve all payments in the system. Only for Receptionist and above.",
    responses={200: PaymentSerializer(many=True)}
)
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def all_payments(request):
    """Get all payments - for Receptionist"""
    # Adjust role check based on your User model
    if request.user.role not in ['receptionist', 'admin', 'staff']:
        return Response({"error": "You do not have permission to view all payments"}, status=403)

    payments = Payment.objects.select_related('user').order_by('-created_at')
    serializer = PaymentSerializer(payments, many=True)
    return Response(serializer.data)
