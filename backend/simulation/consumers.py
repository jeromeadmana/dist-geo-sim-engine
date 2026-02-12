import json
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async


class SimulationConsumer(AsyncWebsocketConsumer):

    async def connect(self):
        self.project_id = self.scope["url_route"]["kwargs"]["project_id"]
        self.group_name = f"project_{self.project_id}"
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

        # Send current project state on connect
        state = await self.get_project_state()
        if state:
            await self.send(text_data=json.dumps({
                "type": "initial_state",
                **state,
            }))

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def receive(self, text_data):
        """Handle messages FROM the browser (e.g. vertex drag)."""
        try:
            data = json.loads(text_data)
        except json.JSONDecodeError:
            await self.send(text_data=json.dumps({"type": "error", "msg": "Invalid JSON"}))
            return
        if data.get("type") == "vertex_drag":
            await self.handle_vertex_drag(data)

    async def handle_vertex_drag(self, data):
        idx = data.get("vertex_index")
        pos = data.get("position")
        if idx is None or not isinstance(pos, list) or len(pos) != 3:
            return
        await self.update_vertex_in_db(idx, pos)
        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "sim_message",
                "data": {
                    "type": "vertex_update",
                    "vertex_index": idx,
                    "position": pos,
                },
            },
        )

    async def sim_message(self, event):
        await self.send(text_data=json.dumps(event["data"]))

    @database_sync_to_async
    def get_project_state(self):
        from simulation.models import Project
        try:
            p = Project.objects.get(pk=self.project_id)
            return {"vertices": p.vertices, "edges": p.edges, "params": p.params or {}}
        except Project.DoesNotExist:
            return None

    @database_sync_to_async
    def update_vertex_in_db(self, idx, pos):
        from simulation.models import Project
        p = Project.objects.get(pk=self.project_id)
        verts = p.vertices
        if 0 <= idx < len(verts):
            verts[idx] = pos
            p.vertices = verts
            p.save()
