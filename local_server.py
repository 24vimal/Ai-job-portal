"""
Local Development & Testing Server for AI Job Portal
Runs a standalone HTTP server that serves the static frontend and dispatches
API requests to the Python Lambda handlers locally without requiring AWS credentials.

Usage:
  python local_server.py [port]
"""

import sys
import os
import json
from functools import partial
from http.server import HTTPServer, SimpleHTTPRequestHandler
import urllib.parse

# Ensure lambda_functions directory is on Python path
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(CURRENT_DIR, "lambda_functions"))

try:
    import api_handler
    import matching_engine
except ImportError as err:
    print(f"Warning: Could not import lambda handlers ({err})")


class LocalPortalHandler(SimpleHTTPRequestHandler):
    """Custom request handler bridging HTTP requests to Python Lambda handlers."""

    def end_headers(self):
        # Enable CORS for local testing
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization, x-user-role, x-user-email")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        
        if path.startswith("/api/"):
            self.handle_lambda_api("GET", path, "")
        else:
            # Serve static files from root or frontend directory
            if path == "/" or path == "":
                self.path = "/index.html"
            super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        
        content_len = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(content_len).decode("utf-8") if content_len > 0 else ""
        
        if path.startswith("/api/"):
            self.handle_lambda_api("POST", path, body)
        else:
            self.send_error(404, "File not found")

    def do_PUT(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        
        # Mock S3 PUT endpoint
        if path.startswith("/api/mock-s3-upload"):
            content_len = int(self.headers.get("Content-Length", 0))
            _ = self.rfile.read(content_len) # Consume uploaded payload
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(b'{"status":"uploaded_to_mock_s3"}')
        else:
            self.send_error(404, "Unknown PUT endpoint")

    def handle_lambda_api(self, method: str, path: str, body: str):
        """Construct synthetic API Gateway event and invoke Python Lambda handler."""
        event = {
            "httpMethod": method,
            "path": path,
            "rawPath": path,
            "headers": {
                "x-user-role": self.headers.get("x-user-role", "JOB_SEEKER"),
                "x-user-email": self.headers.get("x-user-email", "alex@example.com")
            },
            "body": body,
            "requestContext": {
                "http": {"method": method, "path": path}
            }
        }
        
        try:
            res = api_handler.handler(event, None)
            status_code = res.get("statusCode", 200)
            body_str = res.get("body", "{}")
            
            self.send_response(status_code)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(body_str.encode("utf-8"))
        except Exception as err:
            self.send_response(500)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"success": False, "error": str(err)}).encode("utf-8"))


def run(port: int = 8000):
    server_address = ("", port)
    handler = partial(LocalPortalHandler, directory=os.path.join(CURRENT_DIR, "frontend"))
    httpd = HTTPServer(server_address, handler)
    print("=" * 65)
    print(f"  AI Job Portal — Local Serverless Simulator Running")
    print(f"  URL: http://localhost:{port}")
    print(f"  API: http://localhost:{port}/api/health")
    print("=" * 65)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping local server...")
        httpd.server_close()


if __name__ == "__main__":
    port_arg = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    run(port_arg)
