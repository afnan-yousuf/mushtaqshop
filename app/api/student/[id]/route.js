
import { NextRequest, NextResponse } from "next/server";

export async function GET(request,{params}) {
  let students = [
    { id: 1, name: "Atif", class: "X" },
    { id: 2, name: "Rashid", class: "X" },
    { id: 3, name: "Sahil", class: "IX" },
  ];
  
  const { id } = await params;
  if(isNaN(id)){
    return NextResponse.json({ success: false, message: "Please give a proper ID for student", data: [] });
  }

  let a = students.filter((s)=> s.id == Number(id))
  if(a.length < 1){
   return NextResponse.json({ success: true,message: "No such student found", data: a });
  }

  return NextResponse.json({ success: true,message: "Success", data: a });
}
