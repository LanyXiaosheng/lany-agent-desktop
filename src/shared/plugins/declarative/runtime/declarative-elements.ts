/** JSX element factory for the guest `lany` module. Elements are plain data until rendered. */

export const LANY_ELEMENT = Symbol.for('lany.declarative.element')
export const Fragment = Symbol.for('lany.declarative.fragment')

export type LanyProps = Record<string, unknown>
/** Loosely typed on purpose: author-facing prop types live in the published `lany` typings. */
export type LanyComponent = (props: LanyProps) => unknown
export type LanyElementType = string | typeof Fragment | LanyComponent

export type LanyElement = {
  readonly $$typeof: typeof LANY_ELEMENT
  readonly type: LanyElementType
  readonly props: LanyProps
  readonly key: string | undefined
}

export function isLanyElement(value: unknown): value is LanyElement {
  return (
    typeof value === 'object' &&
    value !== null &&
    '$$typeof' in value &&
    value.$$typeof === LANY_ELEMENT
  )
}

function createElement(type: LanyElementType, props: LanyProps, key: unknown): LanyElement {
  return Object.freeze({
    $$typeof: LANY_ELEMENT,
    type,
    props,
    key: key === undefined || key === null ? undefined : String(key)
  })
}

/** Automatic runtime (`jsx`/`jsxs`/`jsxDEV`): children arrive inside `props`. */
export function jsx(type: LanyElementType, props: LanyProps | null, key?: unknown): LanyElement {
  const { key: propKey, ...rest } = props ?? {}
  return createElement(type, rest, key ?? propKey)
}

/** Classic runtime (`h`, `jsxFactory`): children arrive as trailing arguments. */
export function h(
  type: LanyElementType,
  props: LanyProps | null,
  ...children: unknown[]
): LanyElement {
  const { key, ...rest } = props ?? {}
  if (children.length > 0) {
    rest.children = children.length === 1 ? children[0] : children
  }
  return createElement(type, rest, key)
}
