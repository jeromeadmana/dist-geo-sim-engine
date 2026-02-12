from django.contrib import admin
from django.urls import path
from simulation import views

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/projects/", views.ProjectList.as_view()),
    path("api/projects/<int:pk>/", views.ProjectDetail.as_view()),
    path("api/projects/<int:pk>/simulate/", views.run_simulation),
    path("api/projects/<int:pk>/history/", views.simulation_history),
    path("api/projects/<int:pk>/logs/", views.audit_logs),
    path("api/projects/<int:pk>/vertex/", views.update_vertex),
]
