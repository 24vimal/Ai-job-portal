"""Serve the private static frontend objects through API Gateway."""

import os

import boto3


S3_CLIENT = boto3.client("s3")
WEBSITE_BUCKET_NAME = os.environ["WEBSITE_BUCKET_NAME"]
ASSET_CONTENT_TYPES = {
    "index.html": "text/html; charset=utf-8",
    "config.js": "application/javascript; charset=utf-8",
    "app.js": "application/javascript; charset=utf-8",
    "auth.js": "application/javascript; charset=utf-8",
    "styles.css": "text/css; charset=utf-8",
}


def handler(event, context):
    path = (event or {}).get("rawPath", "/")
    asset_name = "index.html" if path in ("", "/") else path.rsplit("/", 1)[-1]
    content_type = ASSET_CONTENT_TYPES.get(asset_name)
    if content_type is None:
        return {
            "statusCode": 404,
            "headers": {"content-type": "text/plain; charset=utf-8"},
            "body": "Not found",
        }

    try:
        response = S3_CLIENT.get_object(Bucket=WEBSITE_BUCKET_NAME, Key=asset_name)
    except S3_CLIENT.exceptions.NoSuchKey:
        return {
            "statusCode": 404,
            "headers": {"content-type": "text/plain; charset=utf-8"},
            "body": "Frontend asset is not uploaded",
        }

    with response["Body"] as body:
        content = body.read().decode("utf-8")

    cache_control = "no-store" if asset_name in ("index.html", "config.js") else "public, max-age=300"
    return {
        "statusCode": 200,
        "headers": {
            "content-type": content_type,
            "cache-control": cache_control,
            "x-content-type-options": "nosniff",
        },
        "body": content,
        "isBase64Encoded": False,
    }
