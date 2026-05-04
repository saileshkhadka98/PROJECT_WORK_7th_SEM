from django.contrib.auth import get_user_model
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from drf_spectacular.utils import extend_schema
from .models import Notification
from .serializers import NotificationSerializer
from .utils import create_notification



@extend_schema(
    tags=['Notifications'],
    summary='Get user notifications',
    description='Returns all notifications for the authenticated user (latest first recommended).',
    responses={200: NotificationSerializer(many=True)}
)
class NotificationListView(APIView):
    def get(self, request):
        notifications = Notification.objects.filter(user=request.user)
        serializer = NotificationSerializer(notifications, many=True)
        return Response(serializer.data)
    

@extend_schema(
    tags=['Notifications'],
    summary='Mark all notifications as read',
    description='Marks all unread notifications of the authenticated user as read.',
    responses={
        200: {
            'type': 'object',
            'properties': {
                'message': {'type': 'string'}
            }
        }
    }
)
class MarkAllReadView(APIView):

    def post(self, request):
        Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
        return Response({"message": "All notifications marked as read"})
    


