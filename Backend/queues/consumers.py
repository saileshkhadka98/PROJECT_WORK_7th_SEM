import json
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from .models import Token
from .utils import calculate_priority_score, calculate_ect
from accounts.models import Doctor


class QueueConsumer(AsyncWebsocketConsumer):

    async def connect(self):
        self.doctor_id = self.scope['url_route']['kwargs']['doctor_id']
        self.group_name = f'queue_{self.doctor_id}'

        await self.channel_layer.group_add(
            self.group_name,
            self.channel_name
        )
        await self.accept()

        queue_data = await self.get_queue_data()
        await self.send(text_data=json.dumps({
            'type': 'queue_update',
            'data': queue_data
        }))

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(
            self.group_name,
            self.channel_name
        )

    async def receive(self, text_data):
        data = json.loads(text_data)
        if data.get('type') == 'refresh':
            queue_data = await self.get_queue_data()
            await self.send(text_data=json.dumps({
                'type': 'queue_update',
                'data': queue_data
            }))

    async def queue_update(self, event):
        await self.send(text_data=json.dumps({
            'type': 'queue_update',
            'data': event['data']
        }))

    @database_sync_to_async
    def get_queue_data(self):
        try:
            doctor = Doctor.objects.get(id=self.doctor_id)
            tokens = Token.objects.filter(
                doctor=doctor,
                status__in=['waiting', 'serving']
            ).order_by('-priority_score')

            for token in tokens:
                token.priority_score = calculate_priority_score(token)
                token.save()

            tokens = Token.objects.filter(
                doctor=doctor,
                status__in=['waiting', 'serving']
            ).order_by('-priority_score')

            result = []
            for index, token in enumerate(tokens):
                result.append({
                    'id': token.id,
                    'token_number': token.token_number,
                    'patient_name': token.patient.user.username if token.patient else token.guest_name or 'Walk-in',
                    'patient_id': token.patient.id if token.patient else None,
                    'urgency': token.urgency,
                    'priority_score': token.priority_score,
                    'status': token.status,
                    'ect_minutes': calculate_ect(index + 1, doctor),
                    'is_appointment': token.is_appointment,
                    'appointment_id': token.appointment.id if token.appointment else None,
                })
            return result
        except Doctor.DoesNotExist:
            return []



 # consumers.py:
# Handles WebSocket connections
#  Sends queue data on connect
#  Updates all connected clients
#  Recalculates priority scores
#  Calculates ECT per position    

#NEW CONSUMER FOR NOTIFICATIONS
class NotificationConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        # Captures username from the URL routing
        self.username = self.scope['url_route']['kwargs']['username']
        self.group_name = f'notify_{self.username}'

        await self.channel_layer.group_add(
            self.group_name,
            self.channel_name
        )
        await self.accept()

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(
            self.group_name,
            self.channel_name
        )

    # This method receives the signal from your views.py
    async def token_notification(self, event):
        await self.send(text_data=json.dumps({
            'type': 'token_notification',
            'message': event['message']
        }))
       