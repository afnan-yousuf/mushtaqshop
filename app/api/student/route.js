import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import dbConnection from "@/lib/db";

export async function GET() {

    dbConnection();

    let students = [
        {"id": 1, "name": "Atif", "class": "X"},
        {"id": 2, "name": "Rashid", "class": "X"},
        {"id": 3, "name": "Sahil", "class": "IX"} 
    ]
    return NextResponse.json({"data":students,"message": process.env.MONGODB_URI, "success": true});
  }

