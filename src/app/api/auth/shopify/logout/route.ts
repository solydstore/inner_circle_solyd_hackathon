import { NextResponse } from "next/server";
import { clearCookie, SESSION_COOKIE } from "../../../../../lib/cookies";

export const runtime = "nodejs";

export async function POST() {
  clearCookie(SESSION_COOKIE);
  return NextResponse.redirect(process.env.APP_URL!);
}