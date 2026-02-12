from django.urls import path
from . import consumers

websocket_urlpatterns = [
    path("ws/simulation/<int:project_id>/", consumers.SimulationConsumer.as_asgi()),
]
