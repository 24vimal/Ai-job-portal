"""Build Lambda upload bundles with module names that match template.yaml."""

import os
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path


ROOT_DIR = Path(__file__).resolve().parent.parent
DIST_DIR = ROOT_DIR / "dist"


def add_python_files(archive: zipfile.ZipFile, source_files):
    for source in source_files:
        archive.write(source, source.name)


def add_dependencies(archive: zipfile.ZipFile, requirements_file: Path):
    with tempfile.TemporaryDirectory(prefix="ai-job-portal-lambda-") as install_dir:
        subprocess.run(
            [
                sys.executable, "-m", "pip", "install",
                "--disable-pip-version-check",
                "--only-binary=:all:",
                "--target", install_dir,
                "-r", str(requirements_file)
            ],
            check=True
        )
        for path in Path(install_dir).rglob("*"):
            if path.is_file():
                archive.write(path, path.relative_to(install_dir).as_posix())


def create_bundle(filename: str, sources, requirements=None):
    destination = DIST_DIR / filename
    with zipfile.ZipFile(destination, "w", zipfile.ZIP_DEFLATED) as archive:
        add_python_files(archive, sources)
        if requirements:
            add_dependencies(archive, requirements)
    print(f"Created {destination}")


def main() -> int:
    lambda_dir = ROOT_DIR / "lambda_functions"
    DIST_DIR.mkdir(parents=True, exist_ok=True)

    create_bundle("api_handler.zip", [
        lambda_dir / "api_handler.py",
        lambda_dir / "matching_engine.py"
    ])
    create_bundle("worker_extract_text.zip", [
        lambda_dir / "worker_extract_text.py"
    ], ROOT_DIR / "requirements-extract.txt")
    create_bundle("worker_bedrock_analysis.zip", [
        lambda_dir / "worker_bedrock_analysis.py",
        lambda_dir / "matching_engine.py"
    ], ROOT_DIR / "requirements-bedrock.txt")
    create_bundle("website_handler.zip", [
        lambda_dir / "website_handler.py"
    ])

    print("Upload the three ZIP files from dist/ to their matching Lambda functions.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
