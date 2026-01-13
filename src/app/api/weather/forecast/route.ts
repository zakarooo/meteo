import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const latitude = searchParams.get('latitude')
  const longitude = searchParams.get('longitude')

  if (!latitude || !longitude) {
    return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 })
  }

  try {
    const params = 'temperature_2m_max,temperature_2m_min,precipitation_sum,windspeed_10m_max,weathercode'
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&daily=${params}&timezone=auto&forecast_days=10`

    const response = await fetch(url)
    const data = await response.json()

    return NextResponse.json(data)
  } catch (error) {
    console.error('Forecast weather error:', error)
    return NextResponse.json({ error: 'Failed to fetch forecast data' }, { status: 500 })
  }
}
