'use client'

import { useEffect } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'

export function RouterUrl() {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  useEffect(() => {
    const timeout = setTimeout(() => {
      document.documentElement.dataset.routerHydrated = 'true'
    }, 0)
    return () => clearTimeout(timeout)
  }, [])

  return (
    <>
      <output id="router-pathname">{pathname}</output>
      <output id="router-search">{searchParams.toString()}</output>
    </>
  )
}
