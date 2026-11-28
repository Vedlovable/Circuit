import { useState } from 'react'
import { announceToLiveRegion } from '../../ui/LiveRegion'

export interface OrderListProps {
  items: string[]
  onReorder: (newOrder: string[]) => void
  disabled?: boolean
  pairMatches?: boolean[]
  correctOrder?: string[]
}

export function OrderList({
  items,
  onReorder,
  disabled = false,
  pairMatches,
  correctOrder,
}: OrderListProps) {
  const [grabbedIndex, setGrabbedIndex] = useState<number | null>(null)
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null)

  const moveItem = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex || toIndex < 0 || toIndex >= items.length) return
    const next = [...items]
    const [moved] = next.splice(fromIndex, 1)
    next.splice(toIndex, 0, moved)
    onReorder(next)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>, index: number) => {
    if (disabled) return
    const item = items[index]

    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      if (grabbedIndex === null) {
        setGrabbedIndex(index)
        announceToLiveRegion(
          `Picked up ${item} at rank ${index + 1}. Use arrow keys to reorder, Space to drop.`,
        )
      } else {
        const droppedAt = index
        setGrabbedIndex(null)
        announceToLiveRegion(`Dropped ${item} at rank ${droppedAt + 1}.`)
      }
      return
    }

    if (e.key === 'Escape' && grabbedIndex !== null) {
      e.preventDefault()
      setGrabbedIndex(null)
      announceToLiveRegion(`Cancelled reordering. ${item} placed at rank ${index + 1}.`)
      return
    }

    if (grabbedIndex !== null) {
      if (e.key === 'ArrowUp' && index > 0) {
        e.preventDefault()
        moveItem(index, index - 1)
        setGrabbedIndex(index - 1)
        announceToLiveRegion(`Moved ${item} to rank ${index}.`)
      } else if (e.key === 'ArrowDown' && index < items.length - 1) {
        e.preventDefault()
        moveItem(index, index + 1)
        setGrabbedIndex(index + 1)
        announceToLiveRegion(`Moved ${item} to rank ${index + 2}.`)
      }
    }
  }

  const handleDragStart = (e: React.DragEvent, index: number) => {
    if (disabled) return
    e.dataTransfer.setData('text/plain', index.toString())
    e.dataTransfer.effectAllowed = 'move'
    setGrabbedIndex(index)
  }

  const handleDragOver = (e: React.DragEvent, index: number) => {
    if (disabled) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setDragOverIndex(index)
  }

  const handleDrop = (e: React.DragEvent, toIndex: number) => {
    if (disabled) return
    e.preventDefault()
    const fromStr = e.dataTransfer.getData('text/plain')
    const fromIndex = parseInt(fromStr, 10)
    if (!Number.isNaN(fromIndex)) {
      moveItem(fromIndex, toIndex)
      announceToLiveRegion(`Moved ${items[fromIndex]} to rank ${toIndex + 1}.`)
    }
    setGrabbedIndex(null)
    setDragOverIndex(null)
  }

  const handleMoveUp = (index: number) => {
    if (disabled || index === 0) return
    const item = items[index]
    moveItem(index, index - 1)
    announceToLiveRegion(`Moved ${item} up to rank ${index}.`)
  }

  const handleMoveDown = (index: number) => {
    if (disabled || index >= items.length - 1) return
    const item = items[index]
    moveItem(index, index + 1)
    announceToLiveRegion(`Moved ${item} down to rank ${index + 2}.`)
  }

  return (
    <div
      className="fewer-order-list"
      role="list"
      aria-label="Ranked items order list"
    >
      {items.map((item, index) => {
        const isGrabbed = grabbedIndex === index
        const isDragOver = dragOverIndex === index
        const hasAdjacencyAfter =
          pairMatches !== undefined && index < items.length - 1
            ? pairMatches[index]
            : undefined

        return (
          <div key={item} className="fewer-order-row-wrapper">
            <div
              className={`fewer-order-row ${isGrabbed ? 'fewer-order-row--grabbed' : ''} ${
                isDragOver ? 'fewer-order-row--dragover' : ''
              } ${disabled ? 'fewer-order-row--disabled' : ''}`}
              role="listitem"
              tabIndex={disabled ? -1 : 0}
              draggable={!disabled}
              onDragStart={(e) => handleDragStart(e, index)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDrop={(e) => handleDrop(e, index)}
              onDragEnd={() => {
                setGrabbedIndex(null)
                setDragOverIndex(null)
              }}
              onKeyDown={(e) => handleKeyDown(e, index)}
              aria-grabbed={isGrabbed}
              aria-label={`Rank ${index + 1}: ${item}. Press Space to grab and arrow keys to move.`}
            >
              <div className="fewer-order-row__left">
                <span className="fewer-order-row__rank" aria-hidden="true">
                  #{index + 1}
                </span>
                <span className="fewer-order-row__label">{item}</span>
              </div>

              {!disabled && (
                <div className="fewer-order-row__actions">
                  <button
                    type="button"
                    className="fewer-order-btn"
                    onClick={() => handleMoveUp(index)}
                    disabled={index === 0}
                    aria-label={`Move ${item} up`}
                    title="Move up"
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    className="fewer-order-btn"
                    onClick={() => handleMoveDown(index)}
                    disabled={index === items.length - 1}
                    aria-label={`Move ${item} down`}
                    title="Move down"
                  >
                    ▼
                  </button>
                  <span
                    className="fewer-order-row__handle"
                    aria-hidden="true"
                    title="Drag to reorder"
                  >
                    ⠿
                  </span>
                </div>
              )}

              {disabled && correctOrder && (
                <span className="fewer-order-row__reveal-rank">
                  True: #{correctOrder.indexOf(item) + 1}
                </span>
              )}
            </div>

            {hasAdjacencyAfter !== undefined && (
              <div
                className={`fewer-pair-indicator ${
                  hasAdjacencyAfter
                    ? 'fewer-pair-indicator--match'
                    : 'fewer-pair-indicator--miss'
                }`}
                aria-label={
                  hasAdjacencyAfter
                    ? `Adjacent pair matched correctly`
                    : `Adjacent pair broken`
                }
              >
                <span className="fewer-pair-indicator__line" />
                <span className="fewer-pair-indicator__badge">
                  {hasAdjacencyAfter ? '✓ Linked' : '✕ Split'}
                </span>
                <span className="fewer-pair-indicator__line" />
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
