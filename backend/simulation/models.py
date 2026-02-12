from django.db import models
from django.utils import timezone


class Project(models.Model):
    name = models.CharField(max_length=200)
    geometry_type = models.CharField(
        max_length=30,
        choices=[
            ("cube", "Cube"),
            ("bridge_truss", "Bridge Truss"),
            ("building_frame", "Building Frame"),
            ("geodesic_dome", "Geodesic Dome"),
        ],
        default="cube",
    )
    vertices = models.JSONField(default=list)
    edges = models.JSONField(default=list)
    params = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.name} ({self.geometry_type})"


class SimulationRun(models.Model):
    """One execution of the full 4-stage pipeline."""
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="runs")
    status = models.CharField(
        max_length=20,
        choices=[
            ("queued", "Queued"),
            ("running", "Running"),
            ("completed", "Completed"),
            ("failed", "Failed"),
        ],
        default="queued",
    )
    celery_task_id = models.CharField(max_length=255, blank=True, default="")
    started_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)
    graph_analysis = models.JSONField(default=dict, blank=True)
    report_summary = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class SimulationResult(models.Model):
    """One time-step of the FEA simulation (stage 3)."""
    run = models.ForeignKey(SimulationRun, on_delete=models.CASCADE, related_name="results")
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="results")
    step = models.IntegerField(default=0)
    stress_values = models.JSONField(default=list)
    displaced_vertices = models.JSONField(default=list)
    force_magnitudes = models.JSONField(default=list)
    created_at = models.DateTimeField(auto_now_add=True)


class PipelineLog(models.Model):
    """Audit trail entry. Every pipeline stage logs here."""
    run = models.ForeignKey(SimulationRun, on_delete=models.CASCADE, related_name="logs")
    stage = models.CharField(max_length=50)
    level = models.CharField(max_length=10, default="info")
    message = models.TextField()
    data = models.JSONField(default=dict, blank=True)
    timestamp = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["timestamp"]
