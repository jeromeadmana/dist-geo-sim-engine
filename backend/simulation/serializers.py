from rest_framework import serializers
from .models import Project, SimulationRun, SimulationResult, PipelineLog


class ProjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = Project
        fields = "__all__"


class SimulationRunSerializer(serializers.ModelSerializer):
    class Meta:
        model = SimulationRun
        fields = "__all__"


class SimulationResultSerializer(serializers.ModelSerializer):
    class Meta:
        model = SimulationResult
        fields = "__all__"


class PipelineLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = PipelineLog
        fields = ["id", "stage", "level", "message", "data", "timestamp"]
