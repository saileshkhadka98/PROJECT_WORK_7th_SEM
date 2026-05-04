import json
from channels.generic.websocket import AsyncWebsocketConsumer

class NotificationConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        username = self.scope['url_route']['kwargs'].get('username')
        
        if not username:
            await self.close()
            return

        self.group_name = f"notify_{username}"

        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()
        
        print(f"✅ NotificationConsumer connected for username: {username} | Group: {self.group_name}")

    async def disconnect(self, close_code):
        if hasattr(self, "group_name"):
            await self.channel_layer.group_discard(self.group_name, self.channel_name)

    # Handler for queue actions (token_notification)
    async def token_notification(self, event):
        print(f"📨 Token notification sent to client: {event.get('message')}")
        await self.send(text_data=json.dumps(event))

    # Handler for general notifications (from signals.py)
    async def send_notification(self, event):
        print(f"📨 General notification sent to bell: {event.get('title')}")
        await self.send(text_data=json.dumps(event))