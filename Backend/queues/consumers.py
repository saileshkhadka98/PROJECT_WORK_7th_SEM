import json
from channels.generic.websocket import AsyncWebsocketConsumer
from asgiref.sync import sync_to_async

from .views import get_queue_data
from accounts.models import Doctor


class QueueConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        user = self.scope.get('user')
        url_param = self.scope['url_route']['kwargs'].get('doctor_id')

        print(f"🔍 WS Connect | Path: {self.scope['path']} | Param: {url_param}")

        self.group_name = None
        self.doctor_id = None
        self.is_patient = False

        # Patient
        if url_param and not str(url_param).isdigit():
            self.group_name = f"notify_{url_param}"
            self.is_patient = True
            print(f"✅ PATIENT → {self.group_name}")

        # Staff
        elif url_param and str(url_param).isdigit():
            self.group_name = f"queue_{url_param}"
            self.doctor_id = url_param
            print(f"✅ STAFF → queue_{url_param}")

        # Auth fallback
        elif user and user.is_authenticated:
            if hasattr(user, 'patient_profile'):
                self.group_name = f"notify_{user.username}"
                self.is_patient = True
            else:
                self.group_name = f"queue_{url_param}" if url_param else "queue_all"
                self.doctor_id = url_param
        else:
            print("❌ Rejected")
            await self.close(code=4001)
            return

        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()
        print(f"✅ ACCEPTED → {self.group_name}")

        if self.doctor_id:
            await self.send_current_queue()

    async def disconnect(self, close_code):
        if hasattr(self, 'group_name') and self.group_name:
            try:
                await self.channel_layer.group_discard(self.group_name, self.channel_name)
            except:
                pass

    async def send_current_queue(self):
        try:
            doctor = await sync_to_async(Doctor.objects.filter(id=int(self.doctor_id)).first)()
            if not doctor:
                print(f"⚠️ Doctor {self.doctor_id} not found")
                await self.send(text_data=json.dumps({'type': 'queue_update', 'data': []}))
                return

            queue_data = await sync_to_async(get_queue_data)(doctor)
            await self.send(text_data=json.dumps({
                'type': 'queue_update',
                'data': queue_data
            }))
            print(f"✅ Queue data sent for doctor {self.doctor_id}")
        except Exception as e:
            print(f"❌ Queue error: {e}")
            try:
                await self.send(text_data=json.dumps({'type': 'queue_update', 'data': []}))
            except:
                pass

    async def queue_update(self, event):
        await self.send(text_data=json.dumps(event))

    async def token_notification(self, event):
        await self.send(text_data=json.dumps(event))