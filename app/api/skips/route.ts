import { NextRequest, NextResponse } from "next/server"
import { sql } from "@/lib/db"
import { getSession } from "@/lib/auth"

export async function GET() {
  const session = await getSession()
  if (!session.userId) return NextResponse.json({ error: "Ikke innlogget" }, { status: 401 })

  const skips = await sql`SELECT * FROM gift_skips WHERE user_id = ${session.userId}`
  return NextResponse.json(skips)
}

export async function POST(request: NextRequest) {
  const session = await getSession()
  if (!session.userId) return NextResponse.json({ error: "Ikke innlogget" }, { status: 401 })

  const body = await request.json()
  const occasionCustom = (body.occasion_custom ?? "").trim().toLowerCase()

  const rows = await sql`
    INSERT INTO gift_skips (user_id, person_id, occasion, occasion_custom, year)
    SELECT ${session.userId}, p.id, ${body.occasion}, ${occasionCustom}, ${body.year}
    FROM people p
    WHERE p.id = ${body.person_id} AND p.user_id = ${session.userId}
    ON CONFLICT (person_id, occasion, occasion_custom, year) DO UPDATE SET occasion = EXCLUDED.occasion
    RETURNING *
  `
  if (rows.length === 0) return NextResponse.json({ error: "Fant ikke personen" }, { status: 404 })
  return NextResponse.json(rows[0])
}

export async function DELETE(request: NextRequest) {
  const session = await getSession()
  if (!session.userId) return NextResponse.json({ error: "Ikke innlogget" }, { status: 401 })

  const id = request.nextUrl.searchParams.get("id")
  if (!id) return NextResponse.json({ error: "Mangler id" }, { status: 400 })

  await sql`DELETE FROM gift_skips WHERE id = ${id} AND user_id = ${session.userId}`
  return NextResponse.json({ ok: true })
}
