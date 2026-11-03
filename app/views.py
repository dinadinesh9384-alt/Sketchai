import base64
import json
import os

from dotenv import load_dotenv
from google import genai
from google.genai import errors, types

from django.http import JsonResponse
from django.shortcuts import render


load_dotenv()


def home(request):
    return render(request, "index.html")


def analyze_drawing(request):
    if request.method != "POST":
        return JsonResponse(
            {"success": False, "message": "POST request required"},
            status=405,
        )

    data = json.loads(request.body)
    image = data.get("image", "")

    # Remove the data URL prefix, if present, and decode the image.
    image_data = image.split(",", 1)[-1]
    image_bytes = base64.b64decode(image_data)

    client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

    try:
        response = client.models.generate_content(
            model="gemini-3.8-flash",
            contents=[
                {
                    "inline_data": {
                        "mime_type": "image/png",
                        "data": image_bytes,
                    }
                },
                "Identify what is drawn in this image. Give only the name of the object.",
            ],
            config=types.GenerateContentConfig(
                max_output_tokens=20,
                temperature=0,
            ),
        )
    except errors.ServerError:
        return JsonResponse(
            {
                "success": False,
                "result": "Gemini is temporarily busy. Please try again.",
            },
            status=503,
        )

    response = client.models.generate_content(
    model="gemini-3.8-flash",
    contents=[
        {
            "inline_data": {
                "mime_type": "image/png",
                "data": image_bytes,
            }
        },
        "Identify what is drawn in this image. "
        "Give only the name of the object."
    ],
    # config=types.GenerateContentConfig(
    #     max_output_tokens=20,
    #     temperature=1.0
    #)
)

    result = response.text

    if not result:
        result = "Could not identify the drawing."

    return JsonResponse({
        "success": True,
        "result": result.strip()
    })
