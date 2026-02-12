import json
from rest_framework import generics, status
from rest_framework.decorators import api_view
from rest_framework.response import Response
from django.conf import settings
import redis
from .models import Project, SimulationRun, SimulationResult, PipelineLog
from .serializers import ProjectSerializer, PipelineLogSerializer
from .tasks import run_pipeline
from .geometry import GEOMETRY_GENERATORS

redis_client = redis.from_url(settings.REDIS_URL)


class ProjectList(generics.ListCreateAPIView):
    queryset = Project.objects.all()
    serializer_class = ProjectSerializer


class ProjectDetail(generics.RetrieveUpdateDestroyAPIView):
    queryset = Project.objects.all()
    serializer_class = ProjectSerializer


@api_view(["POST"])
def run_simulation(request, pk):
    """
    Kick off the full 4-stage pipeline.
    Accepts: { "geometry_type": "bridge_truss", "params": {...} }
    """
    try:
        project = Project.objects.get(pk=pk)
    except Project.DoesNotExist:
        return Response({"error": "Project not found"}, status=status.HTTP_404_NOT_FOUND)

    # Optionally regenerate geometry
    geo_type = request.data.get("geometry_type")
    if geo_type and geo_type in GEOMETRY_GENERATORS:
        gen = GEOMETRY_GENERATORS[geo_type]
        vertices, edges = gen()
        project.geometry_type = geo_type
        project.vertices = vertices.tolist() if hasattr(vertices, "tolist") else vertices
        project.edges = edges

    # Merge params
    params = request.data.get("params", {})
    if params:
        current = project.params or {}
        current.update(params)
        project.params = current

    project.save()

    run = SimulationRun.objects.create(project=project)
    run_pipeline.delay(run.id)

    return Response({
        "status": "pipeline_queued",
        "project_id": project.id,
        "run_id": run.id,
    })


@api_view(["GET"])
def simulation_history(request, pk):
    """Return all steps for the most recent (or specified) run."""
    run_id = request.query_params.get("run_id")
    try:
        if run_id:
            run = SimulationRun.objects.get(pk=run_id, project_id=pk)
        else:
            run = SimulationRun.objects.filter(project_id=pk).first()
    except SimulationRun.DoesNotExist:
        return Response({"steps": []})

    if not run:
        return Response({"steps": []})

    steps = []
    db_results = SimulationResult.objects.filter(run=run).order_by("step")
    for r in db_results:
        cached = redis_client.get(f"run:{run.id}:step:{r.step}")
        if cached:
            steps.append({"step": r.step, **json.loads(cached)})
        else:
            steps.append({
                "step": r.step,
                "stress": r.stress_values,
                "vertices": r.displaced_vertices,
                "forces": r.force_magnitudes,
            })

    return Response({
        "run_id": run.id,
        "status": run.status,
        "graph_analysis": run.graph_analysis,
        "report": run.report_summary,
        "steps": steps,
    })


@api_view(["GET"])
def audit_logs(request, pk):
    """Return pipeline audit logs for the most recent run."""
    run_id = request.query_params.get("run_id")
    try:
        if run_id:
            run = SimulationRun.objects.get(pk=run_id, project_id=pk)
        else:
            run = SimulationRun.objects.filter(project_id=pk).first()
    except SimulationRun.DoesNotExist:
        return Response({"logs": []})

    if not run:
        return Response({"logs": []})

    logs = PipelineLog.objects.filter(run=run).order_by("timestamp")
    return Response({
        "run_id": run.id,
        "logs": PipelineLogSerializer(logs, many=True).data,
    })


@api_view(["PUT"])
def update_vertex(request, pk):
    """Update a single vertex position (for drag-and-drop)."""
    try:
        project = Project.objects.get(pk=pk)
    except Project.DoesNotExist:
        return Response({"error": "Project not found"}, status=status.HTTP_404_NOT_FOUND)
    idx = request.data.get("vertex_index")
    pos = request.data.get("position")
    if idx is None or pos is None:
        return Response({"error": "vertex_index and position required"},
                        status=status.HTTP_400_BAD_REQUEST)

    vertices = project.vertices
    if idx < 0 or idx >= len(vertices):
        return Response({"error": "vertex_index out of range"},
                        status=status.HTTP_400_BAD_REQUEST)

    vertices[idx] = pos
    project.vertices = vertices
    project.save()
    return Response({"status": "updated", "vertex_index": idx, "position": pos})
