import { useState, useCallback, useEffect } from 'react'

interface ResizableConfig {
  initialSize: number
  minSize: number
  maxSize: number
  direction: 'horizontal' | 'vertical'
}

export function useResizable(config: ResizableConfig) {
  const [size, setSize] = useState(config.initialSize)
  const [isResizing, setIsResizing] = useState(false)

  const startResize = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    setIsResizing(true)
  }, [])

  useEffect(() => {
    if (!isResizing) return

    const handleMouseMove = (e: MouseEvent) => {
      const newSize = config.direction === 'horizontal'
        ? e.clientX
        : window.innerHeight - e.clientY

      setSize(Math.max(config.minSize, Math.min(config.maxSize, newSize)))
    }

    const handleMouseUp = () => {
      setIsResizing(false)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
    document.body.style.cursor = config.direction === 'horizontal' ? 'ew-resize' : 'ns-resize'
    document.body.style.userSelect = 'none'

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
  }, [isResizing, config.direction, config.minSize, config.maxSize])

  return { size, isResizing, startResize }
}
