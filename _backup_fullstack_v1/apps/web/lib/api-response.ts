import { NextResponse } from "next/server";

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function jsonSuccess<T>(data: T, message = "Operation successful", status = 200) {
  return NextResponse.json(
    {
      success: true,
      data,
      message,
    },
    { status }
  );
}

export function jsonError(code: string, message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    {
      success: false,
      error: {
        code,
        message,
        details,
      },
    },
    { status }
  );
}

export function handleApiError(error: unknown) {
  if (error instanceof Error) {
    if (error.message === "UNAUTHORIZED") {
      return jsonError("UNAUTHORIZED", "Authentication required", 401);
    }
    if (error.message === "FORBIDDEN") {
      return jsonError("FORBIDDEN", "You do not have permission to perform this action", 403);
    }
    if (error.message.startsWith("FILE_TOO_LARGE") || error.message.startsWith("INVALID_FILE_TYPE")) {
      return jsonError("INVALID_INPUT", error.message, 400);
    }
  }
  console.error("API Route Error:", error);
  return jsonError("INTERNAL_SERVER_ERROR", "An unexpected error occurred", 500);
}
