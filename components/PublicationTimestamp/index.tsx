'use client'

import { useEffect, useState } from 'react'
import { fmtDate, fmtShortDate, type PublicationDateStyle } from '@/lib/time'

type TimestampStyle = PublicationDateStyle | 'date'

const format = (date: Date | string | number, style: TimestampStyle, timeZone?: string) => style === 'date'
  ? fmtShortDate(date, { timeZone: timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone })
  : fmtDate(date, { style, timeZone })

export const PublicationTimestamp = ({
  date,
  style = 'long',
  className,
}: {
  date: Date | string | number
  /** 'date' leaves the time out, for bylines. */
  style?: TimestampStyle
  className?: string
}) => {
  const [formatted, setFormatted] = useState(() => format(date, style, 'UTC'))
  const parsed = new Date(date)
  const dateTime = Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString()

  useEffect(() => {
    setFormatted(format(date, style))
  }, [date, style])

  if (!formatted || !dateTime) return null

  return (
    <time className={className} dateTime={dateTime}>
      {formatted}
    </time>
  )
}
