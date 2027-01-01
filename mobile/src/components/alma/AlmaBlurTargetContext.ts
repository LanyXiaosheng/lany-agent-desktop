import { createContext, type ComponentRef, type RefObject } from 'react'
import type { View } from 'react-native'

export type AlmaBlurTargetRef = RefObject<ComponentRef<typeof View> | null>

/**
 * Provides a sibling `expo-blur` `BlurTargetView` ref so Android 12+ (`API 31+`)
 * `AlmaGlassSurface` chrome renders genuine GPU RenderEffect Gaussian blur over
 * scrolling content without ever blurring an ancestor of itself.
 */
export const AlmaBlurTargetContext = createContext<AlmaBlurTargetRef | null>(null)
