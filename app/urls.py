from django.urls import path
from . import views

urlpatterns = [
    # path("analyze/", views.analyze_drawing, name="analyze_drawing"),
    path("analyze/", views.analyze_drawing, name="analyze"),
]