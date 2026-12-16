"""Seed sample job records into the DynamoDB table created by CloudFormation."""

import argparse
import json
import os
import sys
from pathlib import Path

import boto3
from botocore.exceptions import BotoCoreError, ClientError


def seed_dynamodb(table_name: str, region: str) -> int:
    seed_file = Path(__file__).resolve().parent.parent / "seed_data.json"
    with seed_file.open("r", encoding="utf-8") as file:
        jobs = json.load(file).get("jobs", [])

    if not jobs:
        raise ValueError(f"No sample jobs found in {seed_file}.")

    table = boto3.resource("dynamodb", region_name=region).Table(table_name)
    print(f"Loading {len(jobs)} jobs into DynamoDB table {table_name} in {region}...")
    for job in jobs:
        if not job.get("id"):
            raise ValueError(f"Sample job is missing the DynamoDB partition key 'id': {job.get('title', 'untitled')}")
        table.put_item(Item=job)
        print(f"  Added: {job.get('title')} ({job['id']})")
    print("Seeding completed successfully.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--table",
        default=os.environ.get("JOBS_TABLE", "ai-job-portal-jobs-production"),
        help="DynamoDB Jobs table name from CloudFormation output JobsTableName."
    )
    parser.add_argument(
        "--region",
        default=os.environ.get("AWS_REGION", "us-east-1"),
        help="AWS Region where the stack was deployed."
    )
    args = parser.parse_args()
    try:
        return seed_dynamodb(args.table, args.region)
    except (BotoCoreError, ClientError, OSError, ValueError, json.JSONDecodeError) as error:
        print(f"Could not seed DynamoDB: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
