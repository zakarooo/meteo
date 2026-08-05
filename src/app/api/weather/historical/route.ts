import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const latitude = searchParams.get('latitude')
  const longitude = searchParams.get('longitude')
  const startDate = searchParams.get('start_date')
  const endDate = searchParams.get('end_date')

  if (!latitude || !longitude || !startDate || !endDate) {
    return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 })
  }

  try {
    const dailyParams = 'temperature_2m_mean,precipitation_sum,wind_speed_10m_max,relative_humidity_2m_mean,weathercode'
    const hourlyParams = 'temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code'
    const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${latitude}&longitude=${longitude}&start_date=${startDate}&end_date=${endDate}&daily=${dailyParams}&hourly=${hourlyParams}&timezone=auto`

    const response = await fetch(url)
    const data = await response.json()

    return NextResponse.json(data)
  } catch (error) {
    console.error('Historical weather error:', error)
    return NextResponse.json({ error: 'Failed to fetch historical data' }, { status: 500 })
  }
}
