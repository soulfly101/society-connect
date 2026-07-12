import cloudinary
import cloudinary.uploader
import os
from dotenv import load_dotenv

load_dotenv()

# Configure Cloudinary with your credentials from .env
cloudinary.config(
    cloud_name=os.getenv("CLOUDINARY_CLOUD_NAME"),
    api_key=os.getenv("CLOUDINARY_API_KEY"),
    api_secret=os.getenv("CLOUDINARY_API_SECRET")
)


def upload_image(file) -> str:
    """Uploads an image to Cloudinary and returns the URL"""
    result = cloudinary.uploader.upload(
        file,
        folder="society-connect",
        resource_type="image"
    )
    return result["secure_url"]


def delete_image(public_id: str) -> None:
    """Deletes an image from Cloudinary"""
    cloudinary.uploader.destroy(public_id)


ALLOWED_VIDEO_EXTENSIONS = {".mp4", ".mov", ".webm"}
ALLOWED_VIDEO_CONTENT_TYPES = {"video/mp4", "video/quicktime", "video/webm"}
MAX_VIDEO_SIZE_BYTES = 25 * 1024 * 1024  # 25 MB


def upload_video(file) -> str:
    """Uploads a video to Cloudinary and returns the URL"""
    result = cloudinary.uploader.upload(
        file,
        folder="society-connect/videos",
        resource_type="video"
    )
    return result["secure_url"]