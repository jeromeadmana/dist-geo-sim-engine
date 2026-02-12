from django.contrib import admin
from .models import Project, SimulationRun, SimulationResult, PipelineLog

admin.site.register(Project)
admin.site.register(SimulationRun)
admin.site.register(SimulationResult)
admin.site.register(PipelineLog)
