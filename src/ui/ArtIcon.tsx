import type { ReactNode } from 'react'
import { iconUrl, type ICON_NAMES } from '../board/paintedArt'

interface Props {
  name: (typeof ICON_NAMES)[number]
  size: number
  /** Shows if the picture did not load. */
  children?: ReactNode
}

/** A small painted picture beside a word. Screen readers skip it. */
export function ArtIcon({ name, size, children = null }: Props) {
  const url = iconUrl(name)
  if (!url) return children
  return <img className="art-icon" src={url} alt="" width={size} height={size} draggable={false} />
}
